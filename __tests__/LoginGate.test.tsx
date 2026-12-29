import React from 'react';
import {ActivityIndicator, NativeModules, Platform, Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import {AuthProvider, useAuth} from '../src/context/AuthContext';
import {RootNavigator} from '../src/navigation/RootNavigator';
import {AppStack} from '../src/navigation/stacks/AppStack';
import {LocationTrackingProvider} from '../src/context/LocationTrackingContext';
import {fetchVendorHome} from '../src/services/authApi';
import {checkBackgroundLocationReady} from '../src/services/location/permissions';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-config', () => ({}));
jest.mock('axios', () => ({get: jest.fn()}));
jest.mock('../src/services/Axios', () => ({
  ACCESS_TOKEN_KEY: 'access', REFRESH_TOKEN_KEY: 'refresh', FORCE_SIGN_OUT_EVENT: 'sign-out',
}));
jest.mock('../src/services/authApi', () => ({logoutVendor: jest.fn(), fetchVendorHome: jest.fn()}));
jest.mock('../src/services/location/permissions', () => ({checkBackgroundLocationReady: jest.fn()}));
jest.mock('../src/context/LocationTrackingContext', () => ({
  LocationTrackingProvider: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('../src/screens', () => ({}));
jest.mock('../src/screens/home/LocationPermissionScreen', () => ({}));
jest.mock('../src/screens/chat/ChatScreen', () => ({}));
jest.mock('../src/components/GlassPillTabBar', () => ({}));
jest.mock('../src/navigation/tabTransition', () => ({}));
jest.mock('@react-navigation/bottom-tabs', () => ({createBottomTabNavigator: () => ({})}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({children}: {children: React.ReactNode}) => children,
    Group: ({children}: {children: React.ReactNode}) => children,
    Screen: () => null,
  }),
}));
jest.mock('../src/services/jobLocationApi', () => ({addJobLocation: jest.fn()}));
jest.mock('../src/context', () => ({
  useAuth: jest.requireActual('../src/context/AuthContext').useAuth,
  useTheme: () => ({colors: {background: 'white'}}),
}));
jest.mock('../src/navigation/stacks', () => {
  const {Text: MockText} = require('react-native');
  return {
    OnboardingStack: () => <MockText>OnboardingStack</MockText>,
    AuthStack: () => <MockText>AuthStack</MockText>,
    AppStack: () => <MockText>AppStack</MockText>,
  };
});
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  NavigationContainer: ({children}: {children: React.ReactNode}) => children,
}));

let auth: ReturnType<typeof useAuth>;
let renderer: ReactTestRenderer.ReactTestRenderer;
function App() {
  auth = useAuth();
  return <RootNavigator />;
}

async function launch() {
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><App /></AuthProvider>);
  });
  return renderer.root.findByType(Text).props.children;
}

beforeEach(async () => { await AsyncStorage.clear(); });
afterEach(async () => {
  jest.restoreAllMocks();
  await ReactTestRenderer.act(async () => renderer.unmount());
});

async function loadPhoto(profileImage: string | null) {
  jest.mocked(fetchVendorHome).mockResolvedValueOnce({
    vendor: {id: 'one', profileImage, category: null, firstName: 'Demo', lastName: '', mobile: '0000000000'},
    primaryLocation: null, secondaryLocations: [],
  });
  await ReactTestRenderer.act(async () => { await auth.loadVendorHome(); });
}

test('home shares the VMS-signed photo until near expiry and null removes it', async () => {
  await launch();
  await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'one', '0000000000'));
  const now = Date.now();
  const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
  const get = jest.mocked(axios.get).mockClear();
  const path = 'https://storage.blob.core.windows.net/private/avatars/a%2Bb.jpg?old=1';
  const expiresAt = new Date(now + 600_000).toISOString();
  get.mockResolvedValueOnce({data: {url: {url: 'https://storage.test/first', expiresAt}}});
  await loadPhoto(path);
  await loadPhoto(path);
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith('https://vmsapi.momkidcare.com/api/media/signed-url',
    expect.objectContaining({params: {path: 'avatars/a+b.jpg'}}));
  expect(auth.profileImageUrl).toBe('https://storage.test/first');
  clock.mockReturnValue(now + 571_000);
  get.mockResolvedValueOnce({data: {url: {url: 'https://storage.test/second', expiresAt: new Date(now + 1_200_000).toISOString()}}});
  await loadPhoto(path);
  expect(auth.profileImageUrl).toBe('https://storage.test/second');
  await loadPhoto(null);
  expect(auth.profileImageUrl).toBeNull();
});

