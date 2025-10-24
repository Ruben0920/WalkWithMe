import { useState, useEffect } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { firestoreDB } from '../firebaseConfig';

interface ProtectorInvitation {
  id: string;
  inviteCode: string;
  invitedEmail: string;
  invitedBy: string;
  invitedByName: string;
  permissions: {
    canViewLocation: boolean;
    canReceiveAlerts: boolean;
    isEmergencyContact: boolean;
  };
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  createdAt: any;
  expiresAt: any;
  acceptedAt?: any;
  acceptedBy?: string;
}

export function useProtectorInvitations() {
  const { currentUser } = useAuth();
  const [invitations, setInvitations] = useState<ProtectorInvitation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.uid) {
      setInvitations([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(firestoreDB, 'users', currentUser.uid, 'invitations'),
      where('status', '==', 'pending')
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const invitationsData: ProtectorInvitation[] = [];
      querySnapshot.forEach((doc) => {
        invitationsData.push({
          id: doc.id,
          ...doc.data(),
        } as ProtectorInvitation);
      });
      setInvitations(invitationsData);
      setLoading(false);
    });

    return unsubscribe;
  }, [currentUser?.uid]);

  const generateInviteCode = (): string => {
    // Generate a simple 8-character code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createInvitation = async (
    invitedEmail: string,
    permissions: {
      canViewLocation: boolean;
      canReceiveAlerts: boolean;
      isEmergencyContact: boolean;
    }
  ): Promise<string> => {
    if (!currentUser?.uid || !currentUser.displayName) {
      throw new Error('No authenticated user');
    }

    try {
      const inviteCode = generateInviteCode();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

      const invitationData = {
        inviteCode,
        invitedEmail,
        invitedBy: currentUser.uid,
        invitedByName: currentUser.displayName,
        permissions,
        status: 'pending',
        createdAt: serverTimestamp(),
        expiresAt: expiresAt,
      };

      const docRef = await addDoc(
        collection(firestoreDB, 'users', currentUser.uid, 'invitations'),
        invitationData
      );

      return inviteCode;
    } catch (error) {
      console.error('Error creating invitation:', error);
      throw error;
    }
  };

  const acceptInvitation = async (inviteCode: string): Promise<void> => {
    if (!currentUser?.uid || !currentUser.email || !currentUser.displayName) {
      throw new Error('No authenticated user');
    }

    try {
      // Find the invitation by code
      let invitationDoc: any = null;
      let inviterUid: string | null = null;

      // We need to search across all users' invitations (this is a limitation of Firestore)
      // In a real app, you'd use a top-level invitations collection or Cloud Functions
      const usersSnapshot = await collection(firestoreDB, 'users').get();

      for (const userDoc of usersSnapshot.docs) {
        const invitationsQuery = query(
          collection(firestoreDB, 'users', userDoc.id, 'invitations'),
          where('inviteCode', '==', inviteCode),
          where('status', '==', 'pending')
        );

        const invitationSnapshot = await invitationsQuery.get();
        if (!invitationSnapshot.empty) {
          invitationDoc = invitationSnapshot.docs[0];
          inviterUid = userDoc.id;
          break;
        }
      }

      if (!invitationDoc || !inviterUid) {
        throw new Error('Invalid or expired invitation code');
      }

      const invitationData = invitationDoc.data();

      // Check if invitation is expired
      if (invitationData.expiresAt?.toDate() < new Date()) {
        throw new Error('Invitation has expired');
      }

      // Check if email matches
      if (invitationData.invitedEmail !== currentUser.email) {
        throw new Error('This invitation is for a different email address');
      }

      // Update the invitation status
      await updateDoc(invitationDoc.ref, {
        status: 'accepted',
        acceptedAt: serverTimestamp(),
        acceptedBy: currentUser.uid,
      });

      // Add to the inviter's protector arrays
      const inviterRef = doc(firestoreDB, 'users', inviterUid);
      const inviterDoc = await inviterRef.get();
      const inviterData = inviterDoc.data();

      if (inviterData) {
        const updatedProtectors = [...(inviterData.protectors || []), {
          name: currentUser.displayName,
          email: currentUser.email,
          phone: '', // Could be added later
          relationship: 'Invited Protector',
          isEmergencyContact: invitationData.permissions.isEmergencyContact,
          permissions: invitationData.permissions,
        }];

        const updates: any = {
          protectors: updatedProtectors,
        };

        if (invitationData.permissions.canViewLocation) {
          updates.protectorUids = [...(inviterData.protectorUids || []), currentUser.uid];
        }

        if (invitationData.permissions.canReceiveAlerts || invitationData.permissions.isEmergencyContact) {
          updates.emergencyProtectorUids = [...(inviterData.emergencyProtectorUids || []), currentUser.uid];
        }

        await updateDoc(inviterRef, updates);
      }

    } catch (error) {
      console.error('Error accepting invitation:', error);
      throw error;
    }
  };

  const cancelInvitation = async (invitationId: string): Promise<void> => {
    if (!currentUser?.uid) {
      throw new Error('No authenticated user');
    }

    try {
      await updateDoc(
        doc(firestoreDB, 'users', currentUser.uid, 'invitations', invitationId),
        {
          status: 'cancelled',
        }
      );
    } catch (error) {
      console.error('Error cancelling invitation:', error);
      throw error;
    }
  };

  return {
    invitations,
    loading,
    createInvitation,
    acceptInvitation,
    cancelInvitation,
  };
}
