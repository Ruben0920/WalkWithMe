import React, { useState } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';
import {
  doc,
  updateDoc,
  addDoc,
  collection,
  getDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { firestoreDB } from '../firebaseConfig';

interface PanicButtonProps {
  sessionId: string;
  currentLocation?: {
    latitude: number;
    longitude: number;
  };
  style?: ViewStyle;
  textStyle?: TextStyle;
  size?: 'small' | 'medium' | 'large';
  variant?: 'primary' | 'emergency' | 'minimal';
  disabled?: boolean;
  onPanicTriggered?: () => void;
  showConfirmation?: boolean;
}

export default function PanicButton({
  sessionId,
  currentLocation,
  style,
  textStyle,
  size = 'medium',
  variant = 'emergency',
  disabled = false,
  onPanicTriggered,
  showConfirmation = true,
}: PanicButtonProps) {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [triggering, setTriggering] = useState(false);

  const handlePanicPress = async () => {
    if (!sessionId || !currentUser?.uid) {
      Alert.alert(t('errors.error'), t('panic.noSessionOrUser'));
      return;
    }

    if (showConfirmation !== false) {
      // Show confirmation dialog first (default behavior)
      Alert.alert(
        t('panic.emergencyTitle'),
        t('panic.emergencyConfirm'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('panic.sendAlert'),
            style: 'destructive',
            onPress: async () => {
              await triggerEmergencyAlert();
            },
          },
        ]
      );
    } else {
      // Skip confirmation and trigger immediately
      await triggerEmergencyAlert();
    }
  };

  const triggerEmergencyAlert = async () => {
    if (!sessionId || !currentUser?.uid) return;

    setTriggering(true);
    try {
      // Update session with emergency triggered
      await updateDoc(doc(firestoreDB, 'walkSessions', sessionId), {
        emergencyTriggered: true,
        lastCheckIn: serverTimestamp(), // Update check-in when emergency is triggered
      });

      // Get current location from session if not provided
      let locationData;
      if (currentLocation) {
        locationData = {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          address: '',
        };
      } else {
        // Get from session data
        const sessionDoc = await getDoc(doc(firestoreDB, 'walkSessions', sessionId));
        const sessionData = sessionDoc.data();
        locationData = sessionData?.currentLocation || {
          latitude: 0,
          longitude: 0,
          address: t('panic.locationUnknown'),
        };
      }

      // Create emergency alert in Firestore
      const alertData = {
        sessionId,
        userId: currentUser.uid,
        alertType: 'emergency',
        status: 'active',
        location: locationData,
        timestamp: serverTimestamp(),
        message: t('panic.panicButtonMessage'),
        responseActions: [],
      };

      await addDoc(collection(firestoreDB, 'alerts'), alertData);

      // Call optional callback
      onPanicTriggered?.();

      Alert.alert(
        t('panic.alertSent'),
        t('panic.emergencyContactsNotified')
      );

    } catch (error) {
      console.error('Error triggering panic alert:', error);
      Alert.alert(t('errors.error'), t('panic.failedToSendAlert'));
    } finally {
      setTriggering(false);
    }
  };

  const getButtonStyles = () => {
    const baseStyles: ViewStyle = {
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#FF3B30',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 6,
    };

    const sizeStyles: ViewStyle = {
      small: { paddingHorizontal: 20, paddingVertical: 12 },
      medium: { paddingHorizontal: 30, paddingVertical: 18 },
      large: { paddingHorizontal: 40, paddingVertical: 24 },
    }[size];

    const variantStyles: ViewStyle = {
      primary: {
        backgroundColor: '#007AFF',
      },
      emergency: {
        backgroundColor: '#FF3B30',
      },
      minimal: {
        backgroundColor: 'transparent',
        borderWidth: 2,
        borderColor: '#FF3B30',
      },
    }[variant];

    return { ...baseStyles, ...sizeStyles, ...variantStyles };
  };

  const getTextStyles = () => {
    const baseStyles: TextStyle = {
      fontWeight: 'bold',
      letterSpacing: 1,
    };

    const sizeStyles: TextStyle = {
      small: { fontSize: 14 },
      medium: { fontSize: 18 },
      large: { fontSize: 24 },
    }[size];

    const variantStyles: TextStyle = {
      primary: { color: '#fff' },
      emergency: { color: '#fff' },
      minimal: { color: '#FF3B30' },
    }[variant];

    return { ...baseStyles, ...sizeStyles, ...variantStyles, ...textStyle };
  };

  const getButtonText = () => {
    if (triggering) return t('panic.sending');

    switch (variant) {
      case 'primary':
        return t('panic.emergency');
      case 'emergency':
        return t('panic.emergency');
      case 'minimal':
        return t('panic.emergency');
      default:
        return t('panic.emergency');
    }
  };

  return (
    <TouchableOpacity
      style={[getButtonStyles(), style]}
      onPress={handlePanicPress}
      disabled={disabled || triggering}
      activeOpacity={0.8}
    >
      {triggering ? (
        <ActivityIndicator color="#fff" size="small" />
      ) : (
        <Text style={getTextStyles()}>{getButtonText()}</Text>
      )}
    </TouchableOpacity>
  );
}
