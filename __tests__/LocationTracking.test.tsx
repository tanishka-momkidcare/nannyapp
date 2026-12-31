import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AppState, DeviceEventEmitter, NativeModules} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import {LocationTrackingProvider, useLocationTrackingContext} from '../src/context/LocationTrackingContext';
import {ACCESS_TOKEN_KEY, ACCESS_TOKEN_REFRESHED} from '../src/services/Axios';
import {fetchActiveShift, uploadLocationBatch, type ShiftAssignment} from '../src/services/location';
import {getCurrentPosition} from '../src/services/location/currentPosition';

let mockPermission = true;
let mockEligible = true;
let mockActivated = true;
let mockVendor = 'one';
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({vendorId: mockVendor, locationActivated: mockActivated, trackingEligible: mockEligible, locationAccess: mockPermission ? 'always' : 'foreground'}),
}));
jest.mock('../src/constants/config', () => ({config1: {API_HOST: 'https://example.test'}}));
jest.mock('../src/services/Axios', () => ({
  ACCESS_TOKEN_KEY: 'access', ACCESS_TOKEN_REFRESHED: 'new-token',
}));
jest.mock('../src/services/location/locationApi', () => ({
  fetchActiveShift: jest.fn(),
  uploadLocationBatch: jest.fn(),
}));
jest.mock('../src/services/location/permissions', () => ({
  checkShiftReadiness: async () => ({ready: true, missing: []}),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn(resolve => resolve({
    coords: {latitude: 28, longitude: 77, accuracy: 10}, timestamp: Date.now(),
  })),
}));
jest.mock('react-native', () => {
  const {EventEmitter} = require('events');
  const events = new EventEmitter();
  const addListener = (name: string, fn: () => void) => {
    events.on(name, fn);
    return {remove: () => events.off(name, fn)};
  };
  const method = () => jest.fn().mockResolvedValue(undefined);
  return {
    Platform: {OS: 'android'},
    PermissionsAndroid: {PERMISSIONS: {ACCESS_FINE_LOCATION: 'fine'}, check: async () => true},
    DeviceEventEmitter: {addListener, emit: events.emit.bind(events)},
    AppState: {currentState: 'active', addEventListener: addListener},
    NativeEventEmitter: class {addListener = addListener;},
    NativeModules: {NannyLocationModule: {
      saveTrackingConfig: method(), startForegroundService: method(), stopForegroundService: method(),
      startSignificantLocationChanges: method(), stopSignificantLocationChanges: method(),
      addGeofence: method(), removeGeofence: method(), removeAllGeofences: method(),
      startActivityRecognition: method(), stopActivityRecognition: method(),
    }},
  };
});

const native = NativeModules.NannyLocationModule;
let renderer: ReactTestRenderer.ReactTestRenderer;
let tracking: ReturnType<typeof useLocationTrackingContext>;
function Observer() {
  tracking = useLocationTrackingContext();
  return null;
}
const tree = () => <LocationTrackingProvider><Observer /></LocationTrackingProvider>;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPermission = true;
  mockEligible = true;
  mockActivated = true;
  mockVendor = 'one';
  await AsyncStorage.clear();
  await AsyncStorage.setItem(ACCESS_TOKEN_KEY, 'first');
  jest.mocked(fetchActiveShift).mockResolvedValue(null);
  jest.mocked(uploadLocationBatch).mockResolvedValue(true);
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  jest.useRealTimers();
});

test('always permission alone cannot start tracking before a location feature opens', async () => {
  mockActivated = false;
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  expect(native.startForegroundService).not.toHaveBeenCalled();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  mockActivated = true;
  await act(async () => renderer.update(tree()));
  expect(native.startForegroundService).toHaveBeenCalledTimes(1);
});

test('even with always permission the engine and native configuration require stage eligibility', async () => {
  mockEligible = false;
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  expect(native.saveTrackingConfig).not.toHaveBeenCalled();
  expect(native.startForegroundService).not.toHaveBeenCalled();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  mockEligible = true;
  await act(async () => renderer.update(tree()));
  expect(native.startForegroundService).toHaveBeenCalledTimes(1);
  mockEligible = false;
  await act(async () => renderer.update(tree()));
  await act(async () => { jest.advanceTimersByTime(600_000); });
  expect(native.stopSignificantLocationChanges).toHaveBeenCalledTimes(1);
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
});

