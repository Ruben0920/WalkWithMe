# WalkWithMe Data Model

This document describes the Firestore data structure for the WalkWithMe application.

## Collections Overview

### /users/{userId}
User profiles and settings collection.

| Field | Type | Required | Indexed | Retention Policy |
|-------|------|----------|---------|------------------|
| `uid` | string | Yes | Yes | Retain permanently |
| `email` | string | Yes | Yes | Retain permanently |
| `displayName` | string | Yes | No | Retain permanently |
| `phoneNumber` | string | No | Yes | Retain permanently |
| `protectorUids` | array | Yes | Yes | Retain permanently |
| `emergencyProtectorUids` | array | Yes | Yes | Retain permanently |
| `language` | string | Yes | No | Retain permanently |
| `protectors` | array | Yes | No | Retain permanently |
| `locationPreferences` | object | Yes | No | Retain permanently |
| `privacySettings` | object | Yes | No | Retain permanently |
| `createdAt` | Timestamp | Yes | Yes | Retain permanently |
| `lastActiveAt` | Timestamp | Yes | Yes | Retain permanently |

### /walkSessions/{sessionId}
Walking session data and tracking information.

| Field | Type | Required | Indexed | Retention Policy |
|-------|------|----------|---------|------------------|
| `sessionId` | string | Yes | Yes | Delete 30 days after session completion |
| `userId` | string | Yes | Yes | Delete 30 days after session completion |
| `status` | string | Yes | Yes | Delete 30 days after session completion |
| `startTime` | Timestamp | Yes | Yes | Delete 30 days after session completion |
| `endTime` | Timestamp | No | Yes | Delete 30 days after session completion |
| `startLocation` | object | Yes | No | Delete 30 days after session completion |
| `currentLocation` | object | Yes | No | Delete 30 days after session completion |
| `route` | array | Yes | No | Delete 30 days after session completion |
| `checkInInterval` | number | Yes | No | Delete 30 days after session completion |
| `lastCheckIn` | Timestamp | No | Yes | Delete 30 days after session completion |
| `walkingPartnerId` | string | No | Yes | Delete 30 days after session completion |
| `emergencyTriggered` | boolean | Yes | Yes | Delete 30 days after session completion |

### /alerts/{alertId}
Safety alerts and emergency notifications.

| Field | Type | Required | Indexed | Retention Policy |
|-------|------|----------|---------|------------------|
| `alertId` | string | Yes | Yes | Delete 90 days after resolution |
| `sessionId` | string | Yes | Yes | Delete 90 days after resolution |
| `userId` | string | Yes | Yes | Delete 90 days after resolution |
| `alertType` | string | Yes | Yes | Delete 90 days after resolution |
| `status` | string | Yes | Yes | Delete 90 days after resolution |
| `location` | object | Yes | No | Delete 90 days after resolution |
| `timestamp` | Timestamp | Yes | Yes | Delete 90 days after resolution |
| `message` | string | No | No | Delete 90 days after resolution |
| `resolvedBy` | string | No | Yes | Delete 90 days after resolution |
| `resolvedAt` | Timestamp | No | Yes | Delete 90 days after resolution |
| `responseActions` | array | Yes | No | Delete 90 days after resolution |

## Location Object Structure

All location fields in WalkSession and Alert follow this consistent structure:

```typescript
{
  latitude: number;     // Required: GPS latitude coordinate
  longitude: number;    // Required: GPS longitude coordinate
  timestamp?: Timestamp; // Optional: When this location was recorded (for currentLocation)
  address?: string;     // Optional: Human-readable address
}
```

Route array structure:
```typescript
Array<{
  latitude: number;     // Required: GPS latitude coordinate
  longitude: number;    // Required: GPS longitude coordinate
  timestamp: Timestamp; // Required: When this point was recorded
}>
```

## Field Descriptions

### User Fields

- **`uid`**: Firebase Authentication user ID (unique identifier)
- **`email`**: User's email address for authentication and notifications
- **`displayName`**: User's chosen display name for the application
- **`phoneNumber`**: Phone number for SMS notifications and emergency contact
- **`protectorUids`**: Array of user UIDs who can view location during active walks (for security rules)
- **`emergencyProtectorUids`**: Array of user UIDs who can receive emergency alerts (for security rules)
- **`language`**: User's preferred language for the application interface (e.g., 'en', 'es', 'fr')
- **`protectors`**: Detailed contact information for UI display (name, phone, email, relationship)
- **`locationPreferences`**: Settings for location sharing and update intervals
- **`privacySettings`**: Privacy controls and notification preferences
- **`createdAt`**: Account creation timestamp
- **`lastActiveAt`**: Last activity timestamp for status tracking

### WalkSession Fields

- **`sessionId`**: Unique identifier for the walking session
- **`userId`**: Reference to the user who initiated the session
- **`status`**: Current state of the session (active/paused/completed/cancelled)
- **`startTime`**: When the walking session began
- **`endTime`**: When the session was completed (null if still active)
- **`startLocation`**: Geographic starting point with latitude, longitude, and optional address
- **`currentLocation`**: Real-time location with latitude, longitude, and timestamp during the walk
- **`route`**: Array of location points with latitude, longitude, and timestamp for breadcrumb trail
- **`checkInInterval`**: Time interval for automated check-in reminders (minutes)
- **`lastCheckIn`**: Timestamp of the most recent check-in
- **`walkingPartnerId`**: Optional reference to a walking companion
- **`emergencyTriggered`**: Flag indicating if emergency assistance was requested

