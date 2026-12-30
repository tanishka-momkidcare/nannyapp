import {useColorScheme as useDeviceScheme} from 'react-native-web';

export * from 'react-native-web';

// Use ?dark to simulate a dark device when System is selected.
export function useColorScheme() {
  const scheme = useDeviceScheme();
  return new URLSearchParams(window.location.search).has('dark') ? 'dark' : scheme;
}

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