test('foreground-only access keeps tracking off until upgraded and detaches on downgrade', async () => {
  mockPermission = false;
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  expect(native.startForegroundService).not.toHaveBeenCalled();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  mockPermission = true;
  await act(async () => renderer.update(tree()));
  expect(native.saveTrackingConfig).toHaveBeenCalledWith('one', 'https://example.test', 'first');
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
  await AsyncStorage.setItem(ACCESS_TOKEN_KEY, 'second');
  await act(async () => { DeviceEventEmitter.emit(ACCESS_TOKEN_REFRESHED); });
  expect(native.saveTrackingConfig).toHaveBeenLastCalledWith('one', 'https://example.test', 'second');
  mockPermission = false;
  await act(async () => renderer.update(tree()));
  expect(native.stopSignificantLocationChanges).toHaveBeenCalledTimes(1);
  await act(async () => { jest.advanceTimersByTime(10 * 60_000); });
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
});

test('Close all detaches JS without stopping the Android service or clearing the active fence', async () => {
  native.startForegroundService.mockResolvedValueOnce(true);
  jest.mocked(fetchActiveShift).mockResolvedValueOnce({
    shiftId: 'active', nannyId: 'one', clientId: 'client',
    clientLocation: {latitude: 28, longitude: 77}, geofenceRadius: 150,
    startTime: Date.now(), endTime: Date.now() + 60_000,
  });
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  expect(native.addGeofence).toHaveBeenCalledTimes(1);
  await act(async () => { DeviceEventEmitter.emit('change', 'background'); });
  await act(async () => renderer.unmount());
  await act(async () => { jest.advanceTimersByTime(12 * 60_000); });
  expect(native.stopSignificantLocationChanges).toHaveBeenCalledTimes(1);
  expect(native.stopForegroundService).not.toHaveBeenCalled();
  expect(native.removeGeofence).not.toHaveBeenCalled();
  expect(native.removeAllGeofences).not.toHaveBeenCalled();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
});

test('expiry removes the fence but continues periodic tracking without a second service start', async () => {
  const shift: ShiftAssignment = {
    shiftId: 'shift', nannyId: 'one', clientId: 'client',
    clientLocation: {latitude: 28, longitude: 77}, geofenceRadius: 150,
    startTime: Date.now(), endTime: Date.now() + 30_000,
  };
  jest.mocked(fetchActiveShift).mockResolvedValue(shift);
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  expect(tracking.activeShift).toEqual(shift);
  expect(jest.mocked(uploadLocationBatch).mock.calls[0][0].points[0].isInsideGeofence).toBe(true);
  await act(async () => { jest.advanceTimersByTime(30_000); });
  expect(tracking.activeShift).toBeNull();
  expect(tracking.trackingState.mode).toBe('PASSIVE');
  expect(native.removeGeofence).toHaveBeenCalledWith('shift_shift');
  expect(native.stopForegroundService).not.toHaveBeenCalled();
  expect(native.startForegroundService).toHaveBeenCalledTimes(1);
  await act(async () => { await jest.advanceTimersByTimeAsync(9 * 60_000); });
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
  await act(async () => { jest.advanceTimersByTime(30_000); });
  expect(jest.mocked(uploadLocationBatch).mock.calls[1][0].points[0].isInsideGeofence).toBe(false);
});

test('movement replaces the periodic snapshot and background intervals do not duplicate native uploads', async () => {
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  await act(async () => {
    DeviceEventEmitter.emit('onSignificantLocationChange', {
      latitude: 29, longitude: 77, accuracy: 10, timestamp: Date.now(),
    });

    jest.advanceTimersByTime(120_000);
  });
  expect(Geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  expect(jest.mocked(uploadLocationBatch).mock.calls[1][0].points[0].latitude).toBe(29);
  AppState.currentState = 'background';
  await act(async () => { jest.advanceTimersByTime(120_000); });
  AppState.currentState = 'active';
  expect(uploadLocationBatch).toHaveBeenCalledTimes(2);
});

test('managed fixes flush immediately, including stationary heartbeats, without duplicate JS uploads', async () => {
  native.startForegroundService.mockResolvedValueOnce(true);
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  const emit = (nativeDelivery: 'foreground' | 'background', accuracy = 10) =>
    DeviceEventEmitter.emit('onSignificantLocationChange', {
      latitude: 28, longitude: 77, accuracy, nativeDelivery, timestamp: Date.now(),
    });
  await act(async () => { emit('foreground'); });
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    emit('foreground');
  });
  expect(uploadLocationBatch).toHaveBeenCalledTimes(2);
  await act(async () => {
    emit('background');
    emit('foreground', 75);
    await jest.advanceTimersByTimeAsync(120_000);
  });
  expect(uploadLocationBatch).toHaveBeenCalledTimes(2);
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
});

