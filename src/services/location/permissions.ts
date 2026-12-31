import { Platform, PermissionsAndroid } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

async function checkBackgroundAccess(): Promise<boolean> {
  return Number(Platform.Version) < 29 ||
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION);
}

/** Request activity recognition permission (needed when starting a shift). */
export async function requestActivityRecognitionPermission() {
  if (Platform.OS === 'ios') return 'GRANTED'; // Handled by CMMotionActivityManager

  const apiLevel = Number(Platform.Version);
  if (apiLevel < 29) return 'GRANTED'; // No runtime permission needed

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION,
    {
      title: 'गतिविधि पहचान',
      message:
        'बैटरी बचाने के लिए हमें यह जानना होगा कि आप चल रहे हैं या रुके हैं। कृपया अनुमति दें।',
      buttonPositive: 'अनुमति दें',
      buttonNegative: 'रद्द करें',
    },
  );

  if (result === PermissionsAndroid.RESULTS.GRANTED) return 'GRANTED';
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return 'NEVER_ASK_AGAIN';
  return 'DENIED';
}

export type LocationAccess = 'none' | 'foreground' | 'always' | 'approximate' | 'approximateAlways';

export function isApproximateOnly(access: LocationAccess | null) {
  return access === 'approximate' || access === 'approximateAlways';
}

export async function requestAndroidForegroundLocation(requirePrecise = false) {
  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
  // Android 12+ ignores a fine-only request without coarse location.
  if (Number(Platform.Version) >= 31) {
    const grants = await PermissionsAndroid.requestMultiple([fine, coarse]);
    return requirePrecise || grants[fine] === PermissionsAndroid.RESULTS.GRANTED ? grants[fine] : grants[coarse];
  }
  return PermissionsAndroid.request(fine, {
    title: 'लोकेशन की अनुमति (Location access)',
    message: requirePrecise
      ? 'प्रोफाइल में अपनी वर्तमान लोकेशन जोड़ने के लिए अनुमति दें।'
      : 'आस-पास काम ढूँढने के लिए लोकेशन की अनुमति दें।\nAllow location access to find work nearby.',
    buttonPositive: 'अनुमति दें (Allow)',
    buttonNegative: 'रद्द करें (Cancel)',
  });
}

export function configureForegroundLocation() {
  if (Platform.OS === 'ios') {
    Geolocation.setRNConfiguration({authorizationLevel: 'whenInUse', skipPermissionRequests: false});
  }
}

export async function checkLocationAccess(): Promise<LocationAccess> {
  if (Platform.OS !== 'android') {
    // These platforms request permission with the first fix, only inside a location feature.
    configureForegroundLocation();
    return new Promise(resolve => Geolocation.getCurrentPosition(
      () => resolve('foreground'),
      error => {
        console.warn('[Location] Could not confirm foreground access', error.code);
        resolve('none');
      },
      {maximumAge: 30_000, timeout: 6_000},
    ));
  }
  const fine = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  if (!fine && !await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION)) {
    return 'none';
  }
  const background = await checkBackgroundAccess();
  if (!fine) return background ? 'approximateAlways' : 'approximate';
  return background ? 'always' : 'foreground';
}

/**
 * Check if all permissions needed for shift tracking are granted.
 * If not, returns which ones are missing.
 */
export async function checkShiftReadiness(): Promise<{
  ready: boolean;
  missing: string[];
}> {
  if (Platform.OS === 'ios') return {ready: true, missing: []};
  const [fine, activity] = await Promise.all([
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION),
    Number(Platform.Version) < 29 || PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION),
  ]);
  const missing: string[] = [];
  if (!fine) missing.push('fineLocation');
  if (!fine || !await checkBackgroundAccess()) missing.push('backgroundLocation');
  if (!activity) missing.push('activityRecognition');

  return { ready: missing.length === 0, missing };
}
