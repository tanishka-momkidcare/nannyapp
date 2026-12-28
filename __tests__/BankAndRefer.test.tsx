import React from 'react';
import {Alert, Linking, Switch, Text, TextInput, TouchableOpacity} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import Axios from '../src/services/Axios';
import {pickProofFile} from '../src/services/pickProofFile';
import {config} from '../src/constants/config';
import {BankAccountScreen} from '../src/screens/profile/BankAccountScreen';
import {ReferEarnScreen} from '../src/screens/profile/ReferEarnScreen';
import {InsuranceScreen} from '../src/screens/about/InsuranceScreen';
import {EarningsScreen} from '../src/screens/profile/EarningsScreen';

jest.mock('../src/services/Axios', () => ({request: jest.fn()}));
jest.mock('../src/services/pickProofFile', () => ({pickProofFile: jest.fn()}));
jest.mock('../src/services/savePassbook', () => ({savePassbook: jest.fn()}));
jest.mock('react-native-config', () => ({}));
jest.mock('../src/constants/config', () => ({config: {API_HOST: 'https://vendor.test'}}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({goBack: jest.fn(), popTo: jest.fn()}),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('react-native-vector-icons/Ionicons', () => () => null);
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
  accountNumber: '0012349012',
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
    data: {success: true, ...(routes[`${method} ${url.split('/api/v1/vendor')[1]}`] as object)},
  }));
}
const render = (screen: React.ReactElement) => act(async () => void (renderer = ReactTestRenderer.create(screen)));
const texts = () => renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
const button = (label: string) =>
  renderer.root
    .findAllByType(TouchableOpacity)
    .find(node => node.findAllByType(Text).some(text => [text.props.children].flat().join('').includes(label)))!;
const press = (label: string) => act(async () => button(label).props.onPress());
const switches = () => renderer.root.findAllByType(Switch);
const switchPriority = (index = 0) => act(async () => {
  const toggle = switches()[index];
  await toggle.props.onValueChange(!toggle.props.value);
});
const type = (label: string, value: string) =>
  act(async () =>
    renderer.root
      .findAllByType(TextInput)
      .find(input => input.props.accessibilityLabel === label)!
      .props.onChangeText(value),
  );

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find(item => item.text === 'पुष्टि करें')?.onPress?.();
  });
});

afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => renderer.unmount());
  config.API_HOST = 'https://vendor.test';
  request.mockReset();
});

test('bank deletion shows a temporary toast only after confirmation', async () => {
  respond({'GET /bank-accounts': {data: [{...account, isPrimary: false}]}});
  await render(<BankAccountScreen />);
  await press('हटाएं');
  expect(texts()).not.toContain('बैंक खाता हटा दिया गया');
  respond({'DELETE /bank-accounts/a1': {}, 'GET /bank-accounts': {data: []}});
  await press('पक्का?');
  expect(texts()).toContain('बैंक खाता हटा दिया गया');
  await act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 3100)); });
  expect(texts()).not.toContain('बैंक खाता हटा दिया गया');
  expect(texts()).toContain('अभी कोई बैंक खाता नहीं है');
}, 10000);

test('primary deletion requires confirmation and preserves the account if refused', async () => {
  respond({'GET /bank-accounts': {data: [account]}, 'DELETE /bank-accounts/a1': {success: false, message: 'Primary account protected'}});
  await render(<BankAccountScreen />);
  expect(button('हटाएं').props.disabled).toBe(false);
  await press('हटाएं');
  expect(request).toHaveBeenCalledTimes(1);
  await press('पक्का?');
  expect(texts()).toContain('Primary account protected');
  expect(texts()).toContain('मुख्य खाता');
  expect(texts()).not.toContain('बैंक खाता हटा दिया गया');
});

test('editing the main account sends only what changed', async () => {
  respond({'GET /bank-accounts': {data: [account]}, 'PATCH /bank-accounts/a1': {}});
  await render(<BankAccountScreen />);

  expect(texts()).toEqual(expect.arrayContaining(['xxxx', 'SBIN0001234', 'मुख्य खाता']));

  await press('बदलें');
  await type('खाताधारक का नाम', 'Meera Devi');
  await press('बदलाव सेव करें');

  const patch = request.mock.calls.map(([options]) => options).find(options => options.method === 'PATCH');
  expect(patch.data).toEqual({accountHolderName: 'Meera Devi'});
});

