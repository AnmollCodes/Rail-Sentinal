import { Station, Platform, Report, User, AIClassification } from './types';

export const STATIONS: Station[] = [
  {
    id: 'NDLS',
    name: 'New Delhi',
    shortCode: 'NDLS',
    city: 'Delhi',
    zone: 'Northern',
    totalPlatforms: 16,
    capacity: 500000,
    riskScore: 87,
    riskLevel: 'critical',
    liftStatus: ['working', 'repair'],
    coordinates: { lat: 28.6415, lng: 77.2197 },
    lastUpdated: Date.now()
  },
  {
    id: 'CSMT',
    name: 'Mumbai CST',
    shortCode: 'CSMT',
    city: 'Mumbai',
    zone: 'Central',
    totalPlatforms: 18,
    capacity: 600000,
    riskScore: 45,
    riskLevel: 'moderate',
    liftStatus: ['working'],
    coordinates: { lat: 18.9402, lng: 72.8352 },
    lastUpdated: Date.now()
  },
  {
    id: 'MAS',
    name: 'Chennai Central',
    shortCode: 'MAS',
    city: 'Chennai',
    zone: 'Southern',
    totalPlatforms: 15,
    capacity: 400000,
    riskScore: 22,
    riskLevel: 'low',
    liftStatus: ['working'],
    coordinates: { lat: 13.0827, lng: 80.2707 },
    lastUpdated: Date.now()
  }
];

export const PLATFORMS: Platform[] = [
  {
    id: 'NDLS-P14',
    stationId: 'NDLS',
    number: 14,
    displayName: 'Platform 14',
    crowdDensity: 92,
    currentLoad: 4500,
    capacity: 5000,
    riskLevel: 'critical',
    status: 'Critical',
    trainList: ['T12401', 'T12301'],
    coordinates: { lat: 28.6415, lng: 77.2197 }
  },
  {
    id: 'NDLS-P1',
    stationId: 'NDLS',
    number: 1,
    displayName: 'Platform 1',
    crowdDensity: 30,
    currentLoad: 1500,
    capacity: 5000,
    riskLevel: 'low',
    status: 'Safe',
    trainList: ['T12002'],
    coordinates: { lat: 28.6415, lng: 77.2197 }
  }
];

export const REPORTS: Report[] = [
  {
    id: 'R1',
    reportId: 'R1',
    type: 'CROWD',
    severity: 'high',
    description: 'Massive crowding at Platform 14 due to multiple train delays. People are struggling to move.',
    stationId: 'NDLS',
    platformId: 'NDLS-P14',
    status: 'submitted',
    userId: 'U1',
    createdAt: Date.now() - 1000 * 60 * 15,
    aiClassification: {
      category: 'CROWD',
      subtype: 'overcrowding',
      severity: 'high',
      suggestedAction: 'Deploy RPF',
      estimatedResolutionMinutes: 30,
      requiresRPF: true
    }
  }
];

export const USERS: User[] = [
  {
    uid: 'master_1',
    name: 'Rohan Sharma',
    role: 'station_master',
    points: 0,
    onboardingCompleted: true,
    safetyModeActive: false,
    createdAt: Date.now()
  },
  {
    uid: 'passenger_1',
    name: 'Amit Kumar',
    role: 'passenger',
    points: 150,
    onboardingCompleted: true,
    safetyModeActive: false,
    createdAt: Date.now()
  }
];
