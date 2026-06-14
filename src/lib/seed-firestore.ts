
import { Firestore, doc, setDoc, serverTimestamp, Timestamp, collection, addDoc } from 'firebase/firestore';

/**
 * Master RailSentinel Seeding Script
 * Adheres to 100% data coverage requirements: 3 hubs, 16 NDLS platforms, crisis scenario, 
 * 50 historical reports, and strategic briefings.
 */
export async function seedFirestore(db: Firestore) {
  console.log("Initializing RailSentinel master production seed...");

  // 1. Stations
  const stations = [
    {
      id: "NDLS",
      data: {
        name: "New Delhi Central",
        shortCode: "NDLS",
        city: "New Delhi",
        zone: "Northern",
        totalPlatforms: 16,
        capacity: 15000,
        riskScore: 87,
        riskLevel: "critical",
        coordinates: { lat: 28.6415, lng: 77.2197 },
        liftStatus: ["working", "working", "broken", "working"],
        lastUpdated: serverTimestamp()
      }
    },
    {
      id: "CSTM",
      data: {
        name: "Mumbai CST",
        shortCode: "CSTM",
        city: "Mumbai",
        zone: "Central",
        totalPlatforms: 18,
        capacity: 20000,
        riskScore: 45,
        riskLevel: "moderate",
        coordinates: { lat: 18.9402, lng: 72.8352 },
        liftStatus: ["working", "working"],
        lastUpdated: serverTimestamp()
      }
    },
    {
      id: "MAS",
      data: {
        name: "Chennai Central",
        shortCode: "MAS",
        city: "Chennai",
        zone: "Southern",
        totalPlatforms: 12,
        capacity: 12000,
        riskScore: 22,
        riskLevel: "low",
        coordinates: { lat: 13.0827, lng: 80.2707 },
        liftStatus: ["working", "broken"],
        lastUpdated: serverTimestamp()
      }
    }
  ];

  for (const s of stations) {
    await setDoc(doc(db, 'stations', s.id), s.data);
  }

  // 2. NDLS Platforms (1-16)
  for (let i = 1; i <= 16; i++) {
    const isCrisis = i === 14;
    const density = isCrisis ? 94 : Math.floor(Math.random() * 40) + 10;
    
    await setDoc(doc(db, 'platforms', `NDLS_PF_${i}`), {
      stationId: "NDLS",
      number: i,
      displayName: `Platform ${i}`,
      crowdDensity: density,
      currentLoad: isCrisis ? 4200 : Math.floor(Math.random() * 1000),
      capacity: i === 14 ? 4500 : 3000,
      riskLevel: density > 80 ? "critical" : density > 60 ? "high" : density > 30 ? "moderate" : "low",
      status: density > 80 ? "CRITICAL" : density > 30 ? "BUSY" : "SAFE",
      trainList: isCrisis ? ["12401 Prayagraj", "Kumbh Spl"] : ["Exp " + (12000 + i)],
      coordinates: { lat: 28.6415 + (i * 0.0002), lng: 77.2197 + (i * 0.0002) }
    });
  }

  // 3. Crisis Scenario: NDLS Platform 14
  const trains = [
    { id: "T12401", name: "Prayagraj Express", platform: "NDLS_PF_14", stationId: "NDLS", delay: 45, passengerLoad: "very high", status: "DELAYED" },
    { id: "TKUMB", name: "Kumbh Special", platform: "NDLS_PF_14", stationId: "NDLS", delay: 30, passengerLoad: "high", status: "DELAYED" }
  ];

  for (const t of trains) {
    await setDoc(doc(db, 'trains', t.id), t);
  }

  await setDoc(doc(db, 'risk_predictions', 'NDLS_NDLS_PF_14_CURRENT'), {
    stationId: "NDLS",
    platformId: "NDLS_PF_14",
    score: 87,
    level: "Critical",
    factors: ["Multi-train delays", "Festival surge", "94% Density"],
    assessment: "Platform 14 is at dangerous capacity. High risk of stampede if Kumbh Special boards simultaneously.",
    urgentAction: "Divert all entry traffic to Gate 3 immediately.",
    estimatedTimeToIncident: "15 minutes",
    generatedAt: serverTimestamp()
  });

  // 4. 50 Historical Reports (30 Days)
  const reportTypes = ['CROWD', 'SAFETY', 'HYGIENE', 'INFRASTRUCTURE', 'MEDICAL', 'INFORMATION'];
  const now = Date.now();
  for (let i = 0; i < 50; i++) {
    const type = reportTypes[i % reportTypes.length];
    const timestamp = now - Math.floor(Math.random() * (30 * 24 * 60 * 60 * 1000));
    const severity = ["low", "medium", "high", "critical"][Math.floor(Math.random() * 4)];
    
    await addDoc(collection(db, 'reports'), {
      reportId: `HIST_${i}`,
      type,
      severity,
      description: `Archived ${type} monitoring report from historical safety log.`,
      stationId: "NDLS",
      platformId: "NDLS_PF_14",
      status: "resolved",
      userId: "system_seed",
      createdAt: Timestamp.fromMillis(timestamp),
      aiClassification: {
        category: type,
        severity,
        subtype: "Archived Data",
        suggestedAction: "Log entry verified.",
        requiresRPF: severity === 'critical',
        estimatedResolutionMinutes: 15
      }
    });
  }

  // 5. Strategic Briefings
  await addDoc(collection(db, 'intelligence_briefs'), {
    stationId: "NDLS",
    summary: "New Delhi Hub maintained 99.4% SLA during historical festival surges.",
    outlook: "Expect evening load increase on PF-14 due to Prayagraj shuttle.",
    keyMetrics: ["Avg Response: 4.2m", "Risk Index: 87", "Staff Active: 12"],
    generatedAt: serverTimestamp()
  });

  // 6. Tasks
  await addDoc(collection(db, 'tasks'), { 
    type: 'SAFETY', 
    location: 'Platform 14 Gate 3', 
    notes: 'Urgent crowd diversion required.', 
    status: 'pending', 
    priority: 'high',
    stationId: 'NDLS', 
    createdAt: serverTimestamp() 
  });

  // 7. Initial Notifications
  await addDoc(collection(db, 'notifications'), {
    recipientRole: 'station_master',
    title: "System Initialized",
    message: "RailSentinel command link established. 16 platforms synced.",
    type: 'SYSTEM',
    createdAt: serverTimestamp(),
    read: false
  });

  console.log("Master Seed Complete. 50 reports, 16 platforms, and Crisis Hub live.");
}
