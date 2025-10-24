# WalkWithMe

A React Native (Expo) app for finding walking partners and tracking walks.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Environment Variables:**
   Create a `.env` file in the root directory with your Firebase configuration:

   ```env
   # Firebase Configuration - Replace with your actual Firebase project values
   FIREBASE_API_KEY=your_api_key_here
   FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   FIREBASE_PROJECT_ID=your_project_id
   FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
   FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   FIREBASE_APP_ID=your_app_id

   # Expo Configuration
   EXPO_PUBLIC_API_URL=https://api.example.com
   ```

   Get these values from your Firebase project settings.

3. **Run the app:**
   ```bash
   npm start
   ```

## Features

- Firebase authentication and Firestore database
- Location services for finding nearby users
- Walking partner matching
- Walk tracking and history

## Dependencies

- `expo` - Expo SDK for React Native development
- `firebase` - Firebase services (auth, firestore)
- `expo-location` - Location services
- `react-native-dotenv` - Environment variable management
- `react-navigation` - Navigation between screens