test('bank cards show bank details, proof actions and the two-account limit', async () => {
  const proof = {id: 'p1', fileName: 'proof.pdf', fileType: 'application/pdf', size: 1024, uploadedAt: '2026-01-01'};
  respond({'GET /bank-accounts': {data: [
    {...account, id: 'a2', bankName: 'First Bank', isPrimary: false},
    {...account, bankName: 'Demo Bank', branch: 'Noida', passbook: [proof]},
  ]}});
  await render(<BankAccountScreen />);
  expect(texts()).toEqual(expect.arrayContaining(['Demo Bank', 'Noida', '2/2 खाते जोड़े गए', 'प्रूफ फ़ाइल']));
  expect(switches().map(toggle => toggle.props.value)).toEqual([true, false]);
  expect(texts()).toContain('First Bank');
  expect(texts().indexOf('Demo Bank')).toBeLessThan(texts().indexOf('मुख्य खाता'));
  expect(texts().indexOf('मुख्य खाता')).toBeLessThan(texts().indexOf('First Bank'));
  expect(button('नया खाता').props.disabled).toBe(true);
  await press('प्रूफ जोड़ें');
  expect(texts()).toContain('बदलाव सेव करें');
});

test('earnings masks the primary bank and filters without inventing payment amounts', async () => {
  respond({'GET /bank-accounts': {data: [account]}});
  await render(<EarningsScreen />);
  expect(texts().join(' ')).toContain('xxxx9012');
  expect(texts().join(' ')).not.toMatch(/0012349012|₹/);
  const months = renderer.root.findAllByType(TouchableOpacity).filter(node => / \d{4}$/.test(node.props.accessibilityLabel));
  expect(months).toHaveLength(6);
  await act(async () => months[0].props.onPress());
  expect(texts()).toContain(months[0].props.accessibilityLabel);
  await press('रेफरल बोनस');
  expect(button('रेफरल बोनस').props.accessibilityState.selected).toBe(true);
  await press('पूरा हिसाब देखें');
  expect(button('सभी').props.accessibilityState.selected).toBe(true);
  expect(texts()).not.toContain(months[0].props.accessibilityLabel);
  expect(request).toHaveBeenCalledTimes(1);
});

test('insurance opens its own terms and routes claims directly to the insurer', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await render(<InsuranceScreen />);
  await press('Customer Helpline');
  expect(open).toHaveBeenCalledWith('tel:+917400422200');
  await press('WhatsApp Support');
  expect(open).toHaveBeenCalledWith('https://wa.me/917400422200');
  await press('Email');
  expect(open).toHaveBeenCalledWith('mailto:healthcare@indusindinsurance.com');
  await press('* बीमा नियम और शर्तें पढ़ें (T&C Apply)');
  expect(texts()).toContain('Insurance T&C');
  expect(texts()).not.toContain('Refer & Earn Terms');
});

test('cancelling explains the change and leaves both priorities untouched without a write', async () => {
  respond({'GET /bank-accounts': {data: [account, {...account, id: 'a2', isPrimary: false}]}});
  await render(<BankAccountScreen />);
  jest.mocked(Alert.alert).mockImplementation((_title, _message, buttons) => {
    buttons?.find(item => item.style === 'cancel')?.onPress?.();
  });
  await switchPriority(1);
  expect(jest.mocked(Alert.alert).mock.calls[0][1]).toContain('मौजूदा मुख्य खाता दूसरा हो जाएगा');
  await switchPriority();
  expect(jest.mocked(Alert.alert).mock.calls[1][1]).toContain('कोई मुख्य खाता नहीं रहेगा');
  expect(request).toHaveBeenCalledTimes(1);
  expect(switches().map(toggle => toggle.props.value)).toEqual([true, false]);
});

test('a primary can become secondary without promoting the first list item', async () => {
  const secondary = {...account, isPrimary: false};
  respond({'GET /bank-accounts': {data: [account]}});
  await render(<BankAccountScreen />);
  respond({'PATCH /bank-accounts/a1/toggle-primary': {data: [secondary]}});
  const demote = switches()[0].props.onValueChange;
  await act(async () => { await Promise.all([demote(), demote()]); });
  expect(texts()).toContain('अभी कोई मुख्य खाता नहीं है।');
  expect(texts()).not.toContain('मुख्य खाता');
  expect(button('नया खाता').props.disabled).toBe(false);
  await press('बदलें');
  await press('मुख्य (Primary)');
  respond({'PATCH /bank-accounts/a1/toggle-primary': {data: [account]}});
  await press('बदलाव सेव करें');
  expect(texts()).toContain('मुख्य खाता');
  const toggles = request.mock.calls.filter(([options]) => options.url.endsWith('/a1/toggle-primary'));
  expect(toggles).toHaveLength(2);
  for (const [options] of toggles) expect(options).not.toHaveProperty('data');
});

