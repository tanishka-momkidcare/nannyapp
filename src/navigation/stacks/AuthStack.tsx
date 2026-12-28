import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SignInScreen, SignUpScreen, OTPScreen} from '../../screens/auth';
import {TermsScreen} from '../../screens/about/TermsScreen';
import type {AuthStackParamList} from '../types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

/**
 * Unprotected stack — accessible only when user is NOT logged in.
 * Contains: SignIn, SignUp, Terms and OTP verification.
 * Location permission and job-location setup happen AFTER login in AppStack.
 */
export function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade'}} initialRouteName="SignIn">
      <Stack.Screen name="SignIn" component={SignInScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
      <Stack.Screen name="OTPVerification" component={OTPScreen} />
    </Stack.Navigator>
  );
}
