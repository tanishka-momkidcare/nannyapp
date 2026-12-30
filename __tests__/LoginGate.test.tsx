import React from 'react';
import {ActivityIndicator, AppState, Linking, NativeModules, PermissionsAndroid, Platform, Text, type Permission, type PermissionStatus} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import {AuthProvider, useAuth} from '../src/context/AuthContext';
import {RootNavigator} from '../src/navigation/RootNavigator';
import {AppStack} from '../src/navigation/stacks/AppStack';
import {Button} from '../src/components/Button';
import {LocationTrackingProvider} from '../src/context/LocationTrackingContext';
import {fetchVendorHome, type VendorHomeData} from '../src/services/authApi';
import * as permissions from '../src/services/location/permissions';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-config', () => ({}));
jest.mock('axios', () => ({get: jest.fn()}));
jest.mock('../src/services/Axios', () => ({
  ACCESS_TOKEN_KEY: 'access', REFRESH_TOKEN_KEY: 'refresh', FORCE_SIGN_OUT_EVENT: 'sign-out',
}));
jest.mock('../src/services/authApi', () => ({logoutVendor: jest.fn(), fetchVendorHome: jest.fn()}));
jest.mock('../src/context/LocationTrackingContext', () => ({
  LocationTrackingProvider: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('../src/screens', () => ({}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('react-native-vector-icons/Ionicons', () => () => null);
jest.mock('../src/components/Button', () => ({Button: () => null}));
jest.mock('../src/components/BottomRightDecoration', () => ({BottomRightDecoration: () => null}));
jest.mock('../src/assets/images/LoginScreenBottomIcon', () => ({LoginScreenBottomIcon: () => null}));
jest.mock('../src/assets/images/LoginScreenMomWithBaby', () => ({LoginScreenMomWithBaby: () => null}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));
jest.mock('../src/assets/mkcLogoWhite.svg', () => () => null);
jest.mock('../src/screens/chat/ChatScreen', () => ({}));
jest.mock('../src/components/GlassPillTabBar', () => ({}));
jest.mock('../src/navigation/tabTransition', () => ({}));
jest.mock('@react-navigation/bottom-tabs', () => ({createBottomTabNavigator: () => ({})}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({children}: {children: React.ReactNode}) => children,
    Group: ({children}: {children: React.ReactNode}) => children,
    Screen: ({name, component: Screen}: {name: string; component: React.ComponentType}) =>
      name === 'LocationPermission' ? <Screen /> : null,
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
    vendor: {id: 'one', profileImage, category: null, stage: 'Qualified', firstName: 'Demo', lastName: '', mobile: '0000000000'},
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

test('precise while-in-use opens Home, and changing background access in Settings never closes it', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(29);
  const events = jest.mocked(AppState.addEventListener).mockClear();
  let fine = false;
  let background = false;
  jest.spyOn(PermissionsAndroid, 'check').mockImplementation(async permission =>
    permission === PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION ? fine : background);
  const request = jest.spyOn(PermissionsAndroid, 'request').mockImplementation(async () => {
    fine = true;
    return PermissionsAndroid.RESULTS.GRANTED;
  });
  await AsyncStorage.multiSet([['access', 'token'], ['@nannyapp_vendor_id', 'one']]);
  jest.mocked(fetchVendorHome).mockResolvedValueOnce({
    vendor: {id: 'one', profileImage: null, category: null, stage: 'Qualified', firstName: 'Demo', lastName: '', mobile: '0000000000'},
    primaryLocation: {id: 'home', address: 'Home', latitude: 28, longitude: 77, locationType: 'HOME', isActive: true},
    secondaryLocations: [],
  });
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><App /><AppStack /></AuthProvider>);
  });
  const resume = events.mock.calls.find(([event]) => event === 'change')![1];
  expect(renderer.root.findAllByProps({name: 'LocationPermission'})).toHaveLength(1);
  await ReactTestRenderer.act(async () => { await renderer.root.findByType(Button).props.onPress(); });
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, expect.any(Object));
  expect(auth.locationAccess).toBe('foreground');
  expect(auth.trackingEligible).toBe(true);
  const tabs = renderer.root.findByProps({name: 'MainTabs'});
  background = true;
  await ReactTestRenderer.act(async () => { resume('active'); });
  expect(auth.locationAccess).toBe('always');
  expect(renderer.root.findByProps({name: 'MainTabs'})).toBe(tabs);
  background = false;
  await ReactTestRenderer.act(async () => { resume('active'); });
  expect(auth.locationAccess).toBe('foreground');
  expect(renderer.root.findByProps({name: 'MainTabs'})).toBe(tabs);
  fine = false;
  await ReactTestRenderer.act(async () => { resume('active'); });
  expect(renderer.root.findAllByProps({name: 'LocationPermission'})).toHaveLength(1);
});

test('approximate while-in-use reaches Home after the prompt and a cold restart without opening Settings', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
  const settings = jest.mocked(Linking.openSettings).mockClear().mockResolvedValue(undefined);
  const {ACCESS_FINE_LOCATION: fine, ACCESS_COARSE_LOCATION: coarse} = PermissionsAndroid.PERMISSIONS;
  let allowed = false;
  jest.spyOn(PermissionsAndroid, 'check').mockImplementation(async permission => allowed && permission === coarse);
  // Android returns only the requested keys, not every key in RN's declaration.
  const android: {requestMultiple: (keys: Permission[]) => Promise<Partial<Record<Permission, PermissionStatus>>>} = PermissionsAndroid;
  const request = jest.spyOn(android, 'requestMultiple').mockImplementation(async () => {
    allowed = true;
    return {[fine]: PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN, [coarse]: PermissionsAndroid.RESULTS.GRANTED};
  });
  await AsyncStorage.multiSet([['access', 'token'], ['@nannyapp_vendor_id', 'one'], ['@nannyapp_has_job_location', 'true']]);
  const mount = async () => {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<AuthProvider><App /><AppStack /></AuthProvider>);
    });
  };
  await mount();
  await ReactTestRenderer.act(async () => { await renderer.root.findByType(Button).props.onPress(); });
  expect(auth.locationAccess).toBe('approximate');
  expect(renderer.root.findAllByProps({name: 'MainTabs'})).toHaveLength(1);
  await ReactTestRenderer.act(async () => renderer.unmount());
  await mount();
  expect(renderer.root.findAllByProps({name: 'MainTabs'})).toHaveLength(1);
  expect(request).toHaveBeenCalledTimes(1);
  expect(settings).not.toHaveBeenCalled();
});

