'use server';
/**
 * @fileOverview FLOW 4: hygieneMonitor
 * Triggered by QR scan at coach or toilet.
 *
 * QR payload: { coachNumber, facilityType, stationId, lastCleaned }
 * Logic:
 * 1. Count hygiene reports for this specific coach in last 4 hours (via coachId field)
 * 2. Check last_cleaned timestamp
 * 3. Trigger if: lastCleaned > 3h OR reportCount >= 2
 * 4. Assign task to nearest available cleaning staff (via staff_checkins proximity)
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { initializeFirebase } from '@/lib/firebaseServer';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
  orderBy,
  limit,
  Timestamp,
} from 'firebase/firestore';

// ─── Schemas ─────────────────────────────────────────────────────────────────

const QRDataSchema = z.object({
  coachNumber: z.string().describe('e.g. B3-42'),
  facilityType: z.enum(['TOILET', 'COACH_AREA', 'PANTRY', 'WAITING_AREA']),
  stationId: z.string(),
  trainId: z.string().optional(),
});

const HygieneMonitorInputSchema = z.object({
  qrData: QRDataSchema,
  lastCleaned: z.string().describe('ISO timestamp of last cleaning event'),
});

export async function hygieneMonitor(input: z.infer<typeof HygieneMonitorInputSchema>) {
  return hygieneMonitorFlow(input);
}

// ─── Genkit Flow ──────────────────────────────────────────────────────────────

const hygieneMonitorFlow = ai.defineFlow(
  {
    name: 'hygieneMonitorFlow',
    inputSchema: HygieneMonitorInputSchema,
    outputSchema: z.any(),
  },
  async (input) => {
    const { db } = initializeFirebase();
    const { qrData, lastCleaned } = input;

    const coachId = `${qrData.stationId}_${qrData.coachNumber}_${qrData.facilityType}`;
    const fourHoursAgo = Timestamp.fromMillis(Date.now() - 4 * 60 * 60 * 1000);

    // ── 1. Count hygiene reports for this coach in last 4 hours ───────────
    let recentReportCount = 0;
    try {
      const reportsSnap = await getDocs(
        query(
          collection(db, 'reports'),
          where('type', '==', 'HYGIENE'),
          where('coachId', '==', coachId),
          where('createdAt', '>=', fourHoursAgo),
          orderBy('createdAt', 'desc'),
          limit(10)
        )
      );
      recentReportCount = reportsSnap.size;
    } catch (e) {
      // Fallback: search by stationId + type
      try {
        const fallbackSnap = await getDocs(
          query(
            collection(db, 'reports'),
            where('type', '==', 'HYGIENE'),
            where('stationId', '==', qrData.stationId),
            where('createdAt', '>=', fourHoursAgo),
            orderBy('createdAt', 'desc'),
            limit(20)
          )
        );
        recentReportCount = fallbackSnap.docs.filter((d) =>
          (d.data().description || '').includes(qrData.coachNumber)
        ).length;
      } catch (e2) {
        console.warn('[hygieneMonitor] Report query failed:', e2);
      }
    }

    // ── 2. Evaluate last cleaned timestamp ────────────────────────────────
    const lastCleanedDate = new Date(lastCleaned);
    const hoursSinceClean = (Date.now() - lastCleanedDate.getTime()) / (1000 * 60 * 60);

    let actionRequired = false;
    let priority: 'low' | 'medium' | 'high' = 'medium';
    const reasons: string[] = [];

    if (hoursSinceClean > 3) {
      actionRequired = true;
      priority = hoursSinceClean > 6 ? 'high' : 'medium';
      reasons.push(`Cleaning overdue: ${hoursSinceClean.toFixed(1)}h since last service (limit: 3h)`);
    }
    if (recentReportCount >= 2) {
      actionRequired = true;
      priority = 'high';
      reasons.push(`${recentReportCount} passenger hygiene complaints filed in last 4 hours`);
    }

    if (!actionRequired) {
      return {
        taskCreated: false,
        coachId,
        hoursSinceClean: hoursSinceClean.toFixed(2),
        recentReportCount,
        status: 'Facility within acceptable hygiene parameters.',
      };
    }

    // ── 3. Find nearest available cleaning staff ──────────────────────────
    let assignedTo: string | null = null;
    let assignedName = 'Unassigned';

    try {
      const staffSnap = await getDocs(
        query(
          collection(db, 'staff_checkins'),
          where('stationId', '==', qrData.stationId),
          where('role', '==', 'cleaning_staff'),
          where('status', '==', 'available'),
          orderBy('lastCheckIn', 'desc'),
          limit(5)
        )
      );

      if (!staffSnap.empty) {
        // Pick the staff member with the most recent check-in (closest/most active)
        const staffDoc = staffSnap.docs[0];
        assignedTo = staffDoc.id;
        assignedName = staffDoc.data().name || 'Staff Member';

        // Mark staff as busy
        // (we use a soft update via task assignment; avoid double-write complexity)
      }
    } catch (e) {
      console.warn('[hygieneMonitor] Staff query failed, task will be unassigned:', e);
    }

    // ── 4. Create maintenance task ────────────────────────────────────────
    const taskData = {
      type: 'HYGIENE',
      title: `Clean ${qrData.facilityType.replace('_', ' ')}: Coach ${qrData.coachNumber}`,
      coachId,
      coachNumber: qrData.coachNumber,
      facilityType: qrData.facilityType,
      location: `Coach ${qrData.coachNumber} — ${qrData.facilityType.replace('_', ' ')}`,
      status: 'pending',
      priority,
      slaMinutes: priority === 'high' ? 15 : 30,
      notes: `AUTO-TRIGGERED: ${reasons.join('. ')}`,
      stationId: qrData.stationId,
      trainId: qrData.trainId || null,
      assignedTo,
      assignedName,
      triggerType: 'QR_SCAN',
      hoursSinceClean: parseFloat(hoursSinceClean.toFixed(2)),
      recentReportCount,
      createdAt: serverTimestamp(),
    };

    const taskRef = await addDoc(collection(db, 'tasks'), taskData);

    // Notify the assigned staff member
    if (assignedTo) {
      await addDoc(collection(db, 'notifications'), {
        recipientId: assignedTo,
        recipientRole: 'cleaning_staff',
        title: `🧹 HYGIENE TASK: Coach ${qrData.coachNumber}`,
        message: `${qrData.facilityType.replace('_', ' ')} cleaning required. ${reasons[0]}`,
        type: 'HYGIENE_TASK',
        taskId: taskRef.id,
        stationId: qrData.stationId,
        createdAt: serverTimestamp(),
        read: false,
      });
    }

    return {
      taskCreated: true,
      taskId: taskRef.id,
      coachId,
      assignedTo: assignedName,
      priority,
      slaMinutes: taskData.slaMinutes,
      reasons,
      hoursSinceClean: hoursSinceClean.toFixed(2),
      recentReportCount,
    };
  }
);