### Alert Fields

- **`alertId`**: Unique identifier for the alert
- **`sessionId`**: Reference to the related walking session
- **`userId`**: Reference to the user who triggered the alert
- **`alertType`**: Category of alert (emergency/missed_checkin/location_anomaly/manual)
- **`status`**: Current alert state (active/acknowledged/resolved/dismissed)
- **`location`**: Geographic location with latitude, longitude, optional address and timestamp where the alert was triggered
- **`timestamp`**: When the alert was created
- **`message`**: Optional user-provided context for the alert
- **`resolvedBy`**: User ID of the person who resolved the alert
- **`resolvedAt`**: Timestamp when the alert was resolved
- **`responseActions`**: Log of actions taken in response to the alert

## Relationships and Data Flow

### User to Protector Relationship (Denormalized for Security)

For security and performance, protector relationships are denormalized into simple arrays of user UIDs:

**Security Arrays (used by Firestore rules):**
- `protectorUids`: User UIDs who can view location during active walks
- `emergencyProtectorUids`: User UIDs who can receive emergency alerts and respond

**Display Object (for UI only):**
- `protectors`: Detailed contact information for display purposes

```typescript
interface ProtectorRef {
  name: string;           // Display name of the protector
  phone: string;          // Contact phone number
  email: string;          // Contact email address
  relationship: string;   // Relationship type (family, friend, etc.)
  isEmergencyContact: boolean; // Emergency contact designation
  permissions: {
    canViewLocation: boolean;     // Can view user's location
    canReceiveAlerts: boolean;    // Can receive alert notifications
    canAccessWalkHistory: boolean; // Can view past walk sessions
  }
}
```

When adding a protector, the system:
1. Adds their UID to `protectorUids` or `emergencyProtectorUids` (for security)
2. Adds their detailed info to `protectors` array (for UI display)
```

### Session to User Relationships

- **Primary User**: Each `WalkSession` has a `userId` field linking to the initiating user
- **Walking Partner**: Optional `walkingPartnerId` field links to another user participating in the walk
- **Protectors**: Can access active sessions through the security rules based on the user's protector configuration

### Alert to Session/User Relationships

- **Session Context**: Each `Alert` has a `sessionId` field linking to the related walk session
- **User Context**: The `userId` field links to the user who triggered the alert
- **Protector Access**: Protectors can access alerts based on their permissions in the user's profile

### Data Access Patterns

1. **User Profile Access**: Users have full read/write access to their own profiles
2. **Session Access**: Users can access their own sessions; walking partners can access shared sessions; protectors can access active sessions
3. **Alert Access**: Users can access their own alerts; protectors can access alerts based on their emergency contact status and permissions

### Security Considerations

- All collections require Firebase Authentication
- Users can only modify their own data
- **Denormalized permissions**: `protectorUids` and `emergencyProtectorUids` arrays enable fast, secure lookups
- **Session-based access**: Protectors can only view location during active sessions
- **Emergency priority**: Emergency contacts have immediate access to alerts and can update status
- **Field protection**: Immutable fields (userId, startTime, createdAt) are locked to prevent tampering
- **No complex operations**: Security rules use only simple array membership checks (what Firestore supports)

## Security Implementation Status

### ✅ Resolved: Denormalized Security Model
The protector permission system has been properly implemented using denormalized arrays:

**Security-first approach (implemented):**
- `protectorUids[]`: Simple array of UIDs for location viewing permissions
- `emergencyProtectorUids[]`: Simple array of UIDs for emergency alert access
- **Firestore rules compatible**: Uses only array membership checks (no complex filtering)
- **Performance optimized**: O(1) permission lookups instead of array scanning

**UI display (implemented):**
- `protectors[]`: Detailed contact information for display purposes
- Maintains rich contact data (name, phone, email, relationship, permissions)
- Security and UI concerns are properly separated

### Future Enhancements

**Push notification system (when ready):**
- Add device token management for logged-in protectors
- Enable real-time push notifications instead of email/SMS fallbacks
- Automatic token refresh and management

**Advanced features:**
- Temporary sharing permissions with expiration
- Location-based emergency contact suggestions
- Integration with device contacts for easier protector management

## Indexing Strategy

### Indexed Fields (for efficient querying)
- User lookups by email, phone, UID
- **Protector permission checks**: `protectorUids`, `emergencyProtectorUids` (for security rules)
- Session queries by user, status, time ranges
- Alert queries by user, session, type, status
- Geographic queries for location-based features

### Non-Indexed Fields (for storage optimization)
- Arrays and nested objects that don't require complex queries
- Large text fields like messages and routes
- Configuration objects that are read entirely

## Retention Policies

- **User Data**: Retained permanently for account continuity
- **Session Data**: 30-day retention after completion for analytics and history
- **Alert Data**: 90-day retention after resolution for incident review and safety analysis

This data model supports the core functionality of location sharing, emergency alerts, and trusted contact networks while maintaining security and performance.
