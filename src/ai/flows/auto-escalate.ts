'use server';
/**
 * @fileOverview FLOW 2: autoEscalate
 * Three-tier autonomous escalation engine triggered by predictCrowdRisk or classifyIncidentReport.
 *
 * Tier 1 — HIGH (70–80):    Notify Station Master + platform staff. Create monitoring task.
 * Tier 2 — VERY HIGH (81–90): Above + RPF duty officer + holding area suggestion.
 * Tier 3 — CRITICAL (91–100): Above + PA announcement (EN+HI) + incident document + IR Zone webhook.
 *
 * Gemini customizes every message based on context: festival vs normal day, time of day.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { initializeFirebase } from '@/lib/firebaseServer';
import {
  collection,
  addDoc,
  getDocs,
  serverTimestamp,
  query,
  where,
  limit,
  orderBy,
} from 'firebase/firestore';

// ─── Schemas ─────────────────────────────────────────────────────────────────

const AutoEscalateInputSchema = z.object({
  riskScore: z.number().min(0).max(100),
  platformId: z.string(),
  stationId: z.string(),
  factors: z.array(z.string()),
  assessment: z.string(),
});
export type AutoEscalateInput = z.infer<typeof AutoEscalateInputSchema>;

const EscalationPackageSchema = z.object({
  staffMessage: z.string().describe('Alert message for Station Master / platform staff'),
  rpfMessage: z.string().describe('Directive message for RPF duty officer'),
  paEnglish: z.string().describe('PA announcement script in English'),
  paHindi: z.string().describe('PA announcement script in Hindi'),
  holdingAreaAction: z.string().describe('Instructions for holding area activation'),
  irZoneMessage: z.string().describe('Message for IR Zone Control Room'),
  nearestResponderInstructions: z.string().describe('Tactical instructions for nearest field officer'),
  contextTag: z.string().describe('Context tag: festival, rush-hour, normal, late-night'),
});

// ─── Gemini Prompt ────────────────────────────────────────────────────────────

const autoEscalatePrompt = ai.definePrompt({
  name: 'autoEscalatePromptV2',
  input: {
    schema: z.object({
      riskScore: z.number(),
      platformId: z.string(),
      stationId: z.string(),
      tier: z.string(),
      factors: z.string(),
      assessment: z.string(),
      timeContext: z.string(),
      festivalContext: z.string(),
    }),
  },
  output: { schema: EscalationPackageSchema },
  prompt: `You are the RailSentinel Emergency Dispatcher for Indian Railways.
Compose a complete escalation package for a TIER {{tier}} crowd risk event.

Context:
- Station: {{stationId}}, Platform: {{platformId}}
- Risk Score: {{riskScore}}/100
- Time Context: {{timeContext}}
- Festival/Event Context: {{festivalContext}}
- Risk Factors: {{factors}}
- AI Assessment: {{assessment}}

INSTRUCTIONS:
1. staffMessage: Authoritative 2-sentence alert for Station Master. Include platform, score, immediate action.
2. rpfMessage: Directive for RPF duty officer. Include tactical instructions.
3. paEnglish: PA announcement in formal English. Start with "Attention passengers..."
4. paHindi: Same PA in Hindi. Start with "यात्रियों का ध्यान..."
5. holdingAreaAction: Specific instruction for activating holding areas (Gate numbers, capacity).
6. irZoneMessage: 1-sentence status update for IR Zone Control Room.
7. nearestResponderInstructions: Tactical field instructions (which gate, which route, estimated crowd spread).
8. contextTag: One of: festival, rush-hour, normal, late-night.

Calibrate severity language to the context (festival days = higher urgency).
Be specific, authoritative, and actionable.`,
});

// ─── Public wrapper ───────────────────────────────────────────────────────────

export async function autoEscalate(input: AutoEscalateInput) {
  return autoEscalateFlow(input);
}

// ─── Genkit Flow ──────────────────────────────────────────────────────────────

const autoEscalateFlow = ai.defineFlow(
  {
    name: 'autoEscalateFlow',
    inputSchema: AutoEscalateInputSchema,
    outputSchema: z.any(),
  },
  async (input) => {
    const { db } = initializeFirebase();
    const pfNum = input.platformId.replace(/[^0-9]/g, '') || input.platformId;
    const now = new Date();
    const hour = now.getHours();

    // ── Determine time + festival context ─────────────────────────────────
    let timeContext = 'Normal daytime hours';
    if (hour >= 6 && hour < 10) timeContext = 'Morning rush hour (6–10am)';
    else if (hour >= 17 && hour < 21) timeContext = 'Evening rush hour (5–9pm)';
    else if (hour >= 22 || hour < 5) timeContext = 'Late-night low-visibility hours';

    let festivalContext = 'No major festival or event detected';
    try {
      const eventsSnap = await getDocs(
        query(
          collection(db, 'events'),
          where('stationId', '==', input.stationId),
          where('active', '==', true),
          limit(1)
        )
      );
      if (!eventsSnap.empty) {
        const ev = eventsSnap.docs[0].data();
        festivalContext = `ACTIVE EVENT: ${ev.name || 'Festival'} — estimated +${ev.surgePercent || 40}% crowd surge`;
      }
    } catch (e) {
      console.warn('[autoEscalate] Events query failed:', e);
    }

    const tier =
      input.riskScore >= 91 ? 'CRITICAL (91–100)' :
      input.riskScore >= 81 ? 'VERY HIGH (81–90)' :
      'HIGH (70–80)';

    // ── Gemini: generate full escalation package ──────────────────────────
    let pkg: z.infer<typeof EscalationPackageSchema> | null = null;
    try {
      const { output } = await autoEscalatePrompt({
        riskScore: input.riskScore,
        platformId: input.platformId,
        stationId: input.stationId,
        tier,
        factors: input.factors.join('; '),
        assessment: input.assessment,
        timeContext,
        festivalContext,
      });
      pkg = output;
    } catch (e) {
      console.error('[autoEscalate] Gemini prompt failed:', e);
    }

    const alerts: Promise<any>[] = [];

    // ── TIER 1: HIGH (70–80) — Station Master + Platform Staff ──────────
    if (input.riskScore >= 70) {
      alerts.push(
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'station_master',
          title: `🔶 HIGH RISK: Platform ${pfNum} — Score ${input.riskScore}`,
          message: pkg?.staffMessage || input.assessment,
          type: 'RISK_ALERT',
          riskScore: input.riskScore,
          platformId: input.platformId,
          stationId: input.stationId,
          tier: 'HIGH',
          createdAt: serverTimestamp(),
          read: false,
        })
      );

      alerts.push(
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'station_staff',
          title: `Platform ${pfNum} — Crowd Building`,
          message: pkg?.nearestResponderInstructions || `Monitor Platform ${pfNum} — crowd density rising.`,
          type: 'CROWD_WATCH',
          stationId: input.stationId,
          createdAt: serverTimestamp(),
          read: false,
        })
      );

      alerts.push(
        addDoc(collection(db, 'tasks'), {
          type: 'CROWD_CONTROL',
          title: `Monitor Platform ${pfNum} — Crowd Building`,
          location: `Platform ${pfNum}`,
          status: 'pending',
          priority: 'high',
          slaMinutes: 15,
          notes: `AI AUTO-TASK [SCORE ${input.riskScore}]: ${pkg?.nearestResponderInstructions || input.assessment}`,
          stationId: input.stationId,
          riskScore: input.riskScore,
          createdAt: serverTimestamp(),
          contextTag: pkg?.contextTag || 'normal',
        })
      );
    }

    // ── TIER 2: VERY HIGH (81–90) — RPF + Holding Area ──────────────────
    if (input.riskScore >= 81) {
      alerts.push(
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'rpf_officer',
          title: `🚨 URGENT RPF DEPLOY: Platform ${pfNum}`,
          message: pkg?.rpfMessage || `Platform ${pfNum} at ${input.stationId}: Density critical. Deploy immediately.`,
          type: 'RPF_ALERT',
          riskScore: input.riskScore,
          platformId: input.platformId,
          stationId: input.stationId,
          tier: 'VERY_HIGH',
          createdAt: serverTimestamp(),
          read: false,
        })
      );

      alerts.push(
        addDoc(collection(db, 'tasks'), {
          type: 'HOLDING_AREA',
          title: `Activate Holding Area — Platform ${pfNum}`,
          location: `Platform ${pfNum} — Gate Area`,
          status: 'pending',
          priority: 'critical',
          slaMinutes: 10,
          notes: pkg?.holdingAreaAction || `Consider activating holding area gates for Platform ${pfNum}.`,
          stationId: input.stationId,
          riskScore: input.riskScore,
          createdAt: serverTimestamp(),
        })
      );
    }

    // ── TIER 3: CRITICAL (91–100) — PA + Incident + IR Zone ─────────────
    if (input.riskScore >= 91) {
      // Auto-generate incident document
      alerts.push(
        addDoc(collection(db, 'incidents'), {
          type: 'CRITICAL_CROWD',
          status: 'ACTIVE',
          riskScore: input.riskScore,
          platformId: input.platformId,
          stationId: input.stationId,
          factors: input.factors,
          assessment: input.assessment,
          paAnnouncementEN: pkg?.paEnglish || `Attention passengers: Platform ${pfNum} is at critical capacity. Please use alternate platforms.`,
          paAnnouncementHI: pkg?.paHindi || `यात्रियों का ध्यान: प्लेटफॉर्म ${pfNum} पर भीड़ अत्यधिक है। कृपया वैकल्पिक प्लेटफॉर्म का उपयोग करें।`,
          createdAt: serverTimestamp(),
          autoGenerated: true,
          contextTag: pkg?.contextTag || 'normal',
        })
      );

      // IR Zone Control Room webhook (simulated)
      alerts.push(
        addDoc(collection(db, 'zone_alerts'), {
          stationId: input.stationId,
          platformId: input.platformId,
          severity: 'CRITICAL',
          message: pkg?.irZoneMessage || `CRITICAL: ${input.stationId} Platform ${pfNum} at maximum capacity. Requesting zone assistance.`,
          riskScore: input.riskScore,
          webhookStatus: 'simulated',
          sentAt: serverTimestamp(),
        })
      );

      // Also ping station_master with CRITICAL upgrade
      alerts.push(
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'station_master',
          title: `🔴 CRITICAL: PA ACTIVATION REQUIRED — PF ${pfNum}`,
          message: pkg?.paEnglish || `Platform ${pfNum} CRITICAL. Activate PA system immediately.`,
          type: 'PA_REQUIRED',
          tier: 'CRITICAL',
          riskScore: input.riskScore,
          stationId: input.stationId,
          createdAt: serverTimestamp(),
          read: false,
        })
      );

      alerts.push(
        addDoc(collection(db, 'notifications'), {
          recipientRole: 'ir_official',
          title: `ZONE ALERT: ${input.stationId} Platform ${pfNum} — CRITICAL`,
          message: pkg?.irZoneMessage || input.assessment,
          type: 'ZONE_ALERT',
          createdAt: serverTimestamp(),
          read: false,
        })
      );
    }

    await Promise.allSettled(alerts);

    return {
      success: true,
      tier,
      riskScore: input.riskScore,
      contextTag: pkg?.contextTag || 'normal',
      timeContext,
      festivalContext,
      paEnglish: pkg?.paEnglish,
      paHindi: pkg?.paHindi,
    };
  }
);
