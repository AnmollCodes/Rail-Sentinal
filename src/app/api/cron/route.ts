/**
 * @fileOverview Cloud Scheduler / Cron API Routes for Agentic Flows
 *
 * These routes are invoked by Cloud Scheduler (or any HTTP caller with the secret header).
 * Each route triggers its corresponding Genkit flow.
 *
 * Endpoints:
 *   POST /api/cron/predict-risk      → predictCrowdRisk (every 5 min)
 *   POST /api/cron/station-brief     → generateStationBrief (6am, 2pm, 10pm)
 *
 * Security: Require X-Cron-Secret header matching CRON_SECRET env var.
 */

import { NextRequest, NextResponse } from 'next/server';
import { predictStationRisk } from '@/ai/flows/predict-station-risk';
import { generateStationBrief } from '@/ai/flows/generate-station-brief';

const CRON_SECRET = process.env.CRON_SECRET || 'railsentinel-cron-2026';

function verifyCronSecret(req: NextRequest): boolean {
  const header = req.headers.get('x-cron-secret');
  return header === CRON_SECRET;
}

export async function POST(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  try {
    if (action === 'predict-risk') {
      // Run for configured station/platform pairs
      const pairs = body.pairs || [
        { stationId: 'NDLS', platformId: '14' },
        { stationId: 'NDLS', platformId: '1' },
        { stationId: 'CSMT', platformId: '1' },
      ];

      const results = await Promise.allSettled(
        pairs.map((pair: { stationId: string; platformId: string }) =>
          predictStationRisk({
            stationId: pair.stationId,
            platformId: pair.platformId,
            trainsOnPlatform: [],
            historicalFactor: 50,
            infrastructureFactor: 10,
            recentReportFactor: 20
          })
        )
      );

      const summary = results.map((r, i) =>
        r.status === 'fulfilled'
          ? { ...pairs[i], score: r.value.score, level: r.value.level }
          : { ...pairs[i], error: r.reason?.message }
      );

      return NextResponse.json({ success: true, predictions: summary });
    }

    if (action === 'station-brief') {
      const stationIds = body.stationIds || ['NDLS', 'CSMT', 'MAS'];
      const hoursRange = body.hoursRange || 8;

      const results = await Promise.allSettled(
        stationIds.map((id: string) => generateStationBrief({ stationId: id, hoursRange }))
      );

      return NextResponse.json({
        success: true,
        briefs: results.map((r, i) => ({
          stationId: stationIds[i],
          status: r.status,
          briefId: r.status === 'fulfilled' ? (r.value as any)?.briefId : null,
        })),
      });
    }

    return NextResponse.json({ error: 'Unknown action. Use predict-risk or station-brief.' }, { status: 400 });
  } catch (err) {
    console.error('[/api/cron] Error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'RailSentinel Agentic Cron API',
    actions: ['predict-risk', 'station-brief'],
    note: 'POST with X-Cron-Secret header and { action, ...params }',
  });
}
