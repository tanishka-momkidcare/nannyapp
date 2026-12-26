import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AuthProvider, useAuth} from '../src/context/AuthContext';
import {logoutVendor} from '../src/services/authApi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../src/services/authApi', () => ({logoutVendor: jest.fn()}));
jest.mock('../src/services/Axios', () => ({
  ACCESS_TOKEN_KEY: 'access-token',
  REFRESH_TOKEN_KEY: 'refresh-token',
  FORCE_SIGN_OUT_EVENT: 'force-sign-out',
}));

let auth: ReturnType<typeof useAuth>;

function Consumer() {
  auth = useAuth();
  return null;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

test('developer preview is temporary and does not create an authenticated session', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><Consumer /></AuthProvider>);
  });

  await ReactTestRenderer.act(async () => {
    auth.startDevPreview();
  });
  expect(auth.isDevPreview).toBe(true);
  expect(auth.isLoggedIn).toBe(false);
  expect(auth.vendorId).toBeNull();
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(AsyncStorage.multiSet).not.toHaveBeenCalled();

  await ReactTestRenderer.act(async () => {
    await auth.signOut();
  });
  expect(auth.isDevPreview).toBe(false);
  expect(logoutVendor).not.toHaveBeenCalled();
  expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();

  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('developer preview cannot be started in a release build', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AuthProvider><Consumer /></AuthProvider>);
  });

  Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
  try {
    expect(() => auth.startDevPreview()).toThrow('only available in development builds');
    expect(auth.isDevPreview).toBe(false);
  } finally {
    Object.defineProperty(globalThis, '__DEV__', {value: true, configurable: true});
  }

  await ReactTestRenderer.act(async () => renderer.unmount());
});
