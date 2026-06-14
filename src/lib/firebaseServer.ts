/**
 * @fileOverview Server-safe Firebase client initializer for use in Genkit flows.
 * Uses the Firebase Client SDK (not Admin SDK) so Firestore rules apply.
 * Safe to call from 'use server' context — no 'use client' directive.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyAUl0o_G0G1Oznw66Pqlx0ZC6jAWU4rsqI",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "studio-2362209349-ae74c.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "studio-2362209349-ae74c",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "studio-2362209349-ae74c.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "714446061293",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:714446061293:web:fe580c0c2e3cc98e8f16e4",
};

let _app: FirebaseApp | null = null;
let _db: Firestore | null = null;
let _storage: FirebaseStorage | null = null;

/**
 * Returns initialized Firebase db and storage.
 * Idempotent — safe to call multiple times.
 */
export function initializeFirebase(): { db: Firestore; storage: FirebaseStorage } {
  if (!_app) {
    try {
      _app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    } catch (e) {
      console.error('[initializeFirebase] App init failed:', e);
      throw new Error('Firebase initialization failed in server context.');
    }
  }
  if (!_db) _db = getFirestore(_app);
  if (!_storage) _storage = getStorage(_app);
  return { db: _db, storage: _storage };
}
