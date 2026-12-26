import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {RootNavigator} from '../src/navigation/RootNavigator';

let mockLoggedIn = false;

jest.mock('../src/context', () => ({
  useAuth: () => ({isLoggedIn: mockLoggedIn, isLoading: false, hasSeenOnboarding: true}),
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

test.each([
  [false, 'AuthStack'],
  [true, 'AppStack'],
])('the app screens are reachable only after login (logged in: %s)', async (loggedIn, stack) => {
  mockLoggedIn = loggedIn;
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<RootNavigator />);
  });
  expect(renderer.root.findByType(Text).props.children).toBe(stack);
  await ReactTestRenderer.act(async () => renderer.unmount());
});
