import React from 'react';
import {Text, TouchableOpacity} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {AboutScreen, PrivacyScreen, TermsScreen} from '../src/screens/about';

jest.mock('react-native-config', () => ({}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn()})}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('../src/context', () => ({useTheme: () => ({colors: {}, isDark: false})}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));

const texts = (renderer: ReactTestRenderer.ReactTestRenderer) =>
  renderer.root.findAllByType(Text).map(node => [node.props.children].flat(3).filter(c => typeof c === 'string').join(''));

test.each([
  [AboutScreen, 'Momkidcare के बारे में', 'हम कौन हैं'],
  [PrivacyScreen, 'प्राइवेसी पॉलिसी', 'कौन-सी जानकारी ली जाती है'],
  [TermsScreen, 'नियम और शर्तें', 'मुख्य बातें'],
])('%p opens with its title and content', async (Screen, title, section) => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<Screen />)));
  expect(texts(renderer)).toEqual(expect.arrayContaining([title, section]));
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('the agreement opens part by part and all at once', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<TermsScreen />)));
  const button = (label: string) =>
    renderer.root.findAllByType(TouchableOpacity).find(node =>
      node.findAllByType(Text).some(text => [text.props.children].flat().join('') === label),
    )!;
  const purpose = () => texts(renderer).filter(text => text.startsWith('MOMKIDCARE® एक ऑनलाइन सेवा एग्रीगेटर प्लेटफ़ॉर्म है'));
  expect(purpose()).toHaveLength(0);

  await ReactTestRenderer.act(async () => button('उद्देश्य, सेवा की प्रकृति एवं संलग्नता मॉडल').props.onPress());
  expect(purpose()).toHaveLength(1);

  await ReactTestRenderer.act(async () => button('सब खोलें').props.onPress());
  expect(button('सब बंद करें')).toBeDefined();
  await ReactTestRenderer.act(async () => renderer.unmount());
});
