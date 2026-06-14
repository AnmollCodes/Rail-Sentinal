'use client';

import { useState, useEffect } from 'react';
import { User, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

export interface UserProfile {
  uid: string;
  role: 'passenger' | 'station_master' | 'rpf_officer' | 'station_staff' | 'ir_official' | 'admin';
  name: string;
  points: number;
  safetyModeActive: boolean;
  onboardingCompleted: boolean;
  homeStation?: string;
  gender?: 'male' | 'female' | 'other';
  accessibilityNeeds?: string[];
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        const userRef = doc(db, 'users', firebaseUser.uid);
        
        const unsubProfile = onSnapshot(userRef, (snap) => {
          if (!snap.exists()) {
            const defaultProfile: UserProfile = {
              uid: firebaseUser.uid,
              role: 'passenger',
              name: 'Passenger',
              points: 0,
              safetyModeActive: false,
              onboardingCompleted: false,
              homeStation: 'NDLS'
            };
            setDoc(userRef, { ...defaultProfile, createdAt: serverTimestamp() }).catch(console.error);
            setProfile(defaultProfile);
          } else {
            setProfile(snap.data() as UserProfile);
          }
          setLoading(false);
        }, (err) => {
          console.error('Profile sync error:', err);
          setLoading(false);
        });

        return () => unsubProfile();
      } else {
        try {
          await signInAnonymously(auth);
        } catch (err: any) {
          console.error('Anonymous login failed:', err);
          setLoading(false);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  return { user, profile, loading, uid: user?.uid ?? null };
}