test('the first fused fix waits for shift classification, not a second position request', async () => {
  native.startForegroundService.mockResolvedValueOnce(true);
  let resolveShift!: (shift: ShiftAssignment) => void;
  jest.mocked(fetchActiveShift).mockReturnValueOnce(new Promise(resolve => { resolveShift = resolve; }));
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  await act(async () => {
    DeviceEventEmitter.emit('onSignificantLocationChange', {
      latitude: 28, longitude: 77, accuracy: 10, nativeDelivery: 'foreground', timestamp: Date.now(),
    });
  });
  expect(uploadLocationBatch).not.toHaveBeenCalled();
  await act(async () => resolveShift({
    shiftId: 'shift', nannyId: 'one', clientId: 'client',
    clientLocation: {latitude: 28, longitude: 77}, geofenceRadius: 150,
    startTime: Date.now() - 1_000, endTime: Date.now() + 60_000,
  }));
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
  expect(jest.mocked(uploadLocationBatch).mock.calls[0][0].points[0].isInsideGeofence).toBe(true);
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
});

test('missing native callbacks trigger foreground recovery, not a parallel polling loop', async () => {
  native.startForegroundService.mockResolvedValueOnce(true);
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  await act(async () => { await jest.advanceTimersByTimeAsync(12 * 60_000); });
  expect(Geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
});

test('overlapping position requests share fused fixes separately for ordinary and precise actions', async () => {
  const fix = {latitude: 28, longitude: 77, accuracy: 12, timestamp: Date.now()};
  native.getCurrentPosition = jest.fn().mockResolvedValue(fix);
  native.getPrecisePosition = jest.fn().mockResolvedValue({...fix, accuracy: 4});
  try {
    const warmup = getCurrentPosition();
    const tap = getCurrentPosition();
    const precise = getCurrentPosition(true);
    expect(getCurrentPosition(true)).toBe(precise);
    expect((await precise).coords.accuracy).toBe(4);
    expect(native.getPrecisePosition).toHaveBeenCalledTimes(1);
    expect(await tap).toEqual({coords: fix, timestamp: fix.timestamp});
    expect(await warmup).toEqual(await tap);
    expect(native.getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(native.getCurrentPosition).toHaveBeenCalledWith(30_000, 6_000);
    expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  } finally {
    delete native.getCurrentPosition;
    delete native.getPrecisePosition;
  }
});

test('failed snapshots are retried only under the original account', async () => {
  jest.mocked(uploadLocationBatch).mockResolvedValueOnce(false);
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  mockVendor = 'two';
  await act(async () => renderer.update(tree()));
  mockVendor = 'one';
  await act(async () => renderer.update(tree()));
  expect(jest.mocked(uploadLocationBatch).mock.calls.map(([batch]) => batch.nannyId))
    .toEqual(['one', 'two', 'one', 'one']);
});

test('resume after suspended timers expires the shift and ignores late fence events', async () => {
  await act(async () => { renderer = ReactTestRenderer.create(tree()); });
  const endTime = Date.now() + 30_000;
  await act(async () => tracking.startShift({
    shiftId: 'manual', nannyId: 'one', clientId: 'client',
    clientLocation: {latitude: 28, longitude: 77}, geofenceRadius: 150,
    startTime: Date.now(), endTime,
  }));
  jest.setSystemTime(endTime + 1);
  await act(async () => { DeviceEventEmitter.emit('change', 'active'); });
  expect(tracking.activeShift).toBeNull();
  await act(async () => {
    DeviceEventEmitter.emit('onGeofenceTransition', {
      regionId: 'shift_manual', event: 'ENTER',
      location: {latitude: 28, longitude: 77, accuracy: 10, timestamp: Date.now()},
    });
  });
  expect(uploadLocationBatch).toHaveBeenCalledTimes(1);
  expect(native.stopForegroundService).not.toHaveBeenCalled();
});
