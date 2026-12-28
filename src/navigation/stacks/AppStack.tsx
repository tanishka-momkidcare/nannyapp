import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {
  HomeScreen,
  JobLocationSetupScreen,
  ProfileSettingsScreen,
  ProfileScreen,
  EditLocationScreen,
  BankAccountScreen,
  EarningsScreen,
  InsuranceScreen,
  ReferEarnScreen,
  AboutScreen,
  PrivacyScreen,
  TermsScreen,
  JobsScreen,
  CourseScreen,
  IDCardScreen,
  LocationDebugScreen,
  CreateShiftScreen,
} from '../../screens';
import {LocationPermissionScreen} from '../../screens/home/LocationPermissionScreen';
import {ChatScreen} from '../../screens/chat/ChatScreen';
import {GlassPillTabBar} from '../../components/GlassPillTabBar';
import {tabTransition} from '../tabTransition';
import {TabBarVisibilityProvider, useTheme} from '../../context';
import {LocationTrackingProvider} from '../../context/LocationTrackingContext';
import {useAuth} from '../../context/AuthContext';
import {checkBackgroundLocationReady} from '../../services/location/permissions';
import type {AppStackParamList, BottomTabParamList} from '../types';

const Tab = createBottomTabNavigator<BottomTabParamList>();
const Stack = createNativeStackNavigator<AppStackParamList>();

function BottomTabs() {
  return (
    <TabBarVisibilityProvider>
      <Tab.Navigator
        tabBar={props => <GlassPillTabBar {...props} />}
        screenOptions={{headerShown: false, lazy: true, ...tabTransition}}>
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Jobs" component={JobsScreen} />
        <Tab.Screen name="IDCard" component={IDCardScreen} />
        <Tab.Screen name="Course" component={CourseScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>
    </TabBarVisibilityProvider>
  );
}

/**
 * Protected stack — accessible only when user IS logged in.
 *
 * Single upfront resolution phase:
 *   1. Check actual device permissions (not just persisted flag)
 *   2. If permissions OK, check backend for existing job locations
 *   3. Only after both checks → render the correct screen (no flashing)
 *
 * Gate screens (conditional groups — no loopholes):
 *   - No "Always" location permission → LocationPermission
 *   - No job location on backend      → JobLocationSetup
 *   - Everything OK                   → MainTabs + other screens
 */
export function AppStack() {
  const {
    hasLocationPermission,
    hasJobLocation,
    loadVendorHome,
    setHasLocationPermission,
    setHasJobLocation,
  } = useAuth();
  const {colors} = useTheme();
  const [gate, setGate] = useState<'permissions' | 'locations' | 'ready'>('permissions');

  // Single upfront check: permissions → API → done
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // Step 1: Check actual device permissions
        const permsOk = Platform.OS !== 'android' || await checkBackgroundLocationReady();
        if (cancelled) return;

        if (permsOk !== hasLocationPermission) {
          await setHasLocationPermission(permsOk);
          if (cancelled) return;
        }

        // Start tracking while the job-location lookup is pending, without flashing the editor.
        if (permsOk && !hasJobLocation) {
          setGate('locations');
          try {
            const home = await loadVendorHome();
            if (cancelled) return;
            const hasLoc = !!(
              home.primaryLocation || home.secondaryLocations.length > 0
            );
            if (hasLoc) {
              await setHasJobLocation(true);
            }
          } catch {
            console.warn('[JobLocation] Could not check existing locations');
          }
        }
      } finally {
        if (!cancelled) setGate('ready');
      }
    })();

    return () => {
      cancelled = true;
    };
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gate !== 'ready') {
    const loader = (
      <View style={[loadStyles.container, {backgroundColor: colors.background}]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
    return gate === 'permissions' ? loader : <LocationTrackingProvider>{loader}</LocationTrackingProvider>;
  }

  return (
    <LocationTrackingProvider>
      {/* One quick fade (150ms) for every screen; Android's slides take 400ms. */}
      <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade'}}>
        {!hasLocationPermission ? (
          <Stack.Screen name="LocationPermission" component={LocationPermissionScreen} />
        ) : !hasJobLocation ? (
          <Stack.Group navigationKey="job-location-setup">
            <Stack.Screen name="JobLocationSetup" component={JobLocationSetupScreen} />
            <Stack.Screen name="EditLocation" component={EditLocationScreen} />
          </Stack.Group>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={BottomTabs} />
            <Stack.Screen name="ProfileSettings" component={ProfileSettingsScreen} />
            <Stack.Screen name="EditLocation" component={EditLocationScreen} />
            <Stack.Screen name="LocationDebug" component={LocationDebugScreen} />
            <Stack.Screen name="CreateShift" component={CreateShiftScreen} />
            <Stack.Screen name="BankAccount" component={BankAccountScreen} />
            <Stack.Screen name="Earnings" component={EarningsScreen} />
            <Stack.Screen name="Insurance" component={InsuranceScreen} />
            <Stack.Screen name="ReferEarn" component={ReferEarnScreen} />
            <Stack.Screen name="About" component={AboutScreen} />
            <Stack.Screen name="Privacy" component={PrivacyScreen} />
            <Stack.Screen name="Terms" component={TermsScreen} />
            <Stack.Screen name="Chat" component={ChatScreen} />
          </>
        )}
      </Stack.Navigator>
    </LocationTrackingProvider>
  );
}

const loadStyles = StyleSheet.create({
  container: {flex: 1, alignItems: 'center', justifyContent: 'center'},
});
