'use client';

import { useEffect } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';

/**
 * Background component for staff members to update their real-time location.
 * Enables the "nearest responder" agentic logic for SOS and tasks.
 */
export function StaffLocationTracker() {
  const { user, profile } = useUser();
  const db = useFirestore();

  useEffect(() => {
    if (!user || !db || !['station_staff', 'rpf_officer', 'station_master'].includes(profile?.role || '')) {
      return;
    }

    const updateLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const userRef = doc(db, 'users', user.uid);
          updateDoc(userRef, {
            lastLocation: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              updatedAt: serverTimestamp()
            }
          }).catch(() => {
            // Silently fail in background
          });
        },
        null,
        { enableHighAccuracy: true }
      );
    };

    // Update every 2 minutes
    const interval = setInterval(updateLocation, 120000);
    updateLocation(); // Initial update

    return () => clearInterval(interval);
  }, [user, db, profile?.role]);

  return null;
}
