import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {WebView, type WebViewMessageEvent} from 'react-native-webview';
import {Button} from '../../components/Button';
import {EmptyState} from '../../components/EmptyState';
import {useAuth} from '../../context/AuthContext';
import {Spacing, Typography, scaleFont} from '../../constants';
import {config3} from '../../constants/config';
import type {AppStackParamList} from '../../navigation/types';

// The top colour of the chatbot's header, carried up behind the status bar.
const CHAT_BLUE = '#035BFC';

/**
 * The widget owns topic selection, message editing and submission. Only its
 * first-contact form needs the signed-in profile and confirmed app terms.
 */
function pageScript(name: string, mobile: string, termsAccepted: boolean) {
  return `(function () {
  if (location.href !== ${JSON.stringify(config3.CHAT_URL)}) return;
  var owner = ${JSON.stringify(mobile)};
  var profileName = ${JSON.stringify(name.trim())};
  var phone = owner.trim().replace(/^\\+91\\s*/, '');
  var saved = localStorage.getItem('mkc_app_owner');
  if (saved !== owner) {
    // Never show one nanny's chat to the next person who logs in on this phone.
    Object.keys(localStorage).forEach(function (key) {
      if (key.indexOf('mkc_') === 0) localStorage.removeItem(key);
    });
    localStorage.setItem('mkc_app_owner', owner);
    if (saved) { location.reload(); return; }
  }
  function tell(data) { window.ReactNativeWebView.postMessage(JSON.stringify(data)); }
  window.addEventListener('message', function (event) {
    if (event.data && event.data.type === 'MKC_PHONE_CALL') tell(event.data);
  });
  var prepared = new WeakSet();
  function fill(input, value) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', {bubbles: true}));
  }
  function prepareMessage() {
    var mobileInput = document.querySelector('form input[type="tel"][required]');
    var form = mobileInput && mobileInput.form;
    if (!form || prepared.has(form)) return;
    var nameInput = form.querySelector('input[type="text"][required]');
    var message = form.querySelector('textarea');
    var submit = form.querySelector('button[type="submit"]');
    if (!nameInput || !message || !submit) return;
    var nameRow = nameInput.parentElement;
    var phoneRow = mobileInput.parentElement;
    if (nameRow.parentElement !== form || phoneRow.parentElement !== form) return;
    prepared.add(form);
    var validPhone = /^\\d{10}$/.test(phone);
    if (profileName) fill(nameInput, profileName);
    if (validPhone) fill(mobileInput, phone);
    if (!profileName || !validPhone) return;
    if (nameInput.value !== profileName || mobileInput.value !== phone ||
        !nameInput.validity.valid || !mobileInput.validity.valid) return;

    var termsLink = form.querySelector('label a[href="https://momkidcare.com/terms"]');
    var label = termsLink && termsLink.closest('label');
    var terms = label && label.querySelector('input[type="checkbox"]');
    if (${termsAccepted === true} && terms && !terms.disabled) {
      if (!terms.checked) terms.click();
      if (terms.checked) label.style.display = 'none';
    }

    nameRow.style.display = 'none';
    phoneRow.style.display = 'none';
    var intro = form.previousElementSibling;
    if (intro && intro.textContent.includes('कृपया अपना परिचय दें')) {
      intro.textContent = 'यह संदेश आपके नाम और मोबाइल नंबर के साथ भेजा जाएगा।';
    }
    message.required = true;
    if (submit.textContent.trim() === 'चैट शुरू करें →') submit.textContent = 'संदेश भेजें';
    form.addEventListener('invalid', function (event) {
      if (event.target === nameInput || event.target === mobileInput) {
        nameRow.style.display = '';
        phoneRow.style.display = '';
      }
    }, true);
  }
  function update() {
    var header = document.querySelector('[data-mkc-header]');
    if (header && !header.querySelector('#mkc-back')) {
      var back = document.createElement('button');
      back.id = 'mkc-back';
      back.setAttribute('aria-label', 'वापस');
      back.style.cssText = 'background:none;border:0;padding:8px 4px 8px 0;flex-shrink:0;display:flex';
      back.innerHTML = '<svg width="14" height="18" viewBox="0 0 14 16" fill="none"><path d="M9.5 3l-5 5 5 5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      back.onclick = function (event) { event.stopPropagation(); tell({type: 'MKC_APP_BACK'}); };
      header.insertBefore(back, header.firstChild);
    }
    prepareMessage();
  }
  new MutationObserver(update).observe(document.body, {childList: true, subtree: true});
  update();
})();
true;`;
}

export function ChatScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const {vendorName, vendorMobile, termsAccepted} = useAuth();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const script = useMemo(
    () => pageScript(vendorName ?? '', vendorMobile ?? '', termsAccepted),
    [vendorName, vendorMobile, termsAccepted],
  );

  function onMessage(event: WebViewMessageEvent) {
    const data = JSON.parse(event.nativeEvent.data);
    if (data.type === 'MKC_APP_BACK') navigation.goBack();
    if (data.type === 'MKC_PHONE_CALL') Linking.openURL(`tel:${data.number}`);
  }

  // Links leave the chat: terms have their own screen, files and others open outside.
  function openLink(url: string) {
    if (url.includes('momkidcare.com/terms')) navigation.navigate('Terms');
    else Linking.openURL(url);
  }

  return (
    <View style={[styles.screen, {paddingBottom: insets.bottom}]}>
      <StatusBar barStyle="light-content" backgroundColor={CHAT_BLUE} />
      <View style={{height: insets.top, backgroundColor: CHAT_BLUE}} />
      {failed ? (
        <View style={styles.center}>
          <EmptyState icon="warning" badge="close" title="चैट नहीं खुल पाई" text="इंटरनेट देखें और दोबारा कोशिश करें।" />
          <Button
            label="दोबारा कोशिश करें"
            onPress={() => {
              setFailed(false);
              setAttempt(value => value + 1);
            }}
            style={styles.retry}
          />
          <TouchableOpacity accessibilityRole="button" style={styles.back} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>वापस जाएं</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <WebView
            key={attempt}
            source={{uri: config3.CHAT_URL}}
            injectedJavaScript={script}
            onMessage={onMessage}
            domStorageEnabled
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, styles.loading]}>
                <ActivityIndicator size="large" color={CHAT_BLUE} />
              </View>
            )}
            onShouldStartLoadWithRequest={({url}) => {
              if (url.startsWith(config3.CHAT_ORIGIN) || !/^(https?|tel|mailto|whatsapp):/.test(url)) return true;
              openLink(url);
              return false;
            }}
            onOpenWindow={({nativeEvent}) => openLink(nativeEvent.targetUrl)}
            onError={() => setFailed(true)}
            onHttpError={({nativeEvent}) => {
              if (nativeEvent.url === config3.CHAT_URL) setFailed(true);
            }}
          />
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#FFFFFF'},
  flex: {flex: 1},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg},
  loading: {alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF'},
  retry: {marginTop: Spacing.md},
  back: {minHeight: scaleFont(44), justifyContent: 'center', marginTop: Spacing.sm},
  backText: {...Typography.bodyBold, color: CHAT_BLUE},
});
