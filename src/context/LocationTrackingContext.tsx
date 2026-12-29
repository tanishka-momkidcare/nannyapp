import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import {AppState, DeviceEventEmitter, NativeModules, Platform} from 'react-native';
import {getCurrentPosition} from '../services/location/currentPosition';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  checkBackgroundLocationReady,
  DEFAULT_TRACKING_CONFIG,
  fetchActiveShift,
  hasMovedSignificantly,
  isInsideRadius,
  locationBatchManager,
  locationTrackingEngine,
  reportFraudAlert,
  uploadLocationBatch,
  type LocationBatch,
  type LocationPoint,
  type ShiftAssignment,
  type TrackingState,
} from '../services/location';
import {ACCESS_TOKEN_KEY, ACCESS_TOKEN_REFRESHED} from '../services/Axios';
import {useAuth} from './AuthContext';
import {config1} from '../constants/config';

const native = NativeModules.NannyLocationModule;
const androidService = Platform.OS === 'android' && native;

interface LocationTrackingContextType {
  trackingState: TrackingState;
  activeShift: ShiftAssignment | null;
  isInitialized: boolean;
  lastSentAt: Date | null;
  sendCount: number;
  startShift: (shift: ShiftAssignment) => Promise<void>;
  endShift: () => Promise<void>;
}

const LocationTrackingContext = createContext<LocationTrackingContextType>({
  trackingState: locationTrackingEngine.getState(),
  activeShift: null,
  isInitialized: false,
  lastSentAt: null,
  sendCount: 0,
  startShift: async () => {},
  endShift: async () => {},
});

