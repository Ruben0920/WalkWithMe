import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import AuthStack from './AuthStack';
import MainTabNavigator, { MainTabParamList } from './MainTabNavigator';
import LiveSessionScreen from '../screens/LiveSessionScreen';

export type RootStackParamList = {
  MainTabs: undefined;
  LiveSession: { sessionId?: string; alertId?: string };
} & MainTabParamList;

const Stack = createStackNavigator<RootStackParamList>();

export default function Navigation() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {currentUser ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="MainTabs" component={MainTabNavigator} />
          <Stack.Screen
            name="LiveSession"
            component={LiveSessionScreen}
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: '#007AFF' },
              headerTintColor: '#fff',
              title: 'Live Session',
            }}
          />
        </Stack.Navigator>
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}
