import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  doc,
} from 'firebase/firestore';
import { firestoreDB } from '../firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Alert as AlertType } from '../types';

interface AlertsScreenProps {
  navigation: any;
}

export default function AlertsScreen({ navigation }: AlertsScreenProps) {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [alerts, setAlerts] = useState<AlertType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.uid) return;

    const q = query(
      collection(firestoreDB, 'alerts'),
      where('userId', '==', currentUser.uid),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const alertsData: AlertType[] = [];
      querySnapshot.forEach((doc) => {
        alertsData.push({ ...doc.data(), alertId: doc.id } as AlertType);
      });
      setAlerts(alertsData);
      setLoading(false);
    });

    return unsubscribe;
  }, [currentUser?.uid]);

  const handleResolveAlert = async (alert: AlertType) => {
    if (!currentUser?.uid) return;

    try {
      await updateDoc(doc(firestoreDB, 'alerts', alert.alertId), {
        status: 'resolved',
        resolvedBy: currentUser.uid,
        resolvedAt: new Date(),
        responseActions: [
          ...(alert.responseActions || []),
          `Resolved by ${currentUser.displayName || currentUser.email}`,
        ],
      });
    } catch (error) {
      console.error('Error resolving alert:', error);
      Alert.alert(t('errors.error'), t('alerts.failedToResolve'));
    }
  };

  const handleAcknowledgeAlert = async (alert: AlertType) => {
    if (!currentUser?.uid) return;

    try {
      await updateDoc(doc(firestoreDB, 'alerts', alert.alertId), {
        status: 'acknowledged',
        responseActions: [
          ...(alert.responseActions || []),
          `Acknowledged by ${currentUser.displayName || currentUser.email}`,
        ],
      });
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      Alert.alert(t('errors.error'), t('alerts.failedToAcknowledge'));
    }
  };

  const getAlertTypeColor = (alertType: string) => {
    switch (alertType) {
      case 'emergency': return '#FF3B30';
      case 'missed_checkin': return '#FF9500';
      case 'location_anomaly': return '#FFCC00';
      case 'manual': return '#007AFF';
      default: return '#666';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#FF3B30';
      case 'acknowledged': return '#FF9500';
      case 'resolved': return '#34C759';
      case 'dismissed': return '#666';
      default: return '#666';
    }
  };

  const formatTimestamp = (timestamp: any) => {
    if (!timestamp) return t('alerts.unknownTime');
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString();
  };

  const renderAlert = ({ item }: { item: AlertType }) => (
    <View style={styles.alertCard}>
      <View style={styles.alertHeader}>
        <View style={styles.alertTypeContainer}>
          <Text
            style={[
              styles.alertType,
              { backgroundColor: getAlertTypeColor(item.alertType) }
            ]}
          >
            {item.alertType.replace('_', ' ').toUpperCase()}
          </Text>
          <Text
            style={[
              styles.alertStatus,
              { color: getStatusColor(item.status) }
            ]}
          >
            {item.status.toUpperCase()}
          </Text>
        </View>
        <Text style={styles.alertTime}>{formatTimestamp(item.timestamp)}</Text>
      </View>

      {item.message ? (
        <Text style={styles.alertMessage}>{item.message}</Text>
      ) : (
        <Text style={styles.alertMessage}>{t('alerts.noMessageProvided')}</Text>
      )}

      <Text style={styles.alertLocation}>
        Location: {item.location.latitude.toFixed(6)}, {item.location.longitude.toFixed(6)}
      </Text>

      {item.responseActions && item.responseActions.length > 0 && (
        <View style={styles.responseActions}>
          <Text style={styles.responseTitle}>{t('alerts.responseActions')}:</Text>
          {item.responseActions.map((action, index) => (
            <Text key={index} style={styles.responseAction}>• {action}</Text>
          ))}
        </View>
      )}

      {item.status === 'active' && (
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.viewLocationButton}
            onPress={() => navigation.navigate('LiveSession', { alertId: item.alertId })}
          >
            <Text style={styles.viewLocationButtonText}>📍 {t('alerts.viewLocation')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.acknowledgeButton}
            onPress={() => handleAcknowledgeAlert(item)}
          >
            <Text style={styles.acknowledgeButtonText}>{t('alerts.acknowledge')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.resolveButton}
            onPress={() => handleResolveAlert(item)}
          >
            <Text style={styles.resolveButtonText}>{t('alerts.resolve')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('alerts.title')}</Text>
        <Text style={styles.subtitle}>{t('alerts.manageSafetyAlerts')}</Text>
      </View>

      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>{t('alerts.loadingAlerts')}</Text>
          </View>
        ) : alerts.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>{t('alerts.noAlerts')}</Text>
            <Text style={styles.emptyStateSubtext}>
              {t('alerts.alertsWillAppearHere')}
            </Text>
          </View>
        ) : (
          <FlatList
            data={alerts}
            renderItem={renderAlert}
            keyExtractor={(item) => item.alertId}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContainer}
          />
        )}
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
    padding: 20,
    paddingTop: 50,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.9,
    marginTop: 5,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
  listContainer: {
    paddingBottom: 20,
  },
  alertCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  alertTypeContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  alertType: {
    color: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '600',
  },
  alertStatus: {
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 4,
  },
  alertTime: {
    fontSize: 12,
    color: '#666',
  },
  alertMessage: {
    fontSize: 16,
    color: '#333',
    marginBottom: 10,
    fontStyle: 'italic',
  },
  alertLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  responseActions: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f8f8f8',
    borderRadius: 6,
  },
  responseTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  responseAction: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 15,
    flexWrap: 'wrap',
  },
  acknowledgeButton: {
    flex: 1,
    backgroundColor: '#FF9500',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  acknowledgeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  resolveButton: {
    flex: 1,
    backgroundColor: '#34C759',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  resolveButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  viewLocationButton: {
    backgroundColor: '#007AFF',
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginBottom: 5,
  },
  viewLocationButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
});
