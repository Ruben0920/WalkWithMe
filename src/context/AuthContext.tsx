import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import messaging from '@react-native-firebase/messaging';
import { firebaseAuth, firestoreDB } from '../firebaseConfig';

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  signup: (email: string, password: string, displayName: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  async function signup(email: string, password: string, displayName: string): Promise<void> {
    try {
      const result = await createUserWithEmailAndPassword(firebaseAuth, email, password);

      // Update the user's display name
      await updateProfile(result.user, { displayName });

      // Request notification permissions and get FCM token
      const authStatus = await messaging().requestPermission();
      let fcmToken = null;

      if (authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL) {
        fcmToken = await messaging().getToken();
      }

      // Create user profile in Firestore
      await setDoc(doc(firestoreDB, 'users', result.user.uid), {
        uid: result.user.uid,
        email: result.user.email,
        displayName: displayName,
        phoneNumber: '',
        protectorUids: [], // Will be populated when users add protectors
        emergencyProtectorUids: [], // Will be populated when users add emergency contacts
        language: 'en', // Default to English, can be changed later
        deviceTokens: fcmToken ? [fcmToken] : [], // Store FCM token for push notifications
        protectors: [], // Detailed info for UI display (not used for security)
        locationPreferences: {
          shareLocationWithProtectors: true,
          shareLocationWithPublic: false,
          locationUpdateInterval: 5, // 5 minutes
        },
        privacySettings: {
          allowWalkInvites: true,
          publicProfile: false,
          emergencyAlertsEnabled: true,
        },
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Signup error:', error);
      throw error;
    }
  }

  async function login(email: string, password: string): Promise<void> {
    try {
      await signInWithEmailAndPassword(firebaseAuth, email, password);

      // Update FCM token on login
      await updateFCMToken();
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  async function updateFCMToken(): Promise<void> {
    if (!currentUser?.uid) return;

    try {
      // Request notification permissions
      const authStatus = await messaging().requestPermission();

      if (authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL) {
        const fcmToken = await messaging().getToken();

        if (fcmToken) {
          // Update user's device tokens in Firestore
          await updateDoc(doc(firestoreDB, 'users', currentUser.uid), {
            deviceTokens: [fcmToken], // Store as array for multiple devices
            lastActiveAt: serverTimestamp(),
          });

          // Listen for token refresh
          messaging().onTokenRefresh(async (newToken) => {
            await updateDoc(doc(firestoreDB, 'users', currentUser.uid), {
              deviceTokens: [newToken],
            });
          });
        }
      }
    } catch (error) {
      console.error('Error updating FCM token:', error);
    }
  }

  async function logout(): Promise<void> {
    try {
      await signOut(firebaseAuth);
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  }

  const value = {
    currentUser,
    loading,
    signup,
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
