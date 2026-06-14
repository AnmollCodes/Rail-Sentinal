
export type Role = 'passenger' | 'station_staff' | 'rpf_officer' | 'station_master' | 'ir_official' | 'admin';

export type IncidentType = 'CROWD' | 'SAFETY' | 'HYGIENE' | 'INFRASTRUCTURE' | 'MEDICAL' | 'INFORMATION' | 'THEFT' | 'LOST_FOUND';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export interface Station {
  id: string;
  name: string;
  shortCode: string;
  city: string;
  zone: string;
  totalPlatforms: number;
  capacity: number;
  riskScore: number;
  riskLevel: RiskLevel;
  liftStatus: string[];
  coordinates: { lat: number; lng: number };
  lastUpdated: any;
}

export interface Platform {
  id: string;
  stationId: string;
  number: number;
  displayName: string;
  crowdDensity: number;
  currentLoad: number;
  capacity: number;
  riskLevel: RiskLevel;
  status: string;
  trainList: string[];
  coordinates: { lat: number; lng: number };
}

export interface User {
  uid: string;
  name: string;
  role: Role;
  points: number;
  onboardingCompleted: boolean;
  homeStation?: string;
  accessibilityNeeds?: string[];
  safetyModeActive: boolean;
  createdAt: any;
}

export interface AIClassification {
  category: IncidentType;
  subtype: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  suggestedAction: string;
  estimatedResolutionMinutes: number;
  requiresRPF: boolean;
}

export interface Report {
  id: string;
  reportId: string;
  type: IncidentType;
  severity: string;
  description: string;
  stationId: string;
  platformId?: string;
  status: 'submitted' | 'classified' | 'assigned' | 'in_progress' | 'resolved';
  userId: string;
  createdAt: any;
  coordinates?: { lat: number; lng: number };
  photoUrl?: string;
  pnr?: string;
  itemDescription?: string;
  lastSeenLocation?: string;
  aiClassification?: AIClassification;
  timeline?: {
    status: string;
    timestamp: any;
    note?: string;
    actor?: string;
    role?: string;
  }[];
}

export interface AuditLog {
  id: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  targetId: string;
  targetType: 'report' | 'station' | 'user' | 'task';
  timestamp: any;
  details: string;
  metadata?: any;
}
