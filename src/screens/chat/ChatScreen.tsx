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
import {config} from '../../constants/config';
import type {AppStackParamList} from '../../navigation/types';

// The top colour of the chatbot's header, carried up behind the status bar.
const CHAT_BLUE = '#035BFC';
const CHAT_ORIGIN = 'https://vms.momkidcare.com/';

/**
 * Runs inside the chatbot page. It adds a back button to its header, fills in the
 * logged-in nanny's name and number, and passes call taps to the app.
 */
function pageScript(name: string, mobile: string) {
  return `(function () {
  var owner = ${JSON.stringify(mobile)};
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
  var filled = new WeakSet();
  function fill(input, value) {
    if (!input || !value || filled.has(input)) return;
    filled.add(input);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', {bubbles: true}));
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
    fill(document.querySelector('form input[type="tel"]'), owner);
    fill(document.querySelector('form input[type="text"]:not([placeholder="Search country..."])'), ${JSON.stringify(name)});
  }
  new MutationObserver(update).observe(document.body, {childList: true, subtree: true});
  update();
})();
true;`;
}

export function ChatScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const {vendorName, vendorMobile} = useAuth();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const script = useMemo(() => pageScript(vendorName ?? '', vendorMobile ?? ''), [vendorName, vendorMobile]);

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
            source={{uri: config.CHAT_URL}}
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
              if (url.startsWith(CHAT_ORIGIN) || !/^(https?|tel|mailto|whatsapp):/.test(url)) return true;
              openLink(url);
              return false;
            }}
            onOpenWindow={({nativeEvent}) => openLink(nativeEvent.targetUrl)}
            onError={() => setFailed(true)}
            onHttpError={({nativeEvent}) => {
              if (nativeEvent.url === config.CHAT_URL) setFailed(true);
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
