import React, {useEffect, useState} from 'react';
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {
  HomeScreen,
  ProfileSettingsScreen,
  ProfileScreen,
  EditLocationScreen,
  BankAccountScreen,
  EarningsScreen,
  InsuranceScreen,
  ReferEarnScreen,
  AboutScreen,
  AgreementScreen,
  PrivacyScreen,
  TermsScreen,
  JobsScreen,
  CourseScreen,
  IDCardScreen,
  LocationDebugScreen,
  CreateShiftScreen,
} from '../../screens';
import {LocationFeature} from '../../screens/home/LocationFeature';
import {Button} from '../../components/Button';
import {SignUpScreen} from '../../screens/auth/SignUpScreen';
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

function JobArea() {
  return <LocationFeature><EditLocationScreen /></LocationFeature>;
}

function Shift() {
  return <LocationFeature><CreateShiftScreen /></LocationFeature>;
}

function LocationDebug() {
  return <LocationFeature><LocationDebugScreen /></LocationFeature>;
}

export function AppStack() {
  const {
    locationActivated,
    needsSignup,
    restoreError,
    restoreWaiting,
    restoreSignup,
    retrySignupLocation,
    loadVendorHome,
    refreshLocationAccess,
  } = useAuth();
  const {colors} = useTheme();
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (needsSignup || restoreError || retrySignupLocation || !locationActivated || Platform.OS !== 'android') return;
    void refreshLocationAccess();
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void refreshLocationAccess();
      if (!__DEV__) {
        loadVendorHome().catch(() => console.warn('[Home] Could not refresh vendor data on resume'));
      }
    });
    return () => sub.remove();
  }, [refreshLocationAccess, loadVendorHome, needsSignup, restoreError, retrySignupLocation, locationActivated]);

  if (restoreError || retrySignupLocation) {
    return (
      <View style={[loadStyles.container, {backgroundColor: colors.background}]}>
        <Text accessibilityRole="alert" style={{color: colors.text}}>
          {restoreError || 'साइनअप पूरा हो गया है। जॉब लोकेशन सेव करने के लिए फिर कोशिश करें।'}
        </Text>
        <Button label="फिर कोशिश करें" disabled={restoreWaiting} loading={retrying} onPress={async () => {
          setRetrying(true);
          if (retrySignupLocation) await retrySignupLocation();
          else await restoreSignup();
          setRetrying(false);
        }} />
      </View>
    );
  }

  return (
    <LocationTrackingProvider>
      {/* One quick fade (150ms) for every screen; Android's slides take 400ms. */}
      <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade'}}>
        {needsSignup ? (
          <Stack.Screen name="SignUp" component={SignUpScreen} />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={BottomTabs} />
            <Stack.Screen name="ProfileSettings" component={ProfileSettingsScreen} />
            <Stack.Screen name="EditLocation" component={JobArea} />
            <Stack.Screen name="LocationDebug" component={LocationDebug} />
            <Stack.Screen name="CreateShift" component={Shift} />
            <Stack.Screen name="BankAccount" component={BankAccountScreen} />
            <Stack.Screen name="Earnings" component={EarningsScreen} />
            <Stack.Screen name="Insurance" component={InsuranceScreen} />
            <Stack.Screen name="ReferEarn" component={ReferEarnScreen} />
            <Stack.Screen name="About" component={AboutScreen} />
            <Stack.Screen name="Agreement" component={AgreementScreen} />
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
  container: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16},
});
