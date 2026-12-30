import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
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

export function AppStack() {
  const {
    locationAccess,
    hasJobLocation,
    loadVendorHome,
    refreshLocationAccess,
    setHasJobLocation,
  } = useAuth();
  const {colors} = useTheme();
  const canEnter = locationAccess !== null && locationAccess !== 'none';
  const [checkedLocations, setCheckedLocations] = useState(false);

  useEffect(() => {
    void refreshLocationAccess();
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void refreshLocationAccess();
      if (!__DEV__) {
        loadVendorHome().catch(() => console.warn('[Home] Could not refresh vendor data on resume'));
      }
    });
    return () => sub.remove();
  }, [refreshLocationAccess, loadVendorHome]);

  useEffect(() => {
    if (!canEnter || hasJobLocation || checkedLocations) return;
    let cancelled = false;
    loadVendorHome().then(home => {
      if (!cancelled && (home.primaryLocation || home.secondaryLocations.length > 0)) {
        return setHasJobLocation(true);
      }
    }).catch(() => {
      console.warn('[JobLocation] Could not check existing locations');
    }).finally(() => {
      if (!cancelled) setCheckedLocations(true);
    });
    return () => { cancelled = true; };
  }, [canEnter, hasJobLocation, checkedLocations, loadVendorHome, setHasJobLocation]);

  if (locationAccess === null || (canEnter && !hasJobLocation && !checkedLocations)) {
    const loader = (
      <View style={[loadStyles.container, {backgroundColor: colors.background}]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
    return locationAccess === null ? loader : <LocationTrackingProvider>{loader}</LocationTrackingProvider>;
  }

  return (
    <LocationTrackingProvider>
      {/* One quick fade (150ms) for every screen; Android's slides take 400ms. */}
      <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade'}}>
        {!canEnter ? (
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
