import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import {
  doc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { PanicButton } from '../components';
import { firestoreDB } from '../firebaseConfig';
import { WalkSession, Alert as AlertType } from '../types';

interface LiveSessionScreenProps {
  navigation: any;
  route: any;
}

export default function LiveSessionScreen({ navigation, route }: LiveSessionScreenProps) {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const { sessionId, alertId } = route.params || {};
  const [session, setSession] = useState<WalkSession | null>(null);
  const [alert, setAlert] = useState<AlertType | null>(null);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState(false);

  useEffect(() => {
    if (sessionId) {
      loadSessionData();
    } else if (alertId) {
      loadAlertData();
    }
  }, [sessionId, alertId]);

  const loadSessionData = () => {
    if (!sessionId) return;

    const unsubscribe = onSnapshot(
      doc(firestoreDB, 'walkSessions', sessionId),
      (doc) => {
        if (doc.exists()) {
          setSession({ ...doc.data(), sessionId } as WalkSession);
        } else {
          Alert.alert(t('errors.error'), t('liveSession.sessionNotFound'));
          navigation.goBack();
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error loading session:', error);
        Alert.alert(t('errors.error'), t('liveSession.failedToLoadSession'));
        setLoading(false);
      }
    );

    return unsubscribe;
  };

  const loadAlertData = () => {
    if (!alertId) {
      setLoading(false);
      return undefined;
    }

    const unsubscribe = onSnapshot(
      doc(firestoreDB, 'alerts', alertId),
      (docSnapshot) => {
        if (docSnapshot.exists()) {
          const alertData = { ...docSnapshot.data(), alertId } as AlertType;
          setAlert(alertData);

          // Also load the associated session
          if (alertData.sessionId) {
            const sessionUnsubscribe = onSnapshot(
              doc(firestoreDB, 'walkSessions', alertData.sessionId),
              (sessionDoc) => {
                if (sessionDoc.exists()) {
                  setSession({ ...sessionDoc.data(), sessionId: alertData.sessionId } as WalkSession);
                }
                setLoading(false);
              },
              (error) => {
                console.error('Error loading session for alert:', error);
                setLoading(false);
              }
            );

            return sessionUnsubscribe;
          }
        } else {
          Alert.alert(t('errors.error'), t('liveSession.alertNotFound'));
          navigation.goBack();
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error loading alert:', error);
        Alert.alert(t('errors.error'), t('liveSession.failedToLoadAlert'));
        setLoading(false);
      }
    );

    return unsubscribe;
  };

  const handleRespondToAlert = async () => {
    if (!alertId || !currentUser?.uid) return;

    setResponding(true);
    try {
      await updateDoc(doc(firestoreDB, 'alerts', alertId), {
        status: 'acknowledged',
        responseActions: [
          ...(alert?.responseActions || []),
          `${currentUser.displayName || 'Protector'} is responding - ${new Date().toLocaleString()}`,
        ],
      });

      Alert.alert(t('liveSession.responseSent'), t('liveSession.walkerNotified'));
    } catch (error) {
      console.error('Error responding to alert:', error);
      Alert.alert(t('errors.error'), t('liveSession.failedToRespond'));
    } finally {
      setResponding(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>{t('liveSession.loadingLiveSession')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isProtector = session && currentUser?.uid && session.userId !== currentUser.uid;
  const isActiveSession = session?.status === 'active' && session?.isActive;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <Text style={styles.title}>
            {alert ? t('liveSession.emergencyAlert') : t('liveSession.liveSession')}
          </Text>
          <Text style={styles.subtitle}>
            {alert ? t('liveSession.alertFromUser', { userId: alert.userId.slice(-8) }) : t('liveSession.sessionId', { id: sessionId?.slice(-8) })}
          </Text>
          <Text style={styles.status}>
            {t('liveSession.status')}: {session?.status || t('liveSession.unknown')} • {isActiveSession ? t('liveSession.live') : t('liveSession.ended')}
          </Text>
        </View>

        {alert && isProtector && alert.status === 'active' && (
          <TouchableOpacity
            style={[styles.respondButton, responding && styles.respondButtonDisabled]}
            onPress={handleRespondToAlert}
            disabled={responding}
          >
            <Text style={styles.respondButtonText}>
              {responding ? t('liveSession.sending') : t('liveSession.imResponding')}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.mapContainer}>
        {session?.currentLocation ? (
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
            showsUserLocation={false}
            showsMyLocationButton={false}
          >
            {/* Route polyline */}
            {session.route && session.route.length > 1 && (
              <Polyline
                coordinates={session.route.map(point => ({
                  latitude: point.latitude,
                  longitude: point.longitude,
                }))}
                strokeColor="#007AFF"
                strokeWidth={4}
              />
            )}

            {/* Current location marker */}
            {session.currentLocation && (
              <Marker
                coordinate={{
                  latitude: session.currentLocation.latitude,
                  longitude: session.currentLocation.longitude,
                }}
                title={isProtector ? t('liveSession.walkerLocation') : t('liveSession.youAreHere')}
                description={
                  isProtector
                    ? t('liveSession.lastUpdated', { time: session.currentLocation.timestamp?.toDate?.()?.toLocaleTimeString() || t('liveSession.recently') })
                    : t('liveSession.currentLocation')
                }
                pinColor={session.emergencyTriggered ? 'red' : 'blue'}
              />
            )}

            {/* Start location marker */}
            {session.startLocation && (
              <Marker
                coordinate={{
                  latitude: session.startLocation.latitude,
                  longitude: session.startLocation.longitude,
                }}
                title={t('liveSession.walkStartedHere')}
                description={session.startLocation.address || t('liveSession.startingPoint')}
                pinColor="green"
              />
            )}
          </MapView>
        ) : (
          <View style={styles.noLocationContainer}>
            <Text style={styles.noLocationText}>{t('liveSession.locationUnknown')}</Text>
            <Text style={styles.noLocationSubtext}>
              {isActiveSession ? t('liveSession.waitingForUpdates') : t('liveSession.sessionEnded')}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.infoSection}>
        {alert && (
          <View style={styles.alertInfo}>
            <Text style={styles.alertType}>{alert.alertType.replace('_', ' ').toUpperCase()}</Text>
            <Text style={styles.alertMessage}>{alert.message || t('alerts.noMessageProvided')}</Text>
            <Text style={styles.alertTime}>
              {alert.timestamp?.toDate?.()?.toLocaleString() || t('alerts.unknownTime')}
            </Text>
          </View>
        )}

        <View style={styles.sessionInfo}>
          <Text style={styles.infoTitle}>{t('liveSession.sessionDetails')}</Text>
          <Text style={styles.infoText}>{t('liveSession.started')}: {session?.startTime?.toDate?.()?.toLocaleString() || t('liveSession.unknown')}</Text>
          <Text style={styles.infoText}>{t('liveSession.duration')}: {t('liveSession.locationPoints', { count: session?.route?.length || 0 })}</Text>
          {session?.emergencyTriggered && (
            <Text style={styles.emergencyText}>🚨 {t('liveSession.emergencyMode')}</Text>
          )}

          {/* Panic Button for active sessions */}
          {isActiveSession && !isProtector && (
            <View style={styles.panicSection}>
              <PanicButton
                sessionId={sessionId}
                size="small"
                variant="emergency"
                showConfirmation={true}
              />
            </View>
          )}
        </View>
      </View>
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
    alignItems: 'flex-start',
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 50,
  },
  headerInfo: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    marginBottom: 5,
  },
  status: {
    fontSize: 12,
    color: '#fff',
    opacity: 0.8,
  },
  respondButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  respondButtonDisabled: {
    backgroundColor: '#ccc',
  },
  respondButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  noLocationContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  noLocationText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  noLocationSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  infoSection: {
    backgroundColor: '#fff',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  alertInfo: {
    marginBottom: 15,
    padding: 10,
    backgroundColor: '#fff5f5',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#FF3B30',
  },
  alertType: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FF3B30',
    marginBottom: 5,
  },
  alertMessage: {
    fontSize: 14,
    color: '#333',
    marginBottom: 5,
  },
  alertTime: {
    fontSize: 12,
    color: '#666',
  },
  sessionInfo: {
    padding: 10,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
  },
  panicSection: {
    marginTop: 15,
    alignItems: 'center',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 3,
  },
  emergencyText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FF3B30',
    marginTop: 8,
  },
});
