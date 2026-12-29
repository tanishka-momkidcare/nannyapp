import React from 'react';
import {Alert, Image, Linking, StatusBar, Text, TouchableOpacity} from 'react-native';
import {OFFICE} from '../src/content/about';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {captureRef} from 'react-native-view-shot';
import Axios from '../src/services/Axios';
import {saveBase64} from '../src/services/savePassbook';
import {IDCardScreen} from '../src/screens/idcard/IDCardScreen';

let mockFocused = true;
const mockNavigate = jest.fn();
let mockVendor: string | null = 'vendor1';
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({goBack: jest.fn(), navigate: mockNavigate}),
  useIsFocused: () => mockFocused,
}));
jest.mock('../src/constants/config', () => ({config1: {API_HOST: 'https://example.test'}}));
jest.mock('../src/services/Axios', () => ({request: jest.fn()}));
jest.mock('react-native-view-shot', () => ({captureRef: jest.fn()}));
jest.mock('../src/services/savePassbook', () => ({saveBase64: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({top: 24, bottom: 0, left: 0, right: 0}),
}));
jest.mock('../src/context', () => ({
  useTheme: () => ({colors: {}, isDark: false}),
  useAuth: () => ({vendorId: mockVendor, isLoggedIn: !!mockVendor}),
}));
jest.mock('../src/assets/mkcLogoWhite.svg', () => () => null);
jest.mock('../src/assets/icons/idCardTab.svg', () => () => null);
jest.mock('../src/assets/icons/phone.svg', () => () => null);
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));
jest.mock('../src/assets/images/LoginScreenBottomIcon', () => ({LoginScreenBottomIcon: () => null}));

const card = {
  mkcId: 'MKC/BD/UNK/ABCDEF12AB34', name: 'Example Vendor', age: 32, mobile: '0900000000',
  category: 'Available', address: 'Vendor address', email: null, profileImage: null,
  services: ['Nanny', 'Japa'], serviceStartDate: null,
};
const client = {
  name: 'Client name', mobile: '9000000001', address: 'Client address', service: null,
  serviceType: '10 Hrs', startDate: '2026-12-01', endDate: '2026-12-31', tenure: '1 month',
};
const shift = {startTime: '2026-12-28T03:30:00.000Z', endTime: '2026-12-28T13:30:00.000Z'};
const data = {card, currentClient: null, currentShift: null};
const request = jest.mocked(Axios.request);
const respond = (body: unknown) => request.mockResolvedValueOnce({data: {success: true, data: body}});
const fail = (status: number) => request.mockRejectedValueOnce({isAxiosError: true, response: {status, data: {message: 'Failed'}}});
let renderer: ReactTestRenderer.ReactTestRenderer;
const render = () => act(async () => {
  renderer = ReactTestRenderer.create(<IDCardScreen />);
});
const update = () => act(async () => renderer.update(<IDCardScreen />));
const texts = (root = renderer.root) => root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
const download = () => renderer.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Download Digital ID');

afterEach(async () => {
  await act(async () => renderer.unmount());
  mockFocused = true;
  mockVendor = 'vendor1';
  jest.restoreAllMocks();
  request.mockReset();
});

test('only focus issues the bodyless GET and each reopen checks eligibility again', async () => {
  mockFocused = false;
  await render();
  expect(request).not.toHaveBeenCalled();
  for (let i = 0; i < 2; i++) {
    respond(data);
    mockFocused = true;
    await update();
    expect(texts()).toEqual(expect.arrayContaining([`Vendor Id : ${card.mkcId}`, '0900000000', 'Nanny, Japa', 'Available', '—']));
    expect(texts()).not.toContain('आईडी कार्ड');
    expect(texts()).not.toContain('Current Client');
    mockFocused = false;
    await update();
  }
  expect(request.mock.calls[0][0]).toMatchObject({url: 'https://example.test/api/v1/vendor/id-card', method: 'GET'});
  expect(request.mock.calls[0][0]).not.toHaveProperty('data');
  expect(request.mock.calls[0][0]).not.toHaveProperty('params');
  fail(403);
  mockFocused = true;
  await update();
  expect(request).toHaveBeenCalledTimes(3);
  expect(texts()).toContain('आईडी कार्ड अभी उपलब्ध नहीं है');
  expect(renderer.root.findByType(StatusBar).props.backgroundColor).toBe('transparent');
  expect(texts().join(' ')).toContain('Momkidcare के साथ आपकी ऑनबोर्डिंग पूरी होने के बाद');
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const buttons = renderer.root.findAllByType(TouchableOpacity);
  const chat = buttons.find(node => texts(node).includes('चैट करें'))!;
  const phone = buttons.find(node => texts(node).includes('कॉल करें'))!;
  expect(phone.props.disabled).toBe(false);
  await act(async () => chat.props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('Chat');
  await act(async () => phone.props.onPress());
  expect(open).toHaveBeenCalledWith(OFFICE.phone);
  expect(texts()).not.toContain(card.name);
  expect(download()).toBeUndefined();
});

test('client expands locally without a shift', async () => {
  respond({...data, currentClient: client});
  await render();
  expect(texts()).not.toContain('10 Hrs');
  const more = renderer.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityState?.expanded === false)!;
  await act(async () => more.props.onPress());
  expect(texts()).toEqual(expect.arrayContaining(['01 Dec 2026 - 31 Dec 2026', '10 Hrs', '1 month']));
  expect(texts()).not.toContain('ड्यूटी का समय (IST)');
  expect(request).toHaveBeenCalledTimes(1);
});