test('a pending primary stays selected without claiming verification or active payments', async () => {
  const pending = {...account, status: 'Pending Approval', requestedPrimary: false, rejectionReason: null};
  respond({'GET /bank-accounts': {data: [pending]}});
  await render(<BankAccountScreen />);
  expect(texts()).toEqual(expect.arrayContaining(['मुख्य खाता', 'बैंक खाते की जांच हो रही है']));
  expect(switches()[0].props.value).toBe(true);
  expect(texts()).not.toContain('आपको हमारी हर पेमेंट इसी खाते में की जाएगी।');
  await press('बदलें');
  expect(button('मुख्य (Primary)').props.accessibilityState.checked).toBe(true);
  await press('दूसरा (Secondary)');
  respond({'PATCH /bank-accounts/a1/toggle-primary': {data: [{...pending, isPrimary: false}]}});
  await press('बदलाव सेव करें');
  expect(texts()).toContain('अभी कोई मुख्य खाता नहीं है।');
});

test('a pending account promoted immediately shows primary, not a request', async () => {
  const pending = {...account, status: 'Pending Approval', isPrimary: false, requestedPrimary: false};
  respond({'GET /bank-accounts': {data: [pending]}});
  await render(<BankAccountScreen />);
  respond({'PATCH /bank-accounts/a1/toggle-primary': {data: [{...pending, isPrimary: true}]}});
  await switchPriority();
  expect(jest.mocked(Alert.alert).mock.calls[0][1]).not.toMatch(/अनुरोध|मंज़ूरी/);
  expect(texts()).toEqual(expect.arrayContaining(['यह खाता अब मुख्य है।', 'मुख्य खाता', 'बैंक खाते की जांच हो रही है']));
  expect(texts().join(' ')).not.toContain('अनुरोध');
});

test('a legacy request flag never selects a secondary or changes the promotion action', async () => {
  const pending = {...account, id: 'a2', status: 'Pending Approval', isPrimary: false, requestedPrimary: true};
  respond({'GET /bank-accounts': {data: [account, pending]}});
  await render(<BankAccountScreen />);
  expect(switches().map(toggle => toggle.props.value)).toEqual([true, false]);
  respond({'PATCH /bank-accounts/a2/toggle-primary': {data: [{...account, isPrimary: false}, {...pending, isPrimary: true}]}});
  await switchPriority(1);
  expect(jest.mocked(Alert.alert).mock.calls[0][1]).toContain('मौजूदा मुख्य खाता दूसरा हो जाएगा');
  expect(texts()).toContain('यह खाता अब मुख्य है।');
});

test('rejection shows the reason and a new proof resubmits the same account', async () => {
  const rejected = {...account, status: 'Rejected', rejectionReason: 'Unreadable', isPrimary: false, requestedPrimary: false};
  respond({'GET /bank-accounts': {data: [rejected]}});
  await render(<BankAccountScreen />);
  expect(texts()).toContain('कारण: Unreadable');
  expect(switches()).toHaveLength(0);
  await press('बदलें');
  jest.mocked(pickProofFile).mockResolvedValueOnce({name: 'proof.pdf', uri: 'file:///proof.pdf', size: 1024, type: 'application/pdf'});
  respond({'POST /bank-accounts/a1/passbook': {}, 'GET /bank-accounts': {data: [
    {...rejected, status: 'Pending Approval', rejectionReason: null},
  ]}});
  await press('चेक या पासबुक अपलोड करें');
  expect(request.mock.calls[1][0].url).toMatch(/a1\/passbook$/);
  await press('रद्द करें');
  expect(texts()).toContain('बैंक खाते की जांच हो रही है');
  expect(texts()).not.toContain('कारण: Unreadable');
});

test('an uncertain preference write refreshes instead of repeating the change', async () => {
  respond({'GET /bank-accounts': {data: [account]}});
  await render(<BankAccountScreen />);
  request.mockRejectedValueOnce(new Error('Unconfirmed write'));
  respond({'GET /bank-accounts': {data: [{...account, isPrimary: false}]}});
  await switchPriority();
  expect(request.mock.calls.map(([options]) => options.method ?? 'GET')).toEqual(['GET', 'PATCH', 'GET']);
  expect(texts()).toContain('अभी कोई मुख्य खाता नहीं है।');
});

test('development can load accounts from the configured HTTP host', async () => {
  config.API_HOST = 'http://192.168.1.35:3000';
  respond({'GET /bank-accounts': {data: [account]}});
  await render(<BankAccountScreen />);
  expect(request.mock.calls[0][0].url).toBe('http://192.168.1.35:3000/api/v1/vendor/bank-accounts');
  expect(texts()).toContain('xxxx');
});

