'use client';

import { useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { initializeFirebase } from '@/firebase';

export interface UserProfile {
  uid: string;
  role: 'passenger' | 'station_staff' | 'rpf_officer' | 'station_master' | 'admin' | 'ir_official';
  name: string;
  points: number;
  onboardingCompleted: boolean;
  accessibilityNeeds?: string[];
  homeStation?: string;
  safetyModeActive: boolean;
  createdAt?: any;
}

export function useUser() {
  const { auth, db } = initializeFirebase();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth || !db) return;

    const unsubscribeAuth = onAuthStateChanged(auth, async (authUser) => {
      if (authUser) {
        setUser(authUser);
        
        const userRef = doc(db, 'users', authUser.uid);
        const unsubscribeProfile = onSnapshot(userRef, (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
            setLoading(false);
          } else {
            const defaultProfile: UserProfile = {
              uid: authUser.uid,
              role: 'passenger',
              name: 'Passenger',
              points: 0,
              onboardingCompleted: false,
              safetyModeActive: false,
              homeStation: 'NDLS'
            };
            setDoc(userRef, { ...defaultProfile, createdAt: serverTimestamp() }, { merge: true })
              .then(() => {
                setProfile(defaultProfile);
                setLoading(false);
              })
              .catch((err) => {
                console.error("Profile set error:", err);
                setLoading(false);
              });
          }
        }, (err) => {
          console.error("Profile listen error:", err);
          setLoading(false);
        });

        return () => unsubscribeProfile();
      } else {
        try {
          if (auth.app.options.apiKey && auth.app.options.apiKey !== 'undefined') {
            await signInAnonymously(auth);
          } else {
            console.warn("Firebase API key missing - sign in deferred.");
            setLoading(false);
          }
        } catch (err) {
          console.error("Auto sign-in failed:", err);
          setLoading(false);
        }
      }
    });

    return () => unsubscribeAuth();
  }, [auth, db]);

  return { user, profile, uid: user?.uid, loading };
}