test('website photos and direct URLs need no signing; a late private lookup cannot outlive logout', async () => {
  await launch();
  await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'one', '0000000000'));
  const get = jest.mocked(axios.get).mockClear();
  await loadPhoto('/public/img/media/avatar.jpg');
  expect(auth.profileImageUrl).toBe('https://www.momkidcare.com/img/media/avatar.jpg');
  await loadPhoto('https://example.test/photo.jpg');
  expect(auth.profileImageUrl).toBe('https://example.test/photo.jpg');
  expect(get).not.toHaveBeenCalled();
  let finish!: () => void;
  get.mockImplementationOnce(async () => {
    await new Promise<void>(resolve => { finish = resolve; });
    return {data: {url: {url: 'https://storage.test/late', expiresAt: new Date(Date.now() + 600_000).toISOString()}}};
  });
  await loadPhoto('avatars/private.jpg');
  await ReactTestRenderer.act(async () => auth.signOut());
  await ReactTestRenderer.act(async () => finish());
  expect(auth.profileImageUrl).toBeNull();
});

test('tracking waits for device permission but not the job lookup, and stays mounted after it', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  let grant!: (allowed: boolean) => void;
  let finishLookup!: () => void;
  jest.mocked(checkBackgroundLocationReady).mockReturnValueOnce(new Promise(resolve => { grant = resolve; }));
  jest.mocked(fetchVendorHome).mockImplementationOnce(async () => {
    await new Promise<void>(resolve => { finishLookup = resolve; });
    throw new Error('offline');
  });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><AppStack /></AuthProvider>);
  });
  expect(renderer.root.findAllByType(LocationTrackingProvider)).toHaveLength(0);
  await ReactTestRenderer.act(async () => grant(true));
  const provider = renderer.root.findByType(LocationTrackingProvider);
  expect(provider.findAllByType(ActivityIndicator)).toHaveLength(1);
  await ReactTestRenderer.act(async () => finishLookup());
  expect(warn).toHaveBeenCalledWith('[JobLocation] Could not check existing locations');
  expect(renderer.root.findByType(LocationTrackingProvider)).toBe(provider);
  expect(provider.findAllByType(ActivityIndicator)).toHaveLength(0);
});

test('Android keeps tracking across UI restarts but stops on permission loss and logout', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const stop = jest.fn().mockResolvedValue(undefined);
  const removeFences = jest.fn().mockResolvedValue(undefined);
  NativeModules.NannyLocationModule = {stopForegroundService: stop, removeAllGeofences: removeFences};
  try {
    await launch();
    await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'vendor', 'mobile'));
    await ReactTestRenderer.act(async () => auth.setHasLocationPermission(true));
    stop.mockClear();
    removeFences.mockClear();
    await ReactTestRenderer.act(async () => renderer.unmount());
    await launch();
    expect(stop).not.toHaveBeenCalled();
    expect(removeFences).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => auth.setHasLocationPermission(false));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(removeFences).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => auth.setHasLocationPermission(true));
    await ReactTestRenderer.act(async () => auth.signOut());
    expect(stop).toHaveBeenCalledTimes(2);
    expect(removeFences).toHaveBeenCalledTimes(2);
  } finally {
    delete NativeModules.NannyLocationModule;
  }
});

test('welcome is only shown on first launch, not after login, restart or logout', async () => {
  expect(await launch()).toBe('OnboardingStack');
  await ReactTestRenderer.act(async () => auth.completeOnboarding());
  expect(renderer.root.findByType(Text).props.children).toBe('AuthStack');
  await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'vendor', 'mobile'));
  expect(renderer.root.findByType(Text).props.children).toBe('AppStack');
  await ReactTestRenderer.act(async () => renderer.unmount());
  expect(await launch()).toBe('AppStack');
  await ReactTestRenderer.act(async () => auth.signOut());
  expect(renderer.root.findByType(Text).props.children).toBe('AuthStack');
  await ReactTestRenderer.act(async () => renderer.unmount());
  expect(await launch()).toBe('AuthStack');
});

test('terms acceptance survives restart but is never inherited by the next account', async () => {
  await launch();
  await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'one', '0000000000', {termsAccepted: true}));
  expect(auth.termsAccepted).toBe(true);
  await ReactTestRenderer.act(async () => renderer.unmount());
  await launch();
  expect(auth.termsAccepted).toBe(true);
  await ReactTestRenderer.act(async () => auth.signOut());
  expect(auth.termsAccepted).toBe(false);
  await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'two', '1111111111'));
  expect(auth.termsAccepted).toBe(false);
});

test('an existing login without an onboarding flag also skips welcome after logout', async () => {
  await AsyncStorage.setItem('access', 'existing');
  expect(await launch()).toBe('AppStack');
  expect(auth.termsAccepted).toBe(false);
  await ReactTestRenderer.act(async () => auth.signOut());
  await ReactTestRenderer.act(async () => renderer.unmount());
  expect(await launch()).toBe('AuthStack');
});