test('normal denial offers a retry; only a blocked prompt offers Settings with Hindi instructions', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(30);
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  const request = jest.spyOn(PermissionsAndroid, 'request')
    .mockResolvedValueOnce('denied').mockResolvedValueOnce('never_ask_again');
  const settings = jest.mocked(Linking.openSettings).mockClear().mockResolvedValue(undefined);
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><AppStack /></AuthProvider>);
  });
  const button = () => renderer.root.findByType(Button).props;
  await ReactTestRenderer.act(async () => { await button().onPress(); });
  expect(button().label).toBe('फिर कोशिश करें (Retry)');
  await ReactTestRenderer.act(async () => { await button().onPress(); });
  expect(request).toHaveBeenCalledTimes(2);
  expect(button().label).toBe('सेटिंग्स खोलें (Open Settings)');
  const labels = renderer.root.findAllByType(Text).map(node => node.props.children);
  expect(labels).toContainEqual(expect.stringMatching(/ऐप इस्तेमाल करते समय.*\s+.*While using the app/));
  expect(settings).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => { await button().onPress(); });
  expect(settings).toHaveBeenCalledTimes(1);
});

test('tracking waits for device permission but not the job lookup, and stays mounted after it', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  let grant!: (access: permissions.LocationAccess) => void;
  let finishLookup!: () => void;
  jest.spyOn(permissions, 'checkLocationAccess').mockReturnValueOnce(new Promise(resolve => { grant = resolve; }));
  jest.mocked(fetchVendorHome).mockImplementationOnce(async () => {
    await new Promise<void>(resolve => { finishLookup = resolve; });
    throw new Error('offline');
  });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><AppStack /></AuthProvider>);
  });
  expect(renderer.root.findAllByType(LocationTrackingProvider)).toHaveLength(0);
  await ReactTestRenderer.act(async () => grant('always'));
  const provider = renderer.root.findByType(LocationTrackingProvider);
  expect(provider.findAllByType(ActivityIndicator)).toHaveLength(1);
  await ReactTestRenderer.act(async () => finishLookup());
  expect(warn).toHaveBeenCalledWith('[JobLocation] Could not check existing locations');
  expect(renderer.root.findByType(LocationTrackingProvider)).toBe(provider);
  expect(provider.findAllByType(ActivityIndicator)).toHaveLength(0);
});

function homeWithStage(stage: string): VendorHomeData {
  return {
    vendor: {id: 'one', stage, category: 'Available', profileImage: null, firstName: 'Demo', lastName: '', mobile: '0000000000'},
    primaryLocation: null, secondaryLocations: [],
  };
}

