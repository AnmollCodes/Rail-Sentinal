'use server';
/**
 * @fileOverview FLOW 1: predictCrowdRisk
 * Runs every 5 minutes via Cloud Scheduler.
 * Fetches live Firestore data (trains, reports, historical) and computes:
 *   riskScore = (0.35 * loadFactor) + (0.25 * delayFactor) + (0.20 * recentReportFactor)
 *             + (0.15 * historicalFactor) + (0.05 * infrastructureFactor)
 * Gemini generates a 2-sentence actionable Station Master assessment.
 * Auto-triggers escalation when score crosses 70 from below.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { initializeFirebase } from '@/lib/firebaseServer';
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  serverTimestamp,
  collection,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
} from 'firebase/firestore';
import { autoEscalate } from './auto-escalate';

// ─── Schemas ─────────────────────────────────────────────────────────────────

const TrainInfoSchema = z.object({
  trainId: z.string(),
  trainName: z.string(),
  delayMinutes: z.number().int().min(0),
  passengerLoad: z.enum(['low', 'medium', 'high', 'very high']),
});

const PredictStationRiskInputSchema = z.object({
  stationId: z.string().describe('Station code e.g. NDLS, CSMT'),
  platformId: z.string().describe('Platform identifier e.g. 14'),
  // Optional overrides for manual / test invocations
  crowdDensity: z.number().int().min(0).max(100).optional(),
  currentLoad: z.string().optional(),
  trainsOnPlatform: z.array(TrainInfoSchema).optional().default([]),
  historicalFactor: z.number().optional().default(20),
  infrastructureFactor: z.number().optional().default(10),
  recentReportFactor: z.number().optional().default(50),
});
export type PredictStationRiskInput = z.infer<typeof PredictStationRiskInputSchema>;

const PredictStationRiskOutputSchema = z.object({
  stationId: z.string(),
  platformId: z.string(),
  score: z.number().int().min(0).max(100),
  level: z.enum(['Safe', 'Warn', 'Critical']),
  factors: z.array(z.string()),
  assessment: z.string(),
  urgentAction: z.string(),
  estimatedTimeToIncident: z.string(),
  loadFactor: z.number(),
  delayFactor: z.number(),
  recentReportFactor: z.number(),
  historicalFactor: z.number(),
  infrastructureFactor: z.number(),
});
export type PredictStationRiskOutput = z.infer<typeof PredictStationRiskOutputSchema>;

// ─── Gemini Prompt ────────────────────────────────────────────────────────────

const riskExplanationPrompt = ai.definePrompt({
  name: 'riskExplanationPrompt',
  input: {
    schema: z.object({
      platformId: z.string(),
      stationId: z.string(),
      crowdDensity: z.number(),
      maxDelay: z.number(),
      trainsSummary: z.string(),
      recentReportCount: z.number(),
      riskScore: z.number(),
      factorsJson: z.string(),
    }),
  },
  output: {
    schema: z.object({
      assessment: z.string(),
      urgentAction: z.string(),
      estimatedTimeToIncident: z.string(),
    }),
  },
  prompt: `You are an expert railway safety analyst for Indian Railways.
Given these real-time station factors for Platform {{platformId}} at {{stationId}} Station:

Composite Risk Score: {{riskScore}}/100
Crowd Density: {{crowdDensity}}%
Max Train Delay: {{maxDelay}} minutes  
Trains on Platform: {{trainsSummary}}
Recent Safety Reports (last 15 min): {{recentReportCount}}
Risk Factors: {{factorsJson}}

Write EXACTLY 2 authoritative sentences that a Station Master can act on IMMEDIATELY.
Be specific: name the platform number, name the delayed trains, quantify the risk.
Output strict JSON with fields:
- assessment: (2-sentence risk assessment)
- urgentAction: (single most critical action to take right now)
- estimatedTimeToIncident: (e.g. "8–12 minutes if no action taken")`,
});

// ─── Public wrapper ───────────────────────────────────────────────────────────

export async function predictStationRisk(input: PredictStationRiskInput): Promise<PredictStationRiskOutput> {
  return predictStationRiskFlow(input);
}

// ─── Genkit Flow ──────────────────────────────────────────────────────────────

const predictStationRiskFlow = ai.defineFlow(
  {
    name: 'predictStationRiskFlow',
    inputSchema: PredictStationRiskInputSchema,
    outputSchema: PredictStationRiskOutputSchema,
  },
  async (input) => {
    const { db } = initializeFirebase();
    const fifteenMinAgo = Timestamp.fromMillis(Date.now() - 15 * 60 * 1000);
    const fourHoursAgo = Timestamp.fromMillis(Date.now() - 4 * 60 * 60 * 1000);

    // ── 1. Fetch live trains on this platform ──────────────────────────────
    let trains: z.infer<typeof TrainInfoSchema>[] = input.trainsOnPlatform ?? [];
    let crowdDensity = input.crowdDensity ?? 50;

    try {
      const trainsSnap = await getDocs(
        query(
          collection(db, 'trains'),
          where('stationId', '==', input.stationId),
          where('platformId', '==', input.platformId),
          limit(10)
        )
      );

      if (!trainsSnap.empty) {
        trains = trainsSnap.docs.map((d) => {
          const data = d.data();
          return {
            trainId: d.id,
            trainName: data.name || data.trainName || 'Unknown Train',
            delayMinutes: data.delay || data.delayMinutes || 0,
            passengerLoad: data.passengerLoad || 'medium',
          };
        });
      }

      // Fetch live platform crowd density
      const platformSnap = await getDoc(doc(db, 'platforms', `${input.stationId}-P${input.platformId}`));
      if (platformSnap.exists()) {
        crowdDensity = platformSnap.data().crowdDensity ?? crowdDensity;
      }
    } catch (e) {
      // Firestore unavailable — proceed with provided input values
      console.warn('[predictCrowdRisk] Firestore read failed, using input values:', e);
    }

    // ── 2. Fetch recent crowd reports (last 15 min, this platform) ─────────
    let recentReportCount = 0;
    let recentReportWeight = input.recentReportFactor;

    try {
      const reportsSnap = await getDocs(
        query(
          collection(db, 'reports'),
          where('stationId', '==', input.stationId),
          where('platformId', '==', input.platformId),
          where('createdAt', '>=', fifteenMinAgo),
          orderBy('createdAt', 'desc'),
          limit(20)
        )
      );

      recentReportCount = reportsSnap.size;
      // Weight: CRITICAL=25pts, HIGH=15pts, MEDIUM=8pts, LOW=3pts per report
      const severityWeights: Record<string, number> = { critical: 25, high: 15, medium: 8, low: 3 };
      let weightedScore = 0;
      reportsSnap.docs.forEach((d) => {
        const sev = d.data().severity || 'medium';
        weightedScore += severityWeights[sev] ?? 8;
      });
      recentReportWeight = Math.min(100, weightedScore);
    } catch (e) {
      console.warn('[predictCrowdRisk] Reports query failed:', e);
    }

    // ── 3. Fetch historical risk for same time-slot ────────────────────────
    let historicalFactor = input.historicalFactor;
    try {
      const now = new Date();
      const hourSlot = now.getHours();
      const dayType = [0, 6].includes(now.getDay()) ? 'weekend' : 'weekday';

      const histSnap = await getDocs(
        query(
          collection(db, 'historical_risk'),
          where('stationId', '==', input.stationId),
          where('platformId', '==', input.platformId),
          where('hourSlot', '==', hourSlot),
          where('dayType', '==', dayType),
          limit(1)
        )
      );
      if (!histSnap.empty) {
        historicalFactor = histSnap.docs[0].data().avgRiskScore ?? historicalFactor;
      }
    } catch (e) {
      console.warn('[predictCrowdRisk] Historical query failed:', e);
    }

    // ── 4. Fetch infrastructure factor ────────────────────────────────────
    let infrastructureFactor = input.infrastructureFactor;
    try {
      const infraSnap = await getDocs(
        query(
          collection(db, 'infrastructure_reports'),
          where('stationId', '==', input.stationId),
          where('status', '==', 'active'),
          where('createdAt', '>=', fourHoursAgo),
          limit(5)
        )
      );
      infrastructureFactor = Math.min(100, infraSnap.size * 20);
    } catch (e) {
      console.warn('[predictCrowdRisk] Infrastructure query failed:', e);
    }

    // ── 5. Composite score calculation ─────────────────────────────────────
    const loadFactor = crowdDensity;
    const maxDelay = trains.length > 0 ? Math.max(...trains.map((t) => t.delayMinutes)) : 0;
    const delayFactor = Math.min(100, (maxDelay / 60) * 100);

    const riskScore = Math.round(
      0.35 * loadFactor +
        0.25 * delayFactor +
        0.20 * recentReportWeight +
        0.15 * historicalFactor +
        0.05 * infrastructureFactor
    );

    const level: 'Critical' | 'Warn' | 'Safe' =
      riskScore > 75 ? 'Critical' : riskScore > 40 ? 'Warn' : 'Safe';

    // ── 6. Compile human-readable factors ─────────────────────────────────
    const factors: string[] = [];
    if (loadFactor > 75) factors.push(`Extreme crowd density: ${loadFactor}%`);
    if (maxDelay > 30) factors.push(`Train delay ${maxDelay}m blocking platform egress`);
    if (recentReportCount > 2) factors.push(`${recentReportCount} passenger reports filed in last 15 min`);
    if (historicalFactor > 60) factors.push('Historical peak surge pattern active for this timeslot');
    if (infrastructureFactor > 30) factors.push('Active infrastructure issues on platform');
    if (trains.length === 0 && riskScore > 40) factors.push('No live train data — estimate based on crowd density');
    if (factors.length === 0) factors.push('Platform operating within normal parameters');

    const trainsSummary =
      trains.length > 0
        ? trains.map((t) => `${t.trainName} (+${t.delayMinutes}m delay, ${t.passengerLoad} load)`).join('; ')
        : 'No trains data';

    // ── 7. Gemini assessment ───────────────────────────────────────────────
    let assessment = 'Platform load within acceptable parameters. Continue standard monitoring.';
    let urgentAction = 'No immediate action required.';
    let estimatedTimeToIncident = 'N/A';

    try {
      const { output } = await riskExplanationPrompt({
        platformId: input.platformId,
        stationId: input.stationId,
        crowdDensity,
        maxDelay,
        trainsSummary,
        recentReportCount,
        riskScore,
        factorsJson: JSON.stringify(factors),
      });
      if (output) {
        assessment = output.assessment;
        urgentAction = output.urgentAction;
        estimatedTimeToIncident = output.estimatedTimeToIncident;
      }
    } catch (e) {
      console.warn('[predictCrowdRisk] Gemini prompt failed, using fallback:', e);
      if (riskScore > 70) {
        assessment = `Platform ${input.platformId} at ${input.stationId} is experiencing critical crowd density of ${crowdDensity}% with train delays up to ${maxDelay} minutes. Immediate crowd management intervention is required.`;
        urgentAction = `Deploy 3 staff to Platform ${input.platformId} entry gates to implement crowd control immediately.`;
        estimatedTimeToIncident = '5–10 minutes';
      }
    }

    // ── 8. Write to Firestore ──────────────────────────────────────────────
    const predictionId = `${input.stationId}_${input.platformId}_CURRENT`;
    let prevScore = 0;

    try {
      const prevDoc = await getDoc(doc(db, 'risk_predictions', predictionId));
      if (prevDoc.exists()) prevScore = prevDoc.data().score ?? 0;

      await setDoc(doc(db, 'risk_predictions', predictionId), {
        stationId: input.stationId,
        platformId: input.platformId,
        score: riskScore,
        level,
        factors,
        assessment,
        urgentAction,
        estimatedTimeToIncident,
        loadFactor,
        delayFactor,
        recentReportFactor: recentReportWeight,
        historicalFactor,
        infrastructureFactor,
        trainsOnPlatform: trains,
        recentReportCount,
        generatedAt: serverTimestamp(),
        alertMessage: riskScore > 70
          ? `⚠ Platform ${input.platformId} — HIGH CROWD RISK. ${trains[0]?.trainName ?? 'Train'} delayed ${maxDelay} min. Avoid Platform.`
          : null,
      });
    } catch (e) {
      console.warn('[predictCrowdRisk] Firestore write failed:', e);
    }

    // ── 9. Auto-escalate if threshold crossed ──────────────────────────────
    if (riskScore > 70 && prevScore <= 70) {
      autoEscalate({
        riskScore,
        platformId: input.platformId,
        stationId: input.stationId,
        factors,
        assessment,
      }).catch((e) => console.error('[predictCrowdRisk] autoEscalate error:', e));
    }

    return {
      stationId: input.stationId,
      platformId: input.platformId,
      score: riskScore,
      level,
      factors,
      assessment,
      urgentAction,
      estimatedTimeToIncident,
      loadFactor,
      delayFactor,
      recentReportFactor: recentReportWeight,
      historicalFactor,
      infrastructureFactor,
    };
  }
);
