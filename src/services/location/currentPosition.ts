import Geolocation, {type GeolocationResponse} from '@react-native-community/geolocation';
import {NativeModules, PermissionsAndroid, Platform} from 'react-native';
import {lookupAddress} from '../../constants/config';
import type {NativeLocationModule} from './types';

type Position = {
  coords: Pick<GeolocationResponse['coords'], 'latitude' | 'longitude' | 'accuracy'>;
  timestamp: number;
};
const MAX_AGE_MS = 30_000;
const TIMEOUT_MS = 6_000;
const native: NativeLocationModule | undefined = NativeModules.NannyLocationModule;
let pending: Promise<Position> | undefined;
let pendingPrecise: Promise<Position> | undefined;

// The first tracking snapshot and job setup can request the same fix at login.
export function getCurrentPosition(precise = false): Promise<Position> {
  if (precise) {
    if (!pendingPrecise) {
      pendingPrecise = readPosition(true).finally(() => { pendingPrecise = undefined; });
    }
    return pendingPrecise;
  }
  if (!pending) {
    pending = readPosition(false).finally(() => { pending = undefined; });
  }
  return pending;
}

async function readPosition(precise: boolean): Promise<Position> {
  if (Platform.OS === 'android' && precise && native?.getPrecisePosition) {
    const fix = await native.getPrecisePosition();
    return {coords: fix, timestamp: fix.timestamp};
  }
  if (Platform.OS === 'android' && !precise && native?.getCurrentPosition) {
    const fix = await native.getCurrentPosition(MAX_AGE_MS, TIMEOUT_MS);
    return {coords: fix, timestamp: fix.timestamp};
  }

  if (Platform.OS === 'android' &&
      !await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION)) {
    throw new Error('Precise location permission is required');
  }
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: precise, timeout: TIMEOUT_MS, maximumAge: precise ? 5_000 : MAX_AGE_MS,
    });
  });
}

export async function getCurrentJobLocation() {
  const started = Date.now();
  const {coords: {latitude: lat, longitude: lng}} = await getCurrentPosition();
  const located = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);
  try {
    const label = await lookupAddress(lat, lng, controller.signal);
    if (__DEV__) {
      console.log(`[JobLocation] Position: ${located - started}ms, address: ${Date.now() - located}ms`);
    }
    return {label, lat, lng};
  } finally {
    clearTimeout(timeout);
  }
}
