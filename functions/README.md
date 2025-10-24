# WalkWithMe Cloud Functions

Firebase Cloud Functions for push notifications and automated safety features.

## Features

### 🚨 Alert Notifications (`sendAlertNotifications`)
- **Trigger**: When a new alert is created in `/alerts/{alertId}`
- **Action**: Sends push notifications to all emergency protectors
- **Features**:
  - Custom notification sounds for emergency alerts
  - Rich notification payload with session data
  - Platform-specific handling (iOS/Android)

### ⏰ Missed Check-in Handler (`handleMissedCheckIns`)
- **Trigger**: Runs every 5 minutes via Cloud Scheduler
- **Action**: Checks for missed safety check-ins and creates alerts
- **Features**:
  - Automatic escalation for unresponsive users
  - Works even if user's phone is compromised
  - Server-side safety monitoring

## Setup

### 1. Install Dependencies
```bash
cd functions
npm install
```

### 2. Development
```bash
# Start Firebase emulators
npm run serve

# Test functions locally
npm run shell
```

### 3. Deploy to Production
```bash
# Deploy functions only
npm run deploy

# Or deploy everything
firebase deploy
```

## Configuration

### Firebase Project Setup
1. Create a Firebase project at https://console.firebase.google.com
2. Enable Cloud Functions and Firestore
3. Generate a service account key for local development

### Environment Variables
Create `functions/.env` file:
```env
GOOGLE_APPLICATION_CREDENTIALS=path/to/serviceAccountKey.json
```

### FCM Setup
1. Go to Firebase Console → Project Settings → Cloud Messaging
2. Upload APNs certificates for iOS
3. Configure Android notification channels

## Functions API

### Alert Notification Flow
```typescript
// When alert is created in Firestore:
{
  sessionId: "session_123",
  userId: "user_456",
  alertType: "emergency" | "missed_checkin" | "manual",
  location: { latitude: 40.7128, longitude: -74.0060 },
  message: "Emergency panic button activated"
}

// Function automatically:
// 1. Finds user's emergency protectors
// 2. Gets their device tokens from /users/{uid}/deviceTokens
// 3. Sends FCM notifications to all devices
// 4. Includes navigation data for deep linking
```

### Missed Check-in Flow
```typescript
// Function runs every 5 minutes and:
// 1. Finds active sessions without recent check-ins
// 2. Creates alert if check-in is overdue
// 3. Triggers emergency notification flow
```

## Testing

### Local Testing
```bash
# Start emulators
firebase emulators:start

# Test function in shell
npm run shell
# Then: sendAlertNotifications({ alertId: "test_123" })
```

### Unit Tests
```bash
# Install testing dependencies
npm install --save-dev firebase-functions-test

# Run tests
npm test
```

## Deployment

### Automatic Deployment
```bash
# Deploy functions with build
firebase deploy --only functions

# Or with npm script
npm run deploy
```

### Rollback
```bash
# View deployment history
firebase functions:list

# Rollback to previous version
firebase functions:delete sendAlertNotifications
npm run deploy
```

## Monitoring

### Logs
```bash
# View function logs
npm run logs

# Or in Firebase console
firebase functions:log
```

### Performance
- Functions are configured for Node 18 runtime
- Memory allocation: 256MB (default)
- Timeout: 60 seconds (default for HTTP functions)

## Security Notes

- All functions run with Firebase Admin SDK privileges
- Device tokens are stored securely in Firestore
- Rate limiting handled by Firebase Functions quotas
- Failed notification tokens are automatically cleaned up

## Troubleshooting

### Common Issues
1. **Functions not deploying**: Check `firebase.json` configuration
2. **Notifications not received**: Verify FCM tokens and APNs certificates
3. **Permission errors**: Ensure service account has proper Firestore access
4. **Cold start delays**: Consider using `runWith({ memory: '512MB' })` for faster execution

### Debug Mode
Enable debug logging by setting environment variable:
```bash
firebase functions:config:set app.debug=true
```
