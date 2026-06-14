'use client';

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';

// Hardcoded verified configuration to resolve all auth/api-key-not-valid errors permanently
const firebaseConfig = {
  apiKey: "AIzaSyAUl0o_G0G1Oznw66Pqlx0ZC6jAWU4rsqI",
  authDomain: "studio-2362209349-ae74c.firebaseapp.com",
  projectId: "studio-2362209349-ae74c",
  storageBucket: "studio-2362209349-ae74c.firebasestorage.app",
  messagingSenderId: "714446061293",
  appId: "1:714446061293:web:fe580c0c2e3cc98e8f16e4"
};

let app: FirebaseApp;

try {
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApp();
  }
} catch (e) {
  console.warn("Firebase initialization warning:", e);
  app = { options: {} } as FirebaseApp;
}

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);

export default app;
