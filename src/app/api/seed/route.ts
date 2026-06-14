import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { Timestamp } from 'firebase-admin/firestore';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  console.log('Seed route called. Initializing National Safety Hub...');
  try {
    const db = getAdminDb();
    
    // 1. STATIONS
    const stations = [
      { id: 'NDLS', name: 'New Delhi Railway Station', shortCode: 'NDLS', city: 'New Delhi', zone: 'Northern Railway', totalPlatforms: 16, capacity: 15000, riskScore: 87, riskLevel: 'critical', coordinates: { lat: 28.6414, lng: 77.2194 }, liftStatus: ['working', 'working', 'broken', 'working'] },
      { id: 'CSTM', name: 'Mumbai Chhatrapati Shivaji Terminus', shortCode: 'CSTM', city: 'Mumbai', zone: 'Central Railway', totalPlatforms: 18, capacity: 20000, riskScore: 45, riskLevel: 'moderate', coordinates: { lat: 18.9401, lng: 72.8353 }, liftStatus: ['working', 'working', 'working'] },
      { id: 'MAS', name: 'Chennai Central', shortCode: 'MAS', city: 'Chennai', zone: 'Southern Railway', totalPlatforms: 12, capacity: 12000, riskScore: 22, riskLevel: 'low', coordinates: { lat: 13.0827, lng: 80.2787 }, liftStatus: ['working', 'broken', 'working'] }
    ];

    const batch = db.batch();
    const now = Timestamp.now();
    const daysAgo = (days: number) => Timestamp.fromMillis(Date.now() - days * 24 * 60 * 60 * 1000);

    stations.forEach(s => {
      batch.set(db.collection('stations').doc(s.id), { ...s, lastUpdated: now });
    });

    // 2. NDLS PLATFORMS (All 16 for a full hub demo)
    for (let i = 1; i <= 16; i++) {
      const isCrisis = i === 14;
      const density = isCrisis ? 94 : Math.floor(Math.random() * 40) + 15;
      batch.set(db.collection('platforms').doc(`NDLS_PF_${i}`), {
        id: `NDLS_PF_${i}`,
        stationId: 'NDLS',
        number: i,
        displayName: `Platform ${i}`,
        crowdDensity: density,
        currentLoad: isCrisis ? 4200 : 800,
        capacity: 4500,
        riskLevel: density > 80 ? 'critical' : density > 50 ? 'moderate' : 'low',
        status: density > 80 ? 'CRITICAL' : 'SAFE',
        trainList: isCrisis ? ['12417 Prayagraj', '12453 Special'] : [`Exp ${12000 + i}`],
        coordinates: { lat: 28.6414 + (i * 0.0001), lng: 77.2194 + (i * 0.0001) }
      });
    }

    // 3. RISK PREDICTION
    batch.set(db.collection('risk_predictions').doc('NDLS_CURRENT'), {
      stationId: 'NDLS', platformId: 'NDLS_PF_14', score: 87, level: 'critical',
      factors: ['Multi-train delays', 'Festival surge (Kumbh)', '94% Density', 'Exit Lift #3 Broken'],
      assessment: 'Critical crowd surge risk on Platform 14. Delayed Prayagraj Express causing passenger accumulation.',
      urgentAction: 'Activate holding area Gate 3. Divert incoming traffic.',
      generatedAt: now
    });

    // 4. HISTORICAL REPORTS (50 spread over 30 days)
    const types = ['CROWD', 'SAFETY', 'HYGIENE', 'INFRASTRUCTURE', 'MEDICAL'];
    for (let i = 1; i <= 50; i++) {
      const type = types[i % types.length];
      batch.set(db.collection('reports').doc(`HIST_${i}`), {
        reportId: `RPT_H_${i}`,
        type,
        severity: ['low', 'medium', 'high', 'critical'][i % 4],
        description: `Historical audit log #${i}: ${type} monitoring session.`,
        stationId: i % 5 === 0 ? 'CSTM' : 'NDLS',
        platformId: 'NDLS_PF_14',
        status: 'resolved',
        userId: 'system_seed',
        createdAt: daysAgo(Math.floor(i / 2)),
        aiClassification: { category: type, severity: 'medium', requiresRPF: i % 10 === 0, suggestedAction: 'Verified' }
      });
    }

    await batch.commit();
    return NextResponse.json({ success: true, message: 'RailSentinel Hub Initialized. 3 Stations, 16 Platforms, 58 Documents synced.' });
  } catch (err: any) {
    console.error('Seed error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}