export function LocationTrackingProvider({children}: {children: React.ReactNode}) {
  const {vendorId, hasLocationPermission, setHasLocationPermission} = useAuth();
  const [trackingState, setTrackingState] = useState(locationTrackingEngine.getState());
  const [activeShift, setActiveShift] = useState<ShiftAssignment | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [lastSentAt, setLastSentAt] = useState<Date | null>(null);
  const [sendCount, setSendCount] = useState(0);
  const shiftRef = useRef<ShiftAssignment | null>(null);
  const shiftVersion = useRef(0);
  const enabled = !!vendorId && hasLocationPermission;

  const startShift = useCallback(async (shift: ShiftAssignment) => {
    if (!enabled || shift.nannyId !== vendorId || !shift.shiftId ||
        !Number.isFinite(shift.clientLocation?.latitude) || Math.abs(shift.clientLocation.latitude) > 90 ||
        !Number.isFinite(shift.clientLocation.longitude) || Math.abs(shift.clientLocation.longitude) > 180 ||
        !Number.isFinite(shift.geofenceRadius) || shift.geofenceRadius <= 0 ||
        !Number.isFinite(shift.startTime) || !Number.isFinite(shift.endTime) ||
        shift.startTime > Date.now() || shift.endTime <= Date.now()) {
      throw new Error('Invalid active shift: check the assigned nanny, coordinates, radius and Unix millisecond timestamps');
    }
    const version = ++shiftVersion.current;
    shiftRef.current = null;
    setActiveShift(null);
    if (native) await locationTrackingEngine.startShift(shift);
    if (version !== shiftVersion.current) return;
    shiftRef.current = shift;
    setActiveShift(shift);
  }, [enabled, vendorId]);

  const endShift = useCallback(async () => {
    shiftVersion.current++;
    shiftRef.current = null;
    setActiveShift(null);
    if (native) await locationTrackingEngine.endShift();
  }, []);

  useEffect(() => {
    if (!activeShift) return;
    let timer: ReturnType<typeof setTimeout>;
    const checkExpiry = () => {
      clearTimeout(timer);
      if (shiftRef.current !== activeShift) return;
      const remaining = activeShift.endTime - Date.now();
      if (remaining <= 0) {
        endShift().catch(() => console.warn('[Location] Shift cleanup failed'));
      } else {
        timer = setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
      }
    };
    checkExpiry();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') checkExpiry();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [activeShift, endShift]);

  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkBackgroundLocationReady().then(ready => {
          if (!ready) return setHasLocationPermission(false);
        }).catch(() => console.warn('[Location] Cannot verify location permission'));
      }
    });
    return () => sub.remove();
  }, [enabled, setHasLocationPermission]);

  useEffect(() => {
    if (!enabled || !vendorId) return;
    const nannyId = vendorId;
    let cancelled = false;
    let serviceReporting = false;
    const startedAt = Date.now();
    let lastSnapshot: LocationPoint | null = null;
    const {batchInterval, stationaryInterval, significantDisplacement} = DEFAULT_TRACKING_CONFIG;
    let interval: ReturnType<typeof setInterval> | undefined;
    const unsubscribe = locationTrackingEngine.subscribe(setTrackingState);

    async function upload(batch: LocationBatch) {
      if (cancelled || batch.nannyId !== nannyId) return false;
      const success = await uploadLocationBatch(batch);
      if (success && !cancelled) {
        setLastSentAt(new Date());
        setSendCount(count => count + 1);
      }
      return success;
    }

    async function syncServiceToken() {
      const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
      if (cancelled) return;
      if (!token) throw new Error('Cannot start location service without an access token');
      await native.saveTrackingConfig(nannyId, config1.API_HOST, token);
    }

    const refreshSub = androidService ? DeviceEventEmitter.addListener(ACCESS_TOKEN_REFRESHED, () => {
      syncServiceToken().catch(() => console.warn('[Location] Cannot update service credentials'));
    }) : undefined;

    // Native reports normally flush the buffer. Keep a watchdog for missing service callbacks.
    function sendInterval() {
      if (cancelled) return;
      if (locationBatchManager.hasPoints()) {
        void locationBatchManager.flush();
        return;
      }
      if (AppState.currentState !== 'active') return;
      if (serviceReporting) {
        const lastUpdate = locationTrackingEngine.getState().lastUpdateTime;
        if (Date.now() - Math.max(startedAt, lastUpdate) < stationaryInterval + batchInterval) return;
      }
      getCurrentPosition().then(position => {
        if (cancelled || AppState.currentState !== 'active') return;
        const {latitude, longitude, accuracy} = position.coords;
        const point = {latitude, longitude, accuracy, timestamp: position.timestamp};
        if (lastSnapshot && point.timestamp - lastSnapshot.timestamp < stationaryInterval &&
            !hasMovedSignificantly(point, lastSnapshot, significantDisplacement)) return;
        lastSnapshot = point;
        const shift = shiftRef.current;
        const inside = !!shift && shift.endTime > Date.now() &&
          isInsideRadius(point, shift.clientLocation.latitude, shift.clientLocation.longitude, shift.geofenceRadius);
        void locationBatchManager.enqueue({
          nannyId,
          batchTimestamp: Date.now(),
          deviceInfo: {platform: Platform.OS as 'ios' | 'android'},
          points: [{
            ...point,
            activityType: locationTrackingEngine.getState().currentActivity,
            provider: 'js-fallback',
            isInsideGeofence: inside,
          }],
        });
      }).catch(() => {
        if (!cancelled) console.warn('[Location] Could not capture the current position');
      });
    }

    async function initialize() {
      const version = shiftVersion.current;
      if (native) {
        await locationTrackingEngine.init(nannyId, upload, async ({type, severity, details}) => {
          try {
            await reportFraudAlert({type, severity, details, nannyId, timestamp: Date.now()});
          } catch {
            console.warn('[Location] Fraud alert upload failed');
          }
        });
      } else {
        locationBatchManager.init(nannyId, upload);
      }
      if (cancelled) return;
      if (androidService) {
        try {
          await syncServiceToken();
          if (cancelled) return;
          serviceReporting = await native.startForegroundService('Momkidcare', 'लोकेशन ट्रैकिंग चालू है') === true;
        } catch {
          console.warn('[Location] Background service unavailable; foreground tracking only');
        }
      }
      if (cancelled) return;
      try {
        const shift = await fetchActiveShift(nannyId);
        if (cancelled || version !== shiftVersion.current) return;
        if (shift !== null) {
          await startShift(shift);
        } else if (native) {
          await native.removeAllGeofences();
        }
      } catch (error) {
        console.warn('[Location] Cannot restore active shift', error instanceof Error ? error.message : 'Unknown error');
      } finally {
        if (!cancelled) {
          if (native) locationTrackingEngine.finishShiftRestore();
          setIsInitialized(true);
          sendInterval();
          interval = setInterval(sendInterval, batchInterval);
        }
      }
    }

    void initialize().catch(() => console.warn('[Location] Tracking initialization failed'));
    const appSub = AppState.addEventListener('change', state => {
      if (state === 'background') void locationBatchManager.flush();
    });
    return () => {
      cancelled = true;
      shiftVersion.current += 1;
      shiftRef.current = null;
      if (interval !== undefined) clearInterval(interval);
      appSub.remove();
      refreshSub?.remove();
      unsubscribe();
      if (native) {
        locationTrackingEngine.destroy().catch(() => console.warn('[Location] Tracking cleanup failed'));
      } else {
        locationBatchManager.destroy();
      }
      setActiveShift(null);
      setIsInitialized(false);
      setSendCount(0);
      setLastSentAt(null);
    };
  }, [enabled, vendorId, startShift]);

  return (
    <LocationTrackingContext.Provider
      value={{trackingState, activeShift, isInitialized, lastSentAt, sendCount, startShift, endShift}}>
      {children}
    </LocationTrackingContext.Provider>
  );
}

export function useLocationTrackingContext() {
  return useContext(LocationTrackingContext);
}
