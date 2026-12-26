import React from 'react';
import {Linking} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ChatScreen} from '../src/screens/chat/ChatScreen';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn()};

jest.mock('react-native-webview', () => ({WebView: 'WebView'}));
jest.mock('react-native-config', () => ({}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0})}));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({vendorName: 'Asha Devi', vendorMobile: '9876543210'}),
}));
jest.mock('../src/components/EmptyState', () => ({EmptyState: 'EmptyState'}));
jest.mock('../src/components/Button', () => ({Button: 'Button'}));

async function renderWebView() {
  let screen!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    screen = ReactTestRenderer.create(<ChatScreen />);
  });
  return screen.root.findByType('WebView' as unknown as React.ElementType).props;
}

/** Runs the injected page script against a stand-in browser. */
function runInPage(script: string, stored: Record<string, string>) {
  const storage = Object.create(null, {
    getItem: {value: (key: string) => storage[key] ?? null},
    setItem: {value: (key: string, value: string) => Object.assign(storage, {[key]: value})},
    removeItem: {value: (key: string) => delete storage[key]},
  });
  Object.entries(stored).forEach(([key, value]) => storage.setItem(key, value));
  const location = {reload: jest.fn()};
  // eslint-disable-next-line no-new-func
  const run = new Function('localStorage', 'location', 'window', 'document', 'MutationObserver', script);
  run(storage, location, {addEventListener: jest.fn()}, {body: {}, querySelector: () => null}, function () {
    return {observe: jest.fn()};
  });
  return {storage, location};
}

test("another nanny's saved chat is wiped before it can be shown", async () => {
  const {injectedJavaScript} = await renderWebView();

  const other = runInPage(injectedJavaScript, {mkc_app_owner: '9000000000', mkc_chatId_k: 'chat-1'});
  expect(Object.keys(other.storage)).toEqual(['mkc_app_owner']);
  expect(other.location.reload).toHaveBeenCalled();

  const same = runInPage(injectedJavaScript, {mkc_app_owner: '9876543210', mkc_chatId_k: 'chat-1'});
  expect(same.storage.mkc_chatId_k).toBe('chat-1');
  expect(same.location.reload).not.toHaveBeenCalled();
});

test('the back button, call button and links are handled by the app', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const web = await renderWebView();
  const send = (data: object) => web.onMessage({nativeEvent: {data: JSON.stringify(data)}});

  send({type: 'MKC_APP_BACK'});
  expect(mockNavigation.goBack).toHaveBeenCalled();
  send({type: 'MKC_PHONE_CALL', number: '+911234567890'});
  expect(open).toHaveBeenLastCalledWith('tel:+911234567890');

  expect(web.onShouldStartLoadWithRequest({url: 'https://vms.momkidcare.com/widget-chat?x=1'})).toBe(true);
  expect(web.onShouldStartLoadWithRequest({url: 'https://momkidcare.com/terms'})).toBe(false);
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Terms');
});
