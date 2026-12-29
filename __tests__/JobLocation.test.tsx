import React from 'react';
import {Alert, Text, TouchableOpacity} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AuthProvider, useAuth} from '../src/context/AuthContext';
import {EditLocationScreen} from '../src/screens/profile/EditLocationScreen';
import Axios from '../src/services/Axios';
import {lookupAddress} from '../src/constants/config';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../src/services/Axios', () => ({
  __esModule: true, default: {post: jest.fn()},
  ACCESS_TOKEN_KEY: 'access', REFRESH_TOKEN_KEY: 'refresh', FORCE_SIGN_OUT_EVENT: 'sign-out',
}));
jest.mock('../src/constants/config', () => ({
  config1: {API_HOST: 'https://example.test'}, lookupAddress: jest.fn(async () => 'Area'),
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
  await act(async () => auth.signIn('access', 'refresh', 'vendor', 'mobile'));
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

test('first save opens the job gate once without popping; a later edit goes back once', async () => {
  jest.mocked(Axios.post).mockResolvedValue({data: {success: true, data: [{_id: 'saved'}]}});
  await act(async () => { await Promise.all([save(), save()]); });
  expect(Axios.post).toHaveBeenCalledTimes(1);
  expect(auth.vendorLocation).toBe('Area');
  expect(auth.hasJobLocation).toBe(true);
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  await act(async () => { await save(); });
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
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
  jest.mocked(Axios.post).mockResolvedValueOnce({data: {success: true, data: [{_id: 'saved'}]}});
  await act(async () => { await save(); });
  expect(auth.hasJobLocation).toBe(true);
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
