import React from 'react';
import {PermissionsAndroid, Platform, Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {RootNavigator} from '../src/navigation/RootNavigator';
import {AppStack} from '../src/navigation/stacks/AppStack';
import {fetchVendorHome} from '../src/services/authApi';

let mockPreview = true;

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    isDevPreview: mockPreview,
    hasLocationPermission: false,
    hasJobLocation: false,
    setHasLocationPermission: jest.fn(),
    setHasJobLocation: jest.fn(),
  }),
}));
jest.mock('../src/context', () => ({
  useAuth: () => ({
    isDevPreview: mockPreview,
    isLoggedIn: false,
    isLoading: false,
    hasSeenOnboarding: true,
  }),
  useTheme: () => ({colors: {background: 'white'}}),
  TabBarVisibilityProvider: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('../src/context/LocationTrackingContext', () => ({
  LocationTrackingProvider: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('../src/screens', () => ({}));
jest.mock('../src/screens/home/LocationPermissionScreen', () => ({
  LocationPermissionScreen: () => null,
}));
jest.mock('../src/components/GlassPillTabBar', () => ({GlassPillTabBar: () => null}));
jest.mock('../src/services/authApi', () => ({fetchVendorHome: jest.fn()}));
jest.mock('../src/navigation/stacks', () => {
  const {Text: MockText} = require('react-native');
  return {
    OnboardingStack: () => <MockText>OnboardingStack</MockText>,
    AuthStack: () => <MockText>AuthStack</MockText>,
    AppStack: () => <MockText>AppStack</MockText>,
  };
});
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({children}: {children: React.ReactNode}) => children,
    Screen: ({name}: {name: string}) => {
      const {Text: MockText} = require('react-native');
      return <MockText>{name}</MockText>;
    },
  }),
}));
jest.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => ({Navigator: () => null, Screen: () => null}),
}));

afterEach(() => {
  jest.restoreAllMocks();
  Object.defineProperty(globalThis, '__DEV__', {value: true, configurable: true});
});

test('root navigation admits preview only in development builds', async () => {
  mockPreview = true;
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<RootNavigator />);
  });
  expect(renderer.root.findByType(Text).props.children).toBe('AppStack');

  Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
  try {
    await ReactTestRenderer.act(async () => renderer.update(<RootNavigator />));
    expect(renderer.root.findByType(Text).props.children).toBe('AuthStack');
    await ReactTestRenderer.act(async () => renderer.unmount());
  } finally {
    Object.defineProperty(globalThis, '__DEV__', {value: true, configurable: true});
  }
});

test('developer preview opens main tabs without checking permissions or fetching account data', async () => {
  mockPreview = true;
  const checkPermissions = jest.spyOn(PermissionsAndroid, 'check');
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AppStack />);
  });

  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('MainTabs');
  expect(checkPermissions).not.toHaveBeenCalled();
  expect(fetchVendorHome).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('release builds do not bypass the location gate even if preview state is set', async () => {
  mockPreview = true;
  Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
  jest.replaceProperty(Platform, 'OS', 'android');
  const checkPermissions = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<AppStack />);
    });
    expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('LocationPermission');
    expect(checkPermissions).toHaveBeenCalled();
    await ReactTestRenderer.act(async () => renderer.unmount());
  } finally {
    Object.defineProperty(globalThis, '__DEV__', {value: true, configurable: true});
  }
});
