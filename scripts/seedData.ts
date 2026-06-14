import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp, GeoPoint } from 'firebase-admin/firestore';

// Fallback to random if crypto fails
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min)) + min;

if (!getApps().length) {
  initializeApp(); // Requires GOOGLE_APPLICATION_CREDENTIALS to be set
}

const db = getFirestore();

async function seedData() {
  console.log('Seeding Data...');
  const batch = db.batch();

  // STATIONS
  const ndlsRef = db.collection('stations').doc('NDLS');
  batch.set(ndlsRef, {
    name: 'New Delhi Railway Station',
    city: 'New Delhi',
    zone: 'NR',
    totalPlatforms: 16,
    capacity: 15000,
    riskScore: 87,
    liftStatus: [true, true, false, true],
    coordinates: new GeoPoint(28.6429, 77.2191)
  });

  const cstmRef = db.collection('stations').doc('CSTM');
  batch.set(cstmRef, {
    name: 'Mumbai CST',
    city: 'Mumbai',
    zone: 'CR',
    totalPlatforms: 18,
    capacity: 20000,
    riskScore: 45,
    liftStatus: [true, true, true, true],
    coordinates: new GeoPoint(18.9398, 72.8354)
  });

  const masRef = db.collection('stations').doc('MAS');
  batch.set(masRef, {
    name: 'Chennai Central',
    city: 'Chennai',
    zone: 'SR',
    totalPlatforms: 12,
    capacity: 12000,
    riskScore: 22,
    liftStatus: [true, false, true],
    coordinates: new GeoPoint(13.0827, 80.2707)
  });

  // TRAINS (New Delhi)
  batch.set(db.collection('trains').doc('TRN-12417'), {
    name: 'Prayagraj Express',
    number: '12417',
    platform: '14',
    delay: 45,
    passengerLoad: 94,
    status: 'DELAYED',
    destination: 'New Delhi',
    stationId: 'NDLS'
  });
  batch.set(db.collection('trains').doc('TRN-12951'), {
    name: 'Rajdhani Express',
    number: '12951',
    platform: '3',
    delay: 0,
    passengerLoad: 80,
    status: 'ON_TIME',
    destination: 'New Delhi',
    stationId: 'NDLS'
  });
  batch.set(db.collection('trains').doc('TRN-KMBH1'), {
    name: 'Kumbh Special 1',
    number: '04001',
    platform: '15',
    delay: 30,
    passengerLoad: 110,
    status: 'DELAYED',
    destination: 'Prayagraj',
    stationId: 'NDLS'
  });
  batch.set(db.collection('trains').doc('TRN-KMBH2'), {
    name: 'Kumbh Special 2',
    number: '04002',
    platform: '15',
    delay: 30,
    passengerLoad: 105,
    status: 'DELAYED',
    destination: 'Prayagraj',
    stationId: 'NDLS'
  });

  // HIGH RISK SCENARIO (NDLS Platform 14)
  const ndlsRiskRef = db.collection('risk_predictions').doc('PRED-NDLS-PF14');
  batch.set(ndlsRiskRef, {
    stationId: 'NDLS',
    platformId: '14',
    score: 87,
    level: 'CRITICAL',
    factors: ['3 trains delayed', 'Festival season surge', 'Platform 14 load 94%', '3 crowd reports in 15min'],
    generatedAt: FieldValue.serverTimestamp(),
    alertSent: true
  });

  const ndlsIncidentRef = db.collection('incidents').doc('INC-NDLS-CROWD');
  batch.set(ndlsIncidentRef, {
    type: 'crowd_crush_risk',
    reports: ['REP-NDLS-01', 'REP-NDLS-02', 'REP-NDLS-03'],
    timeline: [{ time: new Date().toISOString(), event: 'Detected high risk on PF-14' }],
    evidence: [],
    status: 'ACTIVE',
    assignedTo: 'RPF_TEAM_ALPHA',
    stationId: 'NDLS',
    platformId: '14'
  });

  // REPORTS (New Delhi High Risk)
  const createReport = (id: string, type: string, stationId: string, platformId: string) => {
    batch.set(db.collection('reports').doc(id), {
      type,
      subtype: 'general',
      severity: 'HIGH',
      description: `Automated seed report for ${type}`,
      photoUrl: null,
      coordinates: null,
      pnr: 'SEEDPNR',
      stationId,
      platformId,
      status: 'OPEN',
      userId: 'SEED_USER',
      createdAt: FieldValue.serverTimestamp(),
      aiClassification: type,
      assignedTo: null
    });
  };

  createReport('REP-NDLS-01', 'CROWD', 'NDLS', '14');
  createReport('REP-NDLS-02', 'CROWD', 'NDLS', '14');
  createReport('REP-NDLS-03', 'CROWD', 'NDLS', '14');
  createReport('REP-NDLS-04', 'SAFETY', 'NDLS', '14'); // harassment
  createReport('REP-NDLS-05', 'HYGIENE', 'NDLS', '14'); // dirty toilet
  createReport('REP-NDLS-06', 'HYGIENE', 'NDLS', '14');
  createReport('REP-NDLS-07', 'MEDICAL', 'NDLS', '14');

  // REPORTS (Mumbai CST)
  createReport('REP-CSTM-01', 'HYGIENE', 'CSTM', '4');
  createReport('REP-CSTM-02', 'HYGIENE', 'CSTM', '6');
  createReport('REP-CSTM-03', 'SAFETY', 'CSTM', '1'); // theft

  // REPORTS (Chennai Central)
  createReport('REP-MAS-01', 'INFRASTRUCTURE', 'MAS', '3'); // broken escalator

  // 50 Historical Reports
  const reportTypes = ['CROWD', 'SAFETY', 'HYGIENE', 'INFRASTRUCTURE', 'MEDICAL', 'INFORMATION'];
  const stations = ['NDLS', 'CSTM', 'MAS'];
  
  for (let i = 0; i < 50; i++) {
    const type = reportTypes[randomInt(0, reportTypes.length)];
    const stationId = stations[randomInt(0, stations.length)];
    const platformId = randomInt(1, 10).toString();
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - randomInt(1, 30));

    batch.set(db.collection('reports').doc(`HIST-REP-${i}`), {
      type,
      subtype: 'historical',
      severity: 'MEDIUM',
      description: `Historical data point for analytics`,
      photoUrl: null,
      coordinates: null,
      pnr: 'HISTPNR',
      stationId,
      platformId,
      status: 'RESOLVED',
      userId: 'HIST_USER',
      createdAt: Timestamp.fromDate(pastDate),
      aiClassification: type,
      assignedTo: 'HIST_STAFF'
    });
  }

  await batch.commit();
  console.log('Seed data successfully generated.');
}

seedData().catch(console.error);
