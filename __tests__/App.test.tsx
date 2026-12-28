/**
 * @format
 */

import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-config', () => ({}));
jest.mock('@react-native-community/geolocation', () => ({getCurrentPosition: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaProvider: require('react-native').View}));
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  NavigationContainer: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('../src/navigation/stacks', () => {
  const {Text: MockText} = require('react-native');
  return {OnboardingStack: () => <MockText>Welcome</MockText>};
});

test('a clean install boots through the app providers into onboarding', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  expect(renderer!.root.findByType(Text).props.children).toBe('Welcome');
  await ReactTestRenderer.act(async () => renderer.unmount());
});
