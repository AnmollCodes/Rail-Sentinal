
import { initializeApp, getApps, App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

let adminApp: App;

function getAdminApp(): App {
  // Firebase Studio and App Hosting provide ADC automatically
  if (getApps().length > 0) return getApps()[0] as App;
  
  adminApp = initializeApp({
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  });
  return adminApp;
}

export function getAdminDb() {
  return getFirestore(getAdminApp());
}
