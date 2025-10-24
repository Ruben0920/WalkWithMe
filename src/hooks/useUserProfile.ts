import { useState, useEffect } from 'react';
import {
  doc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { firestoreDB } from '../firebaseConfig';
import { User as FirestoreUser, ProtectorRef } from '../types';

export function useUserProfile() {
  const { currentUser } = useAuth();
  const [userProfile, setUserProfile] = useState<FirestoreUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.uid) {
      setUserProfile(null);
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
      doc(firestoreDB, 'users', currentUser.uid),
      (doc) => {
        if (doc.exists()) {
          setUserProfile(doc.data() as FirestoreUser);
        } else {
          // User document doesn't exist, this shouldn't happen if AuthContext worked correctly
          console.error('User document not found');
          setUserProfile(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching user profile:', error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [currentUser?.uid]);

  const updateUserProfile = async (updates: Partial<FirestoreUser>) => {
    if (!currentUser?.uid) {
      throw new Error('No authenticated user');
    }

    try {
      // Update lastActiveAt timestamp
      const updatesWithTimestamp = {
        ...updates,
        lastActiveAt: serverTimestamp(),
      };

      await updateDoc(
        doc(firestoreDB, 'users', currentUser.uid),
        updatesWithTimestamp
      );
    } catch (error) {
      console.error('Error updating user profile:', error);
      throw error;
    }
  };

  const addProtector = async (protectorData: ProtectorRef) => {
    if (!currentUser?.uid || !userProfile) {
      throw new Error('No authenticated user or profile not loaded');
    }

    try {
      const updatedProtectors = [...userProfile.protectors, protectorData];

      // Update both display array and security arrays
      const updates: Partial<FirestoreUser> = {
        protectors: updatedProtectors,
      };

      // Add to security arrays if permissions are granted
      if (protectorData.permissions.canViewLocation) {
        if (!userProfile.protectorUids.includes(protectorData.email)) {
          // Note: This assumes we're using email as the UID for now
          // In a real app, you'd use the actual Firebase UID of the protector user
          updates.protectorUids = [...userProfile.protectorUids, protectorData.email];
        }
      }

      if (protectorData.permissions.canReceiveAlerts || protectorData.isEmergencyContact) {
        if (!userProfile.emergencyProtectorUids.includes(protectorData.email)) {
          updates.emergencyProtectorUids = [...userProfile.emergencyProtectorUids, protectorData.email];
        }
      }

      await updateUserProfile(updates);
    } catch (error) {
      console.error('Error adding protector:', error);
      throw error;
    }
  };

  const removeProtector = async (protectorEmail: string) => {
    if (!currentUser?.uid || !userProfile) {
      throw new Error('No authenticated user or profile not loaded');
    }

    try {
      const updatedProtectors = userProfile.protectors.filter(p => p.email !== protectorEmail);

      // Update both display array and security arrays
      const updates: Partial<FirestoreUser> = {
        protectors: updatedProtectors,
        protectorUids: userProfile.protectorUids.filter(uid => uid !== protectorEmail),
        emergencyProtectorUids: userProfile.emergencyProtectorUids.filter(uid => uid !== protectorEmail),
      };

      await updateUserProfile(updates);
    } catch (error) {
      console.error('Error removing protector:', error);
      throw error;
    }
  };

  return {
    userProfile,
    loading,
    updateUserProfile,
    addProtector,
    removeProtector,
  };
}
