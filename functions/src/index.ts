import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK
admin.initializeApp();

// FCM notification function triggered when alerts are created
export const sendAlertNotifications = functions.firestore
  .document('alerts/{alertId}')
  .onCreate(async (snap, context) => {
    const alertData = snap.data();
    const alertId = context.params.alertId;

    try {
      // Get the user who triggered the alert
      const userDoc = await admin.firestore()
        .doc(`users/${alertData.userId}`)
        .get();

      if (!userDoc.exists) {
        console.error('User document not found:', alertData.userId);
        return;
      }

      const userData = userDoc.data();
      const protectorUids = userData?.emergencyProtectorUids || [];

      if (protectorUids.length === 0) {
        console.log('No emergency protectors to notify');
        return;
      }

      // Get all protectors' device tokens
      const protectorTokens: string[] = [];

      for (const protectorUid of protectorUids) {
        const protectorDoc = await admin.firestore()
          .doc(`users/${protectorUid}`)
          .get();

        if (protectorDoc.exists) {
          const protectorData = protectorDoc.data();
          const tokens = protectorData?.deviceTokens || [];
          protectorTokens.push(...tokens);
        }
      }

      if (protectorTokens.length === 0) {
        console.log('No device tokens found for protectors');
        return;
      }

      // Create notification payload
      const notificationPayload = {
        title: `🚨 Emergency Alert from ${userData?.displayName || 'WalkWithMe User'}`,
        body: getAlertMessage(alertData.alertType, userData?.displayName),
        data: {
          alertId: alertId,
          sessionId: alertData.sessionId,
          userId: alertData.userId,
          alertType: alertData.alertType,
          click_action: 'LIVE_SESSION', // For React Native navigation
        },
        sound: 'emergency_alert.mp3', // Custom sound for emergency alerts
      };

      // Send push notification to all protectors
      const message = {
        tokens: protectorTokens,
        notification: notificationPayload,
        android: {
          priority: 'high',
          notification: {
            ...notificationPayload,
            channelId: 'emergency_alerts',
            sound: 'emergency_alert',
          },
        },
        apns: {
          payload: {
            aps: {
              alert: notificationPayload,
              sound: 'emergency_alert.caf',
              badge: 1,
              category: 'EMERGENCY_ALERT',
            },
          },
        },
      };

      const response = await admin.messaging().sendMulticast(message);

      console.log(`Sent notifications to ${response.successCount} devices`);
      console.log(`Failed to send to ${response.failureCount} devices`);

      if (response.failureCount > 0) {
        console.log('Failed tokens:', response.responses
          .map((resp, idx) => !resp.success ? protectorTokens[idx] : null)
          .filter(Boolean));
      }

      return { success: true, sentTo: response.successCount };

    } catch (error) {
      console.error('Error sending alert notifications:', error);
      throw error;
    }
  });

// Helper function to create appropriate alert messages
function getAlertMessage(alertType: string, userName?: string): string {
  const name = userName || 'a WalkWithMe user';

  switch (alertType) {
    case 'emergency':
      return `${name} has triggered an emergency alert! Check their location immediately.`;
    case 'missed_checkin':
      return `${name} missed their safety check-in. They may need assistance.`;
    case 'location_anomaly':
      return `${name} has triggered a location anomaly alert. Please check on them.`;
    case 'manual':
      return `${name} has sent a manual alert. Please respond.`;
    default:
      return `${name} needs your help. Please check the WalkWithMe app.`;
  }
}

// Function to handle missed check-ins (alternative approach)
export const handleMissedCheckIns = functions.pubsub
  .schedule('every 5 minutes')
  .onRun(async (context) => {
    try {
      // Get all active sessions that haven't checked in recently
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

      const activeSessions = await admin.firestore()
        .collection('walkSessions')
        .where('status', '==', 'active')
        .where('isActive', '==', true)
        .get();

      for (const sessionDoc of activeSessions.docs) {
        const sessionData = sessionDoc.data();
        const lastCheckIn = sessionData.lastCheckIn?.toDate();

        // If no check-in in the last 5 minutes and session has been active for more than 5 minutes
        if (!lastCheckIn || lastCheckIn < fiveMinutesAgo) {
          const sessionStart = sessionData.startTime?.toDate();
          if (sessionStart && (Date.now() - sessionStart.getTime()) > 5 * 60 * 1000) {
            // Trigger missed check-in alert
            await admin.firestore()
              .collection('alerts')
              .add({
                sessionId: sessionDoc.id,
                userId: sessionData.userId,
                alertType: 'missed_checkin',
                status: 'active',
                location: sessionData.currentLocation,
                timestamp: admin.firestore.FieldValue.serverTimestamp(),
                message: 'Automatic missed check-in detection',
                responseActions: [],
              });

            console.log(`Created missed check-in alert for session ${sessionDoc.id}`);
          }
        }
      }

      return { processed: activeSessions.size };
    } catch (error) {
      console.error('Error in missed check-in handler:', error);
      throw error;
    }
  });

// Export for testing
export { getAlertMessage };
