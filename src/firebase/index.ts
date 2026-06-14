'use client';

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAUl0o_G0G1Oznw66Pqlx0ZC6jAWU4rsqI",
  authDomain: "studio-2362209349-ae74c.firebaseapp.com",
  projectId: "studio-2362209349-ae74c",
  storageBucket: "studio-2362209349-ae74c.firebasestorage.app",
  messagingSenderId: "714446061293",
  appId: "1:714446061293:web:fe580c0c2e3cc98e8f16e4"
};

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;

export function initializeFirebase() {
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }
  auth = getAuth(app);
  db = getFirestore(app);
  return { app, auth, db };
}

export { FirebaseProvider } from './provider';
export { FirebaseClientProvider } from './client-provider';
export { useCollection } from './firestore/use-collection';
export { useDoc } from './firestore/use-doc';
export { useUser } from './auth/use-user';

export const useFirebase = () => initializeFirebase();
export const useFirebaseApp = () => initializeFirebase().app;
export const useFirestore = () => initializeFirebase().db;
export const useAuth = () => initializeFirebase().auth;