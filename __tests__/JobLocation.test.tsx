import React from 'react';
import {Alert, PermissionsAndroid, Platform, Text, TextInput, TouchableOpacity} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import {AuthProvider, useAuth} from '../src/context/AuthContext';
import {EditLocationScreen} from '../src/screens/profile/EditLocationScreen';
import {JobLocationSetupScreen} from '../src/screens/home/JobLocationSetupScreen';
import {checkShiftReadiness} from '../src/services/location/permissions';
import Axios from '../src/services/Axios';
import {lookupAddress} from '../src/constants/config';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../src/services/Axios', () => ({
  __esModule: true, default: {post: jest.fn(), get: jest.fn()},
  ACCESS_TOKEN_KEY: 'access', REFRESH_TOKEN_KEY: 'refresh', FORCE_SIGN_OUT_EVENT: 'sign-out',
}));
jest.mock('../src/constants/config', () => ({
  config1: {API_HOST: 'https://example.test'}, GOOGLE_MAPS_API_KEY: 'test', lookupAddress: jest.fn(async () => 'Area'),
}));
jest.mock('../src/context', () => ({
  ...jest.requireActual('../src/context/AuthContext'),
  useTheme: () => ({colors: require('../src/constants').Colors.light, isDark: false}),
}));
jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: (resolve: (position: object) => void) =>
    resolve({coords: {latitude: 28, longitude: 77, accuracy: 10}, timestamp: Date.now()}),
}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('react-native-vector-icons/Ionicons', () => () => null);
jest.mock('../src/components/ScreenHeader', () => ({ScreenHeader: () => null}));
jest.mock('../src/components/BottomRightDecoration', () => ({BottomRightDecoration: () => null}));
jest.mock('../src/assets/images/LoginScreenBottomIcon', () => ({LoginScreenBottomIcon: () => null}));
jest.mock('../src/assets/images/LoginScreenMomWithBaby', () => ({LoginScreenMomWithBaby: () => null}));

const mockNavigation = {isFocused: () => true, canGoBack: () => true, goBack: jest.fn()};
jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
let auth: ReturnType<typeof useAuth>;
let renderer: ReactTestRenderer.ReactTestRenderer;
function Editor() {
  auth = useAuth();
  return <EditLocationScreen />;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><Editor /></AuthProvider>);
  });
  await act(async () => auth.signIn('access', 'refresh', 'vendor', 'mobile', {termsAccepted: true, onboardingProgress: null}));
});