test('release Android uses only the verified Home stage and stops native tracking on an ineligible resume', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const originalDev = __DEV__;
  Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
  const stop = jest.fn().mockResolvedValue(undefined);
  const removeFences = jest.fn().mockResolvedValue(undefined);
  NativeModules.NannyLocationModule = {stopForegroundService: stop, removeAllGeofences: removeFences};
  try {
    jest.spyOn(permissions, 'checkLocationAccess').mockResolvedValue('always');
    await launch();
    await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'one', 'mobile'));
    await ReactTestRenderer.act(async () => auth.setHasJobLocation(true));
    const events = jest.mocked(AppState.addEventListener).mockClear();
    await ReactTestRenderer.act(async () => {
      renderer.update(<AuthProvider><App /><AppStack /></AuthProvider>);
    });
    expect(auth.trackingEligible).toBe(false);
    const home = jest.mocked(fetchVendorHome);
    for (const stage of ['Onboard', 'Not Available', 'Available', 'Engaged']) {
      home.mockResolvedValueOnce(homeWithStage(stage));
      await ReactTestRenderer.act(async () => { await auth.loadVendorHome(); });
      expect(auth.trackingEligible).toBe(true);
    }
    stop.mockClear();
    removeFences.mockClear();
    const resume = events.mock.calls.find(([event]) => event === 'change')![1];
    home.mockResolvedValueOnce(homeWithStage('Qualified'));
    await ReactTestRenderer.act(async () => { resume('active'); });
    expect(auth.trackingEligible).toBe(false);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(removeFences).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByProps({name: 'MainTabs'})).toHaveLength(1);
    home.mockResolvedValueOnce(homeWithStage('Not Avilable'));
    await ReactTestRenderer.act(async () => { await auth.loadVendorHome(); });
    expect(auth.trackingEligible).toBe(false);
  } finally {
    delete NativeModules.NannyLocationModule;
    Object.defineProperty(globalThis, '__DEV__', {value: originalDev, configurable: true});
  }
});

test('a failed or invalid release refresh revokes approval and a stale response cannot restore it', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const originalDev = __DEV__;
  Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
  try {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const home = jest.mocked(fetchVendorHome);
    await launch();
    await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'one', 'mobile'));
    home.mockResolvedValueOnce(homeWithStage('Available'));
    await ReactTestRenderer.act(async () => { await auth.loadVendorHome(); });
    expect(auth.trackingEligible).toBe(true);
    let finish!: (data: VendorHomeData) => void;
    home.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const pending = auth.loadVendorHome();
    home.mockRejectedValueOnce(new Error('offline'));
    await ReactTestRenderer.act(async () => { await expect(auth.loadVendorHome()).rejects.toThrow('offline'); });
    expect(auth.trackingEligible).toBe(false);
    await ReactTestRenderer.act(async () => { finish(homeWithStage('Engaged')); await pending; });
    expect(auth.trackingEligible).toBe(false);
    home.mockResolvedValueOnce(homeWithStage(' '));
    await ReactTestRenderer.act(async () => { await auth.loadVendorHome(); });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('vendor.stage'));
    expect(auth.trackingEligible).toBe(false);
  } finally {
    Object.defineProperty(globalThis, '__DEV__', {value: originalDev, configurable: true});
  }
});

test('Android keeps tracking across UI restarts but stops on permission loss and logout', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const access = jest.spyOn(permissions, 'checkLocationAccess').mockResolvedValue('always');
  const stop = jest.fn().mockResolvedValue(undefined);
  const removeFences = jest.fn().mockResolvedValue(undefined);
  NativeModules.NannyLocationModule = {stopForegroundService: stop, removeAllGeofences: removeFences};
  try {
    await launch();
    await ReactTestRenderer.act(async () => auth.signIn('access', 'refresh', 'vendor', 'mobile'));
    await ReactTestRenderer.act(async () => auth.refreshLocationAccess());
    stop.mockClear();
    removeFences.mockClear();
    await ReactTestRenderer.act(async () => renderer.unmount());
    await launch();
    expect(stop).not.toHaveBeenCalled();
    expect(removeFences).not.toHaveBeenCalled();
    access.mockResolvedValueOnce('foreground');
    await ReactTestRenderer.act(async () => auth.refreshLocationAccess());
    expect(stop).toHaveBeenCalledTimes(1);
    expect(removeFences).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => auth.refreshLocationAccess());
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