test('shift times are in India time and do not imply a client', async () => {
  respond({...data, currentShift: shift});
  await render();
  expect(texts()).toContain('09:00 AM - 07:00 PM');
  expect(texts()).not.toContain('Current Client');
});

test('a failed photo waits for placeholder layout and only the vendor card is exported', async () => {
  respond({card: {...card, profileImage: 'https://example.test/photo'}, currentClient: client, currentShift: shift});
  await render();
  const area = renderer.root.findByProps({testID: 'digital-id-export'});
  expect(texts(area)).toContain('Vendor address');
  expect(texts(area).join(' ')).not.toMatch(/Client|9000000001|09:00 AM/);
  const [banner, photo] = area.findAllByType(Image);
  await act(async () => {
    banner.props.onLoadEnd();
    photo.props.onError();
  });
  expect(download()?.props.disabled).toBe(true);
  await act(async () => area.findAllByType(Text).find(node => node.props.children === 'E')!.props.onLayout());
  expect(download()?.props.disabled).toBe(false);
  jest.mocked(captureRef).mockResolvedValue('encoded');
  jest.mocked(saveBase64).mockResolvedValue('saved');
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await act(async () => download()!.props.onPress());
  const [captured, options] = jest.mocked(captureRef).mock.calls[0];
  expect(Object.is(captured, area.instance)).toBe(true);
  expect(options).toEqual({format: 'png', result: 'base64'});
  expect(saveBase64).toHaveBeenCalledWith('encoded', expect.stringMatching(/\.png$/), 'image/png');
});

test('switching vendors clears the old card, and logout removes the screen', async () => {
  respond(data);
  await render();
  mockVendor = 'vendor2';
  fail(404);
  await update();
  expect(texts()).not.toContain(card.name);
  expect(texts()).toContain('सहायता के लिए कॉल करें');
  mockVendor = null;
  await update();
  expect(renderer.toJSON()).toBeNull();
});

test('a rate limit also blocks retries by switching tabs', async () => {
  fail(429);
  await render();
  expect(texts()).toContain('थोड़ा इंतज़ार करें');
  mockFocused = false;
  await update();
  mockFocused = true;
  await update();
  expect(request).toHaveBeenCalledTimes(1);
  expect(download()).toBeUndefined();
});

test.each([null, {}, {card: null}, {card: {mkcId: '  '}}])('an unissued card shows a waiting state for %j', async body => {
  respond(body);
  await render();
  expect(texts()).toContain('आपका डिजिटल आईडी कार्ड अभी नहीं बना है।');
  expect(download()).toBeUndefined();
});

test('server failures offer a retry without claiming the ID was not generated', async () => {
  fail(503);
  await render();
  expect(texts()).toContain('दोबारा कोशिश करें');
  expect(texts()).not.toContain('आपका डिजिटल आईडी कार्ड अभी नहीं बना है।');
  expect(download()).toBeUndefined();
});

test('a missing issued ID is never synthesized and a retry loads the corrected data', async () => {
  respond({...data, card: {...card, mkcId: null}});
  await render();
  expect(download()).toBeUndefined();
  expect(texts()).toContain('आपका डिजिटल आईडी कार्ड अभी नहीं बना है।');
  expect(renderer.root.findByType(StatusBar).props.translucent).toBe(true);
  respond({...data, card: {...card, serviceStartDate: '2026-01-01'}});
  const retry = renderer.root.findAllByType(TouchableOpacity).find(node => texts(node).includes('दोबारा कोशिश करें'))!;
  await act(async () => retry.props.onPress());
  expect(texts()).toContain('01/01/2026');
  expect(renderer.root.findAllByType(StatusBar)).toHaveLength(0);
});