test('release builds do not request bank data over HTTP', async () => {
  config.API_HOST = 'http://vendor.test';
  const originalDev = __DEV__;
  try {
    Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
    await render(<BankAccountScreen />);
    expect(request).not.toHaveBeenCalled();
    expect(texts()).toContain('बैंक सेवाओं के लिए सुरक्षित HTTPS कनेक्शन ज़रूरी है।');
  } finally {
    Object.defineProperty(globalThis, '__DEV__', {value: originalDev, configurable: true});
  }
});

test('adding a bank sends the VMS name and explicit secondary choice as multipart fields', async () => {
  respond({'GET /bank-accounts': {data: []}, 'POST /bank-accounts': {}});
  jest.mocked(pickProofFile).mockResolvedValueOnce({name: 'proof.pdf', uri: 'file:///proof.pdf', size: 120, type: 'application/pdf'});
  await render(<BankAccountScreen />);
  await press('बैंक खाता जोड़ें');
  await press('दूसरा (Secondary)');
  await type('खाताधारक का नाम', 'Meera');
  await press('बहन');
  await type('खाता संख्या', '0012349012');
  await type('IFSC कोड', 'SBIN0001234');
  await type('बैंक का नाम (Optional)', 'Demo Bank');
  await press('चेक या पासबुक अपलोड करें');
  await press('बैंक डिटेल्स सेव करें');
  expect(texts()).toContain('बैंक खाता जोड़ने का अनुरोध भेज दिया गया है।');
  const form = request.mock.calls.find(([options]) => options.method === 'POST')?.[0].data;
  expect(form.getAll('bankName')).toEqual(['Demo Bank']);
  expect(form.getAll('accountHolderRelation')).toEqual(['Sister']);
  expect(form.getAll('setAsPrimary')).toEqual(['false']);
});

test('an edit can change details and priority in one request', async () => {
  respond({'GET /bank-accounts': {data: [account]}, 'PATCH /bank-accounts/a1': {}});
  await render(<BankAccountScreen />);
  await press('बदलें');
  await press('दूसरा (Secondary)');
  await type('खाताधारक का नाम', 'Meera Devi');
  await type('बैंक का नाम (Optional)', ' Demo Bank ');
  await press('बदलाव सेव करें');
  expect(request.mock.calls.find(([options]) => options.method === 'PATCH')?.[0].data)
    .toEqual({accountHolderName: 'Meera Devi', bankName: 'Demo Bank', setAsPrimary: false});
});

test('a masked-only pending account displays its mask without reveal and never submits it on edit', async () => {
  const pending = {...account, accountNumber: undefined, maskedAccountNumber: '****************9012',
    bankName: '', status: 'Pending Approval', isPrimary: false, requestedPrimary: true};
  respond({'GET /bank-accounts': {data: [pending]}, 'PATCH /bank-accounts/a1': {}});
  await render(<BankAccountScreen />);
  expect(texts()).toContain('xxxx');
  expect(texts().join(' ')).not.toContain('अनुरोध');
  expect(renderer.root.findAllByProps({accessibilityLabel: 'पूरी खाता संख्या दिखाएं'})).toHaveLength(0);
  await press('बदलें');
  const input = renderer.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'खाता संख्या');
  expect(input?.props).toMatchObject({placeholder: 'xxxx9012', value: ''});
  await type('बैंक का नाम (Optional)', 'Demo Bank');
  await press('बदलाव सेव करें');
  expect(request.mock.calls[1][0].data).toEqual({bankName: 'Demo Bank'});
});

test('the eye reveals and hides the number locally without another request', async () => {
  respond({'GET /bank-accounts': {data: [account]}});
  await render(<BankAccountScreen />);
  const eye = (label: string) => renderer.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label)!;
  expect(texts()).not.toContain('0012349012');
  await act(async () => eye('पूरी खाता संख्या दिखाएं').props.onPress());
  expect(texts()).toContain('0012349012');
  await act(async () => eye('खाता संख्या छिपाएं').props.onPress());
  expect(texts()).not.toContain('0012349012');
  expect(texts()).toContain('xxxx');
  expect(request).toHaveBeenCalledTimes(1);
});

test.each([undefined, 'XXXXXX9012'])('rejects an unavailable full account number: %s', async accountNumber => {
  respond({'GET /bank-accounts': {data: [{...account, accountNumber}]}});
  await render(<BankAccountScreen />);

  expect(texts()).toContain('सर्वर से गलत डेटा मिला (accounts[0].accountNumber)।');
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
