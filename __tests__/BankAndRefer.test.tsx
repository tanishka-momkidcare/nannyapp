import React from 'react';
import {Text, TextInput, TouchableOpacity} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import Axios from '../src/services/Axios';
import {BankAccountScreen} from '../src/screens/profile/BankAccountScreen';
import {ReferEarnScreen} from '../src/screens/profile/ReferEarnScreen';

jest.mock('../src/services/Axios', () => ({request: jest.fn()}));
jest.mock('../src/services/pickProofFile', () => ({pickProofFile: jest.fn()}));
jest.mock('../src/services/savePassbook', () => ({savePassbook: jest.fn()}));
jest.mock('react-native-config', () => ({}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({goBack: jest.fn(), popTo: jest.fn()}),
  usePreventRemove: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('react-native-keyboard-aware-scroll-view', () => ({
  KeyboardAwareScrollView: require('react-native').ScrollView,
}));
jest.mock('../src/context', () => ({useTheme: () => ({colors: {}, isDark: false})}));
jest.mock('../src/assets/icons/profileTab.svg', () => () => null);
jest.mock('../src/assets/icons/card.svg', () => () => null);
jest.mock('../src/assets/icons/calculator.svg', () => () => null);
jest.mock('../src/assets/icons/jobsTab.svg', () => () => null);
jest.mock('../src/assets/icons/upload.svg', () => () => null);
jest.mock('../src/assets/icons/document.svg', () => () => null);
jest.mock('../src/assets/icons/delete.svg', () => () => null);
jest.mock('../src/assets/icons/bank.svg', () => () => null);
jest.mock('../src/assets/icons/wallet.svg', () => () => null);
jest.mock('../src/assets/icons/giftBlue.svg', () => () => null);
jest.mock('../src/assets/icons/shield.svg', () => () => null);
jest.mock('../src/assets/icons/phone.svg', () => () => null);
jest.mock('../src/assets/giftPop.svg', () => () => null);

const request = (Axios as unknown as {request: jest.Mock}).request;
const account = {
  id: 'a1',
  maskedAccountNumber: 'XXXXXX9012',
  accountHolderName: 'Meera',
  accountType: 'Saving',
  ifsc: 'SBIN0001234',
  status: 'Verified',
  isPrimary: true,
  requestedPrimary: true,
  passbook: [],
};

let renderer: ReactTestRenderer.ReactTestRenderer;
const act = ReactTestRenderer.act;

function respond(routes: Record<string, unknown>) {
  request.mockImplementation(async ({url, method = 'GET'}) => ({
    data: {success: true, ...(routes[`${method} ${url.split('/vendor')[1]}`] as object)},
  }));
}
const render = (screen: React.ReactElement) => act(async () => void (renderer = ReactTestRenderer.create(screen)));
const texts = () => renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
const button = (label: string) =>
  renderer.root
    .findAllByType(TouchableOpacity)
    .find(node => node.findAllByType(Text).some(text => [text.props.children].flat().join('').includes(label)))!;
const press = (label: string) => act(async () => button(label).props.onPress());
const type = (label: string, value: string) =>
  act(async () =>
    renderer.root
      .findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === label)!
      .props.onChangeText(value),
  );

afterEach(async () => {
  await act(async () => renderer.unmount());
  request.mockReset();
});

test('editing the main account sends only what changed, and it cannot be deleted', async () => {
  respond({'GET /bank-accounts': {data: [account]}, 'PATCH /bank-accounts/a1': {}});
  await render(<BankAccountScreen />);

  expect(texts()).toEqual(expect.arrayContaining(['XXXXXX9012', 'SBIN0001234', 'मुख्य खाता']));
  const trash = renderer.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'हटाएं')!;
  expect(trash.props.disabled).toBe(true);

  await press('बदलें');
  await type('खाताधारक का नाम', 'Meera Devi');
  await press('बदलाव सेव करें');

  const patch = request.mock.calls.map(([options]) => options).find(options => options.method === 'PATCH');
  expect(patch.data).toEqual({accountHolderName: 'Meera Devi'});
});

test('an account without a required field is reported, not shown as an empty list', async () => {
  respond({'GET /bank-accounts': {data: [{...account, maskedAccountNumber: undefined}]}});
  await render(<BankAccountScreen />);

  expect(texts()).toContain('सर्वर से गलत डेटा मिला (accounts[0].maskedAccountNumber)।');
  expect(texts()).not.toContain('अभी कोई बैंक खाता नहीं है');
});

test('a referral is sent only after the friend has given permission', async () => {
  respond({
    'GET /referrals/program': {
      data: {
        currency: 'INR',
        maxBonus: 1000,
        minimumWorkMonths: 1,
        steps: ['नाम और नंबर भेजें'],
        terms: ['नियम'],
        faq: [{question: 'कब?', answer: 'जांच के बाद'}],
      },
    },
    'GET /referrals/history': {data: [], meta: {total: 0, hasMore: false}},
    'POST /referrals': {},
  });
  await render(<ReferEarnScreen />);

  await press('अपनी सहेली के साथ शेयर करें');
  await type('सहेली का नाम', 'Sunita');
  await type('सहेली का मोबाइल नंबर', '9000000001');
  expect(button('सबमिट करें').props.disabled).toBe(true);
  await press('अनुमति');
  await press('सबमिट करें');

  const post = request.mock.calls.map(([options]) => options).find(options => options.method === 'POST');
  expect(post.data).toEqual({name: 'Sunita', mobile: '9000000001'});
  expect(texts()).toContain('रेफरल सफल!');
});
