import { useState, useEffect, useRef } from 'react';
import {
  doc,
  updateDoc,
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import { Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { firestoreDB } from '../firebaseConfig';
import { useTranslation } from 'react-i18next';

interface UseHeartbeatCheckOptions {
  sessionId: string;
  checkInInterval: number; // minutes
  timeoutDuration: number; // minutes to wait for response
}

export function useHeartbeatCheck({
  sessionId,
  checkInInterval,
  timeoutDuration = 5,
}: UseHeartbeatCheckOptions) {
  const { currentUser } = useAuth();
  const { t } = useTranslation();
  const [isActive, setIsActive] = useState(false);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [lastPromptTime, setLastPromptTime] = useState<Date | null>(null);
  const [awaitingResponse, setAwaitingResponse] = useState(false);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (sessionId && currentUser?.uid) {
      startHeartbeat();
    }

    return () => {
      stopHeartbeat();
    };
  }, [sessionId, currentUser?.uid]);

  const startHeartbeat = () => {
    setIsActive(true);

    // Start the check-in interval
    intervalRef.current = setInterval(() => {
      promptCheckIn();
    }, checkInInterval * 60 * 1000); // Convert minutes to milliseconds
  };

  const stopHeartbeat = () => {
    setIsActive(false);
    setShowCheckInModal(false);
    setAwaitingResponse(false);

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const promptCheckIn = () => {
    if (awaitingResponse) {
      // User didn't respond to previous prompt, trigger alert
      triggerMissedCheckIn();
      return;
    }

    setLastPromptTime(new Date());
    setAwaitingResponse(true);
    setShowCheckInModal(true);

    // Start timeout for response
    timeoutRef.current = setTimeout(() => {
      if (awaitingResponse) {
        triggerMissedCheckIn();
      }
    }, timeoutDuration * 60 * 1000); // Convert minutes to milliseconds
  };

  const confirmCheckIn = async () => {
    if (!sessionId || !currentUser?.uid) return;

    try {
      await updateDoc(doc(firestoreDB, 'walkSessions', sessionId), {
        lastCheckIn: serverTimestamp(),
      });

      setShowCheckInModal(false);
      setAwaitingResponse(false);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    } catch (error) {
      console.error('Error updating check-in:', error);
      Alert.alert(t('errors.error'), t('heartbeat.failedToUpdateCheckIn'));
    }
  };

  const dismissCheckIn = () => {
    // User dismissed without confirming - this counts as a missed check-in
    triggerMissedCheckIn();
  };

  const triggerMissedCheckIn = async () => {
    if (!sessionId || !currentUser?.uid) return;

    try {
      // Update session with alert triggered
      await updateDoc(doc(firestoreDB, 'walkSessions', sessionId), {
        alertTriggered: true,
        lastCheckIn: serverTimestamp(), // Update this to current time when alert is triggered
      });

      // Get current location from session for the alert
      const sessionRef = doc(firestoreDB, 'walkSessions', sessionId);
      const sessionDoc = await sessionRef.get();
      const sessionData = sessionDoc.data();

      // Create missed check-in alert
      const alertData = {
        sessionId,
        userId: currentUser.uid,
        alertType: 'missed_checkin',
        status: 'active',
        location: sessionData?.currentLocation || {
          latitude: 0,
          longitude: 0,
          address: 'Location unknown',
        },
        timestamp: serverTimestamp(),
        message: t('alerts.missedCheckInMessage'),
        responseActions: [],
      };

      await addDoc(collection(firestoreDB, 'alerts'), alertData);

      setShowCheckInModal(false);
      setAwaitingResponse(false);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      Alert.alert(
        t('alerts.missedCheckInTitle'),
        t('alerts.missedCheckInTriggered')
      );

    } catch (error) {
      console.error('Error triggering missed check-in:', error);
      Alert.alert(t('errors.error'), t('heartbeat.failedToTriggerAlert'));
    }
  };

  return {
    isActive,
    showCheckInModal,
    confirmCheckIn,
    dismissCheckIn,
    stopHeartbeat,
  };
}