afterEach(async () => {
  await act(async () => renderer.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function save() {
  const button = renderer.root.findAllByType(TouchableOpacity).find(item =>
    item.findAllByType(Text).some(text => text.props.children === 'वर्तमान लोकेशन उपयोग करें'),
  );
  if (!button) throw new Error('Current location action not found');
  return button.props.onPress();
}

test('a standalone first save and later edit each return to the caller once', async () => {
  jest.mocked(Axios.post).mockResolvedValue({data: {success: true, data: [{_id: 'saved', isActive: true}]}});
  await act(async () => { await Promise.all([save(), save()]); });
  expect(Axios.post).toHaveBeenCalledTimes(1);
  expect(auth.vendorLocation).toBe('Area');
  expect(auth.hasJobLocation).toBe(true);
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  await act(async () => { await save(); });
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(2);
});

test('job area setup waits for a GPS tap and shares one save across rapid taps', async () => {
  const gps = jest.spyOn(Geolocation, 'getCurrentPosition');
  jest.mocked(Axios.post).mockResolvedValue({data: {success: true, data: [{_id: 'saved', isActive: true}]}});
  await act(async () => renderer.update(
    <AuthProvider><JobLocationSetupScreen onBack={jest.fn()} onSearch={jest.fn()} /></AuthProvider>,
  ));
  expect(gps).not.toHaveBeenCalled();
  await act(async () => { await Promise.all([save(), save()]); });
  expect(gps).toHaveBeenCalledTimes(1);
  expect(Axios.post).toHaveBeenCalledTimes(1);
});

test('shift readiness distinguishes missing precise access from optional activity access', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(31);
  const check = jest.spyOn(PermissionsAndroid, 'check').mockImplementation(async permission =>
    permission !== PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION);
  await expect(checkShiftReadiness()).resolves.toEqual({ready: false, missing: ['activityRecognition']});
  check.mockImplementation(async permission => permission !== PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  await expect(checkShiftReadiness()).resolves.toEqual({ready: false, missing: ['fineLocation', 'backgroundLocation']});
});

test('changing a Places search cancels pending work and ignores a late response', async () => {
  let finish!: (response: Response) => void;
  const fetchPlaces = jest.spyOn(globalThis, 'fetch').mockImplementationOnce(() => new Promise<Response>(resolve => {
    finish = resolve;
  }));
  const input = () => renderer.root.findByType(TextInput).props;
  await act(async () => {
    input().onChangeText('Saket');
    await new Promise<void>(resolve => setTimeout(resolve, 400));
  });
  const signal = fetchPlaces.mock.calls[0][1]?.signal;
  act(() => input().onSubmitEditing());
  expect(signal?.aborted).toBe(false);
  act(() => input().onChangeText(''));
  expect(signal?.aborted).toBe(true);
  await act(async () => finish(new Response(JSON.stringify({status: 'OK', predictions: [
    {place_id: 'old', structured_formatting: {main_text: 'Old result'}},
  ]}))));
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).not.toContain('Old result');
});

test('signup search resolves Google coordinates without requesting GPS or saving a job area', async () => {
  const pick = jest.fn();
  const gps = jest.spyOn(Geolocation, 'getCurrentPosition');
  const fetchPlaces = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(JSON.stringify({status: 'OK', predictions: [
      {place_id: 'demo', structured_formatting: {main_text: 'Saket', secondary_text: 'Delhi'}},
    ]})))
    .mockResolvedValueOnce(new Response(JSON.stringify({status: 'OK', result: {geometry: {location: {lat: 28.5, lng: 77.2}}}})));
  await act(async () => renderer.update(<AuthProvider><EditLocationScreen onPick={pick} /></AuthProvider>));
  await act(async () => {
    renderer.root.findByType(TextInput).props.onChangeText('Saket');
    await new Promise<void>(resolve => setTimeout(resolve, 400));
  });
  const result = renderer.root.findAllByType(TouchableOpacity).find(item =>
    item.findAllByType(Text).some(text => text.props.children === 'Saket'));
  expect(result).toBeDefined();
  await act(async () => { await result!.props.onPress(); });
  expect(fetchPlaces).toHaveBeenCalledTimes(2);
  expect(pick).toHaveBeenCalledWith({address: 'Saket, Delhi', latitude: 28.5, longitude: 77.2});
  expect(gps).not.toHaveBeenCalled();
  expect(Axios.post).not.toHaveBeenCalled();
});

test('a missing saved record leaves setup open and lets the user retry', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(Axios.post).mockResolvedValueOnce({data: {success: true, data: []}});
  await act(async () => { await save(); });
  expect(auth.hasJobLocation).toBe(false);
  expect(auth.vendorLocation).toBeNull();
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  jest.mocked(Axios.post).mockResolvedValueOnce({data: {success: true, data: [{_id: 'saved', isActive: true}]}});
  await act(async () => { await save(); });
  expect(auth.hasJobLocation).toBe(true);
});

test('an ID-only save requires matching active Home data, not an unrelated area', async () => {
  jest.mocked(Axios.post).mockResolvedValue({data: {success: true, data: [{_id: 'saved'}]}});
  const confirm = (isActive: boolean) => jest.mocked(Axios.get).mockResolvedValueOnce({data: {success: true, data: {
    vendor: {id: 'vendor'}, primaryLocation: {id: 'other', address: 'Another area', isActive: true},
    secondaryLocations: [{id: 'saved', address: 'Area', isActive}],
  }}});
  confirm(false);
  await act(async () => { await expect(auth.saveJobLocation('Area', 28, 77)).rejects.toThrow('active job area'); });
  expect(auth.hasJobLocation).toBe(false);
  confirm(true);
  await act(async () => auth.saveJobLocation('Area', 28, 77));
  expect(auth.vendorLocation).toBe('Area');
});

test('a stalled address lookup is cancelled after four seconds without saving an invalid address', async () => {
  jest.useFakeTimers();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(lookupAddress).mockImplementationOnce((_lat, _lng, signal) =>
    new Promise((_, reject) => {
      signal?.addEventListener('abort', () => reject(new Error('cancelled')));
    }));
  await act(async () => {
    const attempt = save();
    await jest.advanceTimersByTimeAsync(4_000);
    await attempt;
  });
  expect(Axios.post).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  expect(auth.hasJobLocation).toBe(false);
});
