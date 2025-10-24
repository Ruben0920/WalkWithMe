import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Location from 'expo-location';
import {
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useUserProfile } from '../hooks/useUserProfile';
import { firestoreDB } from '../firebaseConfig';

interface WalkStartScreenProps {
  navigation: any;
}

export default function WalkStartScreen({ navigation }: WalkStartScreenProps) {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const { userProfile } = useUserProfile();
  const [selectedDuration, setSelectedDuration] = useState(30);
  const [selectedProtectors, setSelectedProtectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const durations = [
    { label: t('walkStart.15min'), value: 15 },
    { label: t('walkStart.30min'), value: 30 },
    { label: t('walkStart.60min'), value: 60 },
  ];

  const handleToggleProtector = (protectorUid: string) => {
    setSelectedProtectors(prev =>
      prev.includes(protectorUid)
        ? prev.filter(uid => uid !== protectorUid)
        : [...prev, protectorUid]
    );
  };

  const handleStartWalk = async () => {
    if (!currentUser?.uid || !userProfile) {
      Alert.alert(t('errors.error'), t('errors.profileLoadError'));
      return;
    }

    setLoading(true);
    try {
      // Request location permission
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('permissions.permissionDenied'), t('permissions.locationPermissionRequired'));
        return;
      }

      // Get current location
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      // Create walk session in Firestore
      const sessionData = {
        userId: currentUser.uid,
        status: 'active',
        isActive: true,
        startTime: serverTimestamp(),
        startLocation: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          address: '', // Could be reverse geocoded later
        },
        currentLocation: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          timestamp: serverTimestamp(),
        },
        route: [],
        checkInInterval: selectedDuration,
        lastCheckIn: serverTimestamp(),
        walkingPartnerId: null,
        protectors: selectedProtectors,
        emergencyTriggered: false,
      };

      const docRef = await addDoc(collection(firestoreDB, 'walkSessions'), sessionData);

      // Navigate to active walk screen with session ID
      navigation.navigate('MainTabs', { screen: 'ActiveWalk', params: { sessionId: docRef.id } });

    } catch (error: any) {
      console.error('Error starting walk:', error);
      Alert.alert(t('errors.error'), error.message || t('errors.failedToStartWalk'));
    } finally {
      setLoading(false);
    }
  };

  const availableProtectors = userProfile?.protectorUids || [];
  const emergencyProtectors = userProfile?.emergencyProtectorUids || [];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('walkStart.title')}</Text>
        <Text style={styles.subtitle}>{t('walkStart.subtitle')}</Text>
      </View>

      <View style={styles.content}>
        {/* Duration Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('walkStart.howLongWalking')}</Text>
          <View style={styles.durationOptions}>
            {durations.map((duration) => (
              <TouchableOpacity
                key={duration.value}
                style={[
                  styles.durationButton,
                  selectedDuration === duration.value && styles.durationButtonSelected,
                ]}
                onPress={() => setSelectedDuration(duration.value)}
              >
                <Text
                  style={[
                    styles.durationButtonText,
                    selectedDuration === duration.value && styles.durationButtonTextSelected,
                  ]}
                >
                  {duration.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Protector Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('walkStart.whoNotified')}</Text>

          {availableProtectors.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>{t('walkStart.noProtectorsYet')}</Text>
              <Text style={styles.emptyStateSubtext}>
                {t('walkStart.addTrustedContacts')}
              </Text>
              <TouchableOpacity
                style={styles.goToProtectorsButton}
                onPress={() => navigation.navigate('Protectors')}
              >
                <Text style={styles.goToProtectorsText}>{t('walkStart.manageProtectors')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.protectorsList}>
              {/* Location Viewers */}
              {userProfile && availableProtectors.map((uid) => {
                const protector = userProfile.protectors.find(p => p.email === uid);
                if (!protector) return null;

                return (
                  <TouchableOpacity
                    key={uid}
                    style={[
                      styles.protectorRow,
                      selectedProtectors.includes(uid) && styles.protectorRowSelected,
                    ]}
                    onPress={() => handleToggleProtector(uid)}
                  >
                    <View style={styles.protectorInfo}>
                      <Text style={styles.protectorName}>{protector.name}</Text>
                      <Text style={styles.protectorEmail}>{protector.email}</Text>
                    </View>
                    <View style={styles.checkbox}>
                      {selectedProtectors.includes(uid) && (
                        <Text style={styles.checkboxMark}>✓</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}

              {/* Emergency Contacts (always included) */}
              {userProfile && emergencyProtectors.map((uid) => {
                const protector = userProfile.protectors.find(p => p.email === uid);
                if (!protector) return null;

                const isSelected = selectedProtectors.includes(uid);

                return (
                  <View key={`emergency-${uid}`} style={styles.emergencyRow}>
                    <View style={styles.emergencyBadge}>
                      <Text style={styles.emergencyBadgeText}>{t('walkStart.emergency')}</Text>
                    </View>
                    <View style={styles.protectorInfo}>
                      <Text style={[styles.protectorName, styles.emergencyName]}>
                        {protector.name}
                      </Text>
                      <Text style={styles.protectorEmail}>{protector.email}</Text>
                    </View>
                    <View style={[styles.checkbox, styles.emergencyCheckbox]}>
                      <Text style={styles.emergencyCheckboxMark}>✓</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Start Walk Button */}
        <TouchableOpacity
          style={[styles.startButton, loading && styles.startButtonDisabled]}
          onPress={handleStartWalk}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.startButtonText}>{t('walkStart.startWalk')}</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#007AFF',
    padding: 30,
    paddingTop: 50,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.9,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  durationOptions: {
    flexDirection: 'row',
    gap: 10,
  },
  durationButton: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ddd',
  },
  durationButtonSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  durationButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  durationButtonTextSelected: {
    color: '#fff',
  },
  emptyState: {
    backgroundColor: '#fff',
    padding: 30,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  goToProtectorsButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  goToProtectorsText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  protectorsList: {
    backgroundColor: '#fff',
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  protectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  protectorRowSelected: {
    backgroundColor: '#f0f8ff',
  },
  protectorInfo: {
    flex: 1,
  },
  protectorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  protectorEmail: {
    fontSize: 14,
    color: '#666',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxMark: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emergencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#fff5f5',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  emergencyBadge: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginRight: 10,
  },
  emergencyBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  emergencyName: {
    color: '#333',
  },
  emergencyCheckbox: {
    borderColor: '#FF3B30',
    backgroundColor: '#fff5f5',
  },
  emergencyCheckboxMark: {
    color: '#FF3B30',
  },
  startButton: {
    backgroundColor: '#34C759',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  startButtonDisabled: {
    backgroundColor: '#ccc',
  },
  startButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
});
