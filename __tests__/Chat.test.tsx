import React from 'react';
import {Linking} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ChatScreen} from '../src/screens/chat/ChatScreen';
import {config3} from '../src/constants/config';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn()};
const mockProfile = {vendorName: 'Asha Devi', vendorMobile: '9876543210', termsAccepted: true};

jest.mock('react-native-webview', () => ({WebView: 'WebView'}));
jest.mock('react-native-config', () => ({}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0})}));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => mockProfile,
}));
jest.mock('../src/components/EmptyState', () => ({EmptyState: 'EmptyState'}));
jest.mock('../src/components/Button', () => ({Button: 'Button'}));

async function renderWebView(vendorName = 'Asha Devi', termsAccepted = true) {
  mockProfile.vendorName = vendorName;
  mockProfile.termsAccepted = termsAccepted;
  let screen!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    screen = ReactTestRenderer.create(<ChatScreen />);
  });
  return screen.root.findByType('WebView' as unknown as React.ElementType).props;
}

/** Runs the injected page script against a stand-in browser. */
function runInPage(script: string, stored: Record<string, string>, contact?: object) {
  const storage = Object.create(null, {
    getItem: {value: (key: string) => storage[key] ?? null},
    setItem: {value: (key: string, value: string) => Object.assign(storage, {[key]: value})},
    removeItem: {value: (key: string) => delete storage[key]},
  });
  Object.entries(stored).forEach(([key, value]) => storage.setItem(key, value));
  const location = {href: config3.CHAT_URL, reload: jest.fn()};
  const page = {body: {}, querySelector: (selector: string) => selector === 'form input[type="tel"][required]' ? contact : null};
  // eslint-disable-next-line no-new-func
  const run = new Function('localStorage', 'location', 'window', 'document', 'MutationObserver', 'HTMLInputElement', 'Event', script);
  run(storage, location, {addEventListener: jest.fn()}, page, function () {
    return {observe: jest.fn()};
  }, Input, class {});
  return {storage, location};
}

class Input {
  private text = '';
  get value() { return this.text; }
  set value(text: string) { this.text = text; }
  validity = {valid: true};
  dispatchEvent = jest.fn();
  parentElement: {parentElement: object; style: {display: string}};
  constructor(public form: object) {
    this.parentElement = {parentElement: form, style: {display: 'flex'}};
  }
}

test.each([
  {name: 'Asha Devi', accepted: true},
  {name: 'Asha Devi', accepted: false},
  {name: '', accepted: true},
])('first chat keeps the selected message editable for %j', async ({name: vendorName, accepted}) => {
  const {injectedJavaScript} = await renderWebView(vendorName, accepted);
  const terms = {checked: false, click: jest.fn(() => { terms.checked = true; })};
  const label = {style: {display: 'flex'}, querySelector: () => terms};
  const message = {value: 'मुझे मालिश का काम चाहिए', readOnly: false};
  const submit = {textContent: 'चैट शुरू करें →', click: jest.fn()};
  const fields = new Map<string, object>([
    ['textarea', message],
    ['button[type="submit"]', submit],
    ['label a[href="https://momkidcare.com/terms"]', {closest: () => label}],
  ]);
  const form = {querySelector: (key: string) => fields.get(key), addEventListener: jest.fn(), requestSubmit: jest.fn()};
  const name = new Input(form);
  const phone = new Input(form);
  fields.set('input[type="text"][required]', name);
  runInPage(injectedJavaScript, {}, phone);
  expect([name.value, phone.value]).toEqual([mockProfile.vendorName, mockProfile.vendorMobile]);
  expect(name.parentElement.style.display).toBe(vendorName ? 'none' : 'flex');
  expect(phone.parentElement.style.display).toBe(vendorName ? 'none' : 'flex');
  const reuseTerms = !!vendorName && accepted;
  expect(terms.checked).toBe(reuseTerms);
  expect(label.style.display).toBe(reuseTerms ? 'none' : 'flex');
  expect(message).toMatchObject({value: 'मुझे मालिश का काम चाहिए', readOnly: false});
  expect(submit.textContent).toBe(vendorName ? 'संदेश भेजें' : 'चैट शुरू करें →');
  expect(submit.click).not.toHaveBeenCalled();
  expect(form.requestSubmit).not.toHaveBeenCalled();
});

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
