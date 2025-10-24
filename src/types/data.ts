import { Timestamp } from 'firebase/firestore';

// Reference to a trusted contact or protector
export interface ProtectorRef {
  // display name of the protector
  // read: self, related users. write: self.
  name: string;

  // phone number for emergency contact
  // read: self, emergency contacts. write: self.
  phone: string;

  // email address for notifications
  // read: self, emergency contacts. write: self.
  email: string;

  // relationship to the user (e.g., 'family', 'friend', 'colleague')
  // read: self, related users. write: self.
  relationship: string;

  // whether this person is designated as emergency contact
  // read: self. write: self.
  isEmergencyContact: boolean;

  // specific permissions this protector has
  // read: self. write: self.
  permissions: {
    canViewLocation: boolean;
    canReceiveAlerts: boolean;
    canAccessWalkHistory: boolean;
  };
}

// User profile and settings
export interface User {
  // firebase authentication user id
  // read: self, system. write: system.
  uid: string;

  // user email address
  // read: self. write: self.
  email: string;

  // display name chosen by user
  // read: self, trusted contacts. write: self.
  displayName: string;

  // phone number for contact and verification
  // read: self, emergency contacts. write: self.
  phoneNumber: string;

  // list of user UIDs who can view location during active walks
  // read: self. write: self.
  protectorUids: string[];

  // list of user UIDs who can receive emergency alerts and respond
  // read: self. write: self.
  emergencyProtectorUids: string[];

  // user's preferred language for the app
  // read: self. write: self.
  language: string;

  // FCM device tokens for push notifications
  // read: self. write: self.
  deviceTokens: string[];

  // detailed protector information (for UI display only, not security)
  // read: self. write: self.
  protectors: ProtectorRef[];

  // location sharing and privacy preferences
  // read: self. write: self.
  locationPreferences: {
    shareLocationWithProtectors: boolean;
    shareLocationWithPublic: boolean;
    locationUpdateInterval: number; // minutes
  };

  // privacy and notification settings
  // read: self. write: self.
  privacySettings: {
    allowWalkInvites: boolean;
    publicProfile: boolean;
    emergencyAlertsEnabled: boolean;
  };

  // account creation timestamp
  // read: self, system. write: system.
  createdAt: Timestamp;

  // last activity timestamp
  // read: self, system. write: system.
  lastActiveAt: Timestamp;
}

// Walking session data and status
export interface WalkSession {
  // unique session identifier
  // read: participants, protectors. write: system.
  sessionId: string;

  // user who initiated the session
  // read: participants, protectors. write: system.
  userId: string;

  // current session status
  // read: participants, protectors. write: participants, system.
  status: 'active' | 'paused' | 'completed' | 'cancelled';

  // whether the session is currently active (for background tracking)
  // read: participants, protectors. write: participants, system.
  isActive: boolean;

  // when the walk session started
  // read: participants, protectors. write: system.
  startTime: Timestamp;

  // when the walk session ended (if completed)
  // read: participants, protectors. write: participants, system.
  endTime?: Timestamp;

  // starting location of the walk
  // read: participants, protectors. write: system.
  startLocation: {
    latitude: number;
    longitude: number;
    address?: string;
  };

  // current or last known location during walk
  // read: participants, protectors. write: system, location updates.
  currentLocation: {
    latitude: number;
    longitude: number;
    timestamp: Timestamp;
  };

  // planned or actual route taken (breadcrumb trail with timestamps)
  // read: participants, protectors. write: system.
  route: Array<{
    latitude: number;
    longitude: number;
    timestamp: Timestamp;
  }>;

  // how often to send check-in reminders (minutes)
  // read: participants, protectors. write: participants.
  checkInInterval: number;

  // timestamp of last check-in
  // read: participants, protectors. write: system.
  lastCheckIn?: Timestamp;

  // optional walking partner user id
  // read: participants, protectors. write: participants.
  walkingPartnerId?: string;

  // list of protector user IDs to notify about this walk
  // read: participants, protectors. write: participants.
  protectors: string[];

  // whether emergency has been triggered
  // read: participants, protectors. write: participants, system.
  emergencyTriggered: boolean;
}

// Safety alert or emergency notification
export interface Alert {
  // unique alert identifier
  // read: related users. write: system.
  alertId: string;

  // related walk session
  // read: related users. write: system.
  sessionId: string;

  // user who triggered the alert
  // read: related users. write: system.
  userId: string;

  // type of alert (emergency, missed check-in, etc.)
  // read: related users. write: system.
  alertType: 'emergency' | 'missed_checkin' | 'location_anomaly' | 'manual';

  // current alert status
  // read: related users. write: related users, system.
  status: 'active' | 'acknowledged' | 'resolved' | 'dismissed';

  // location where alert was triggered
  // read: related users. write: system.
  location: {
    latitude: number;
    longitude: number;
    address?: string;
    timestamp?: Timestamp;
  };

  // when the alert was created
  // read: related users. write: system.
  timestamp: Timestamp;

  // optional message from the user
  // read: related users. write: user.
  message?: string;

  // who resolved the alert
  // read: related users. write: responders.
  resolvedBy?: string;

  // when the alert was resolved
  // read: related users. write: responders.
  resolvedAt?: Timestamp;

  // actions taken in response to alert
  // read: related users. write: responders.
  responseActions: string[];
}
