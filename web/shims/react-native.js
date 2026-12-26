export * from 'react-native-web';

// XD is light, so web starts light. Add ?dark to the URL to check dark mode.
const scheme = window.location.search.includes('dark') ? 'dark' : 'light';
export const useColorScheme = () => scheme;

export const Alert = {
  alert(title, message, buttons) {
    const text = [title, message].filter(Boolean).join('\n\n');
    const action = buttons?.find(button => button.style !== 'cancel' && button.onPress);
    if (!action) {
      window.alert(text);
      return;
    }
    if (window.confirm(text)) action.onPress();
    else buttons.find(button => button.style === 'cancel')?.onPress?.();
  },
};

export const PermissionsAndroid = {
  PERMISSIONS: {},
  RESULTS: {GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again'},
  check: async () => true,
  request: async () => 'granted',
  requestMultiple: async () => ({}),
};
