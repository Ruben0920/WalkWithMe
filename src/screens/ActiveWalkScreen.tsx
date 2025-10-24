import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import {
  doc,
  onSnapshot,
  updateDoc,
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useHeartbeatCheck } from '../hooks/useHeartbeatCheck';
import { PanicButton } from '../components';
import { firestoreDB } from '../firebaseConfig';
import { WalkSession } from '../types';

interface ActiveWalkScreenProps {
  navigation: any;
  route: any;
}

interface LocationPoint {
  latitude: number;
  longitude: number;
  timestamp: Date;
}

export default function ActiveWalkScreen({ navigation, route }: ActiveWalkScreenProps) {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const { sessionId } = route.params;
  const [session, setSession] = useState<WalkSession | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LocationPoint | null>(null);
  const [watching, setWatching] = useState(false);
  const [loading, setLoading] = useState(true);

  // Initialize heartbeat check for safety monitoring
  const heartbeat = useHeartbeatCheck({
    sessionId: sessionId || '',
    checkInInterval: session?.checkInInterval || 15, // Default to 15 minutes if not set
    timeoutDuration: 3, // 3 minutes to respond
  });

  useEffect(() => {
    loadSessionData();
  }, [sessionId]);

  useEffect(() => {
    if (session) {
      requestLocationPermission();
    }
  }, [session]);

  const loadSessionData = async () => {
    if (!sessionId) return;

    try {
      const unsubscribe = onSnapshot(
        doc(firestoreDB, 'walkSessions', sessionId),
        (doc) => {
          if (doc.exists()) {
            setSession({ ...doc.data(), sessionId } as WalkSession);
          } else {
            Alert.alert(t('errors.error'), t('activeWalk.walkSessionNotFound'));
            navigation.goBack();
          }
          setLoading(false);
        },
        (error) => {
          console.error('Error loading session:', error);
          Alert.alert(t('errors.error'), t('activeWalk.failedToLoadSession'));
          setLoading(false);
        }
      );

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up session listener:', error);
      setLoading(false);
      return undefined;
    }
  };

  const updateSessionLocation = async (location: LocationPoint) => {
    if (!sessionId || !currentUser?.uid) return;

    try {
      const locationUpdate = {
        currentLocation: {
          latitude: location.latitude,
          longitude: location.longitude,
          timestamp: serverTimestamp(),
        },
        route: [
          ...(session?.route || []),
          {
            latitude: location.latitude,
            longitude: location.longitude,
            timestamp: serverTimestamp(),
          }
        ],
      };

      await updateDoc(doc(firestoreDB, 'walkSessions', sessionId), locationUpdate);
    } catch (error) {
      console.error('Error updating session location:', error);
    }
  };

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('permissions.permissionDenied'), t('activeWalk.locationPermissionRequired'));
        return;
      }
      await startLocationTracking();
    } catch (error) {
      console.error('Error requesting location permission:', error);
    }
  };

  const startLocationTracking = async () => {
    if (!sessionId) return;

    try {
      // Start watching position
      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 10000, // Update every 10 seconds
          distanceInterval: 15, // Or when moved 15 meters
        },
        async (location) => {
          const newPoint: LocationPoint = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            timestamp: new Date(),
          };

          setCurrentLocation(newPoint);
          await updateSessionLocation(newPoint);
        }
      );

      setWatching(true);
      return () => subscription.remove();
    } catch (error) {
      console.error('Error starting location tracking:', error);
      Alert.alert(t('errors.error'), t('activeWalk.failedToStartTracking'));
      return undefined;
    }
  };


  const handleEndWalk = async () => {
    if (!sessionId || !currentUser?.uid) return;

    Alert.alert(
      t('walkEnd.endWalk'),
      t('walkEnd.endWalkConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('walkEnd.endWalk'),
          onPress: async () => {
            try {
              // Update session to completed
              await updateDoc(doc(firestoreDB, 'walkSessions', sessionId), {
                status: 'completed',
                isActive: false,
                endTime: serverTimestamp(),
              });

              setWatching(false);
              navigation.goBack();
            } catch (error) {
              console.error('Error ending walk:', error);
              Alert.alert(t('errors.error'), t('walkEnd.failedToEndWalk'));
            }
          },
        },
      ]
    );
  };

  if (loading || !session) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>{t('activeWalk.loadingWalkSession')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('activeWalk.title')}</Text>
        <TouchableOpacity style={styles.endButton} onPress={handleEndWalk}>
          <Text style={styles.endButtonText}>{t('activeWalk.endWalk')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mapContainer}>
        {session?.currentLocation && (
          <MapView
            style={styles.map}
            provider={PROVIDER_GOOGLE}
            initialRegion={{
              latitude: session.currentLocation.latitude,
              longitude: session.currentLocation.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            region={{
              latitude: session.currentLocation.latitude,
              longitude: session.currentLocation.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
            showsUserLocation={true}
            showsMyLocationButton={true}
          >
            {session.route && session.route.length > 1 && (
              <Polyline
                coordinates={session.route.map(point => ({
                  latitude: point.latitude,
                  longitude: point.longitude,
                }))}
                strokeColor="#007AFF"
                strokeWidth={3}
              />
            )}

            {session.currentLocation && (
              <Marker
                coordinate={{
                  latitude: session.currentLocation.latitude,
                  longitude: session.currentLocation.longitude,
                }}
                title={t('activeWalk.youAreHere')}
                description={t('activeWalk.currentLocation')}
              />
            )}
          </MapView>
        )}
      </View>

      <View style={styles.controls}>
        <View style={styles.statusInfo}>
          <Text style={styles.statusText}>
            {session?.isActive ? t('activeWalk.trackingActive') : t('activeWalk.trackingPaused')}
          </Text>
          <Text style={styles.locationText}>
            {t('activeWalk.pointsRecorded', { count: session?.route?.length || 0 })}
          </Text>
        </View>

        <PanicButton
          sessionId={sessionId}
          currentLocation={currentLocation ? {
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
          } : undefined}
          size="medium"
          variant="emergency"
        />
      </View>

      {/* Heartbeat Check-in Modal */}
      <Modal
        visible={heartbeat.showCheckInModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {}} // Prevent dismissal by back button
      >
        <View style={styles.modalOverlay}>
          <View style={styles.checkInModal}>
            <Text style={styles.checkInTitle}>{t('heartbeat.areYouSafe')}</Text>
            <Text style={styles.checkInSubtitle}>{t('heartbeat.confirmSafety')}</Text>

            <View style={styles.checkInButtons}>
              <TouchableOpacity
                style={styles.checkInYesButton}
                onPress={heartbeat.confirmCheckIn}
              >
                <Text style={styles.checkInYesText}>{t('heartbeat.yesImSafe')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.checkInNoButton}
                onPress={heartbeat.dismissCheckIn}
              >
                <Text style={styles.checkInNoText}>{t('heartbeat.notResponding')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.checkInWarning}>
              {t('heartbeat.noResponseWarning')}
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 50,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  endButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  endButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  controls: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  statusInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  locationText: {
    fontSize: 14,
    color: '#666',
  },
  // Heartbeat modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkInModal: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 30,
    margin: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
    minWidth: 300,
  },
  checkInTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  checkInSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
    textAlign: 'center',
    lineHeight: 22,
  },
  checkInButtons: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 20,
  },
  checkInYesButton: {
    backgroundColor: '#34C759',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  checkInYesText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  checkInNoButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
  },
  checkInNoText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  checkInWarning: {
    fontSize: 12,
    color: '#FF3B30',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
