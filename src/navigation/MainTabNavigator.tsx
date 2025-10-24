import React from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import { HomeScreen, WalkStartScreen, ProtectorsScreen, AlertsScreen } from '../screens';
import LanguageSwitcher from '../components/LanguageSwitcher';

export type MainTabParamList = {
  Home: undefined;
  WalkStart: undefined;
  Protectors: undefined;
  Alerts: undefined;
  ActiveWalk: { sessionId: string };
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainTabNavigator() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: '#007AFF',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        headerRight: () => <LanguageSwitcher />,
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopColor: '#e0e0e0',
          borderTopWidth: 1,
          paddingBottom: 5,
          paddingTop: 5,
          height: 60,
        },
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: '#666',
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t('home.title', 'Home'),
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>🏠</Text>
          ),
        }}
      />
      <Tab.Screen
        name="WalkStart"
        component={WalkStartScreen}
        options={{
          tabBarLabel: t('walkStart.title', 'Walk'),
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>🚶</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Protectors"
        component={ProtectorsScreen}
        options={{
          tabBarLabel: t('protectors.title', 'Protectors'),
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>👥</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{
          tabBarLabel: t('alerts.title', 'Alerts'),
          tabBarIcon: ({ color, size }) => (
            <Text style={{ color, fontSize: size }}>🚨</Text>
          ),
        }}
      />
    </Tab.Navigator>
  );
}
