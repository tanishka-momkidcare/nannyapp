/**
 * Location Batch Manager
 *
 * Buffers location data points and flushes them in batches to the backend.
 * - Filters out low-accuracy readings (>50m)
 * - Deduplicates points that haven't moved significantly (>100m)
 * - Persists unsent batches per account and retries on the next upload
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type {
  LocationDataPoint,
  LocationBatch,
  TrackingConfig,
  LocationPoint,
  ActivityType,
  GeofenceEvent,
} from './types';
import { DEFAULT_TRACKING_CONFIG } from './types';
import { hasMovedSignificantly, isAccuracyAcceptable } from './geoUtils';

const STORAGE_KEY = '@nannyapp_location_batch';
const MAX_BUFFER_SIZE = 50;
const MAX_STORED_BATCHES = 10;

type BatchFlushCallback = (batch: LocationBatch) => Promise<boolean>;

class LocationBatchManager {
  private buffer: LocationDataPoint[] = [];
  private lastAcceptedPoint: LocationPoint | null = null;
  private config: TrackingConfig;
  private nannyId: string = '';
  private onFlush: BatchFlushCallback | null = null;
  private pending = Promise.resolve();

  constructor(config: TrackingConfig = DEFAULT_TRACKING_CONFIG) {
    this.config = config;
  }

  /** Initialize with nanny ID and flush callback. */
  init(nannyId: string, onFlush: BatchFlushCallback) {
    this.nannyId = nannyId;
    this.onFlush = onFlush;
    this.buffer = [];
    this.lastAcceptedPoint = null;
    this.enqueue();
  }

  hasPoints() {
    return this.buffer.length > 0;
  }

  /** Add a location point to the buffer. Applies filters before accepting. */
  addPoint(
    location: LocationPoint,
    isInsideGeofence: boolean,
    activityType: ActivityType,
    geofenceEvent?: GeofenceEvent,
  ) {
    if (!isAccuracyAcceptable(location, this.config.minAccuracyThreshold)) return;
    // The Android service already applied the displacement and heartbeat policy.
    if (location.nativeDelivery !== 'foreground' && !geofenceEvent && !hasMovedSignificantly(
      location, this.lastAcceptedPoint, this.config.significantDisplacement,
    )) return;

    const point: LocationDataPoint = {
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      timestamp: location.timestamp,
      isInsideGeofence,
      activityType,
      provider: location.provider,
      geofenceEvent,
    };

    this.buffer.push(point);
    this.lastAcceptedPoint = location;

    if (location.nativeDelivery === 'foreground' || this.buffer.length >= MAX_BUFFER_SIZE) {
      void this.flush();
    }
  }

  /** Force an immediate flush of buffered points. */
  async flush(): Promise<void> {
    if (this.buffer.length === 0 || !this.nannyId) return;

    const batch: LocationBatch = {
      nannyId: this.nannyId,
      points: [...this.buffer],
      batchTimestamp: Date.now(),
      deviceInfo: {
        platform: Platform.OS as 'ios' | 'android',
      },
    };

    this.buffer = [];

    await this.enqueue(batch);
  }

  /** Geofence events bypass the displacement filter, but still need a usable fix. */
  addGeofenceEvent(
    location: LocationPoint,
    event: GeofenceEvent,
    activityType: ActivityType,
  ) {
    this.addPoint(location, event === 'ENTER', activityType, event);
  }

  destroy() {
    this.onFlush = null;
    this.nannyId = '';
    this.buffer = [];
    this.lastAcceptedPoint = null;
  }

  /** Serialize snapshots, retries and buffer flushes so they cannot overwrite one another. */
  enqueue(batch?: LocationBatch) {
    const upload = this.onFlush;
    const key = `${STORAGE_KEY}:${this.nannyId}`;
    this.pending = this.pending.then(async () => {
      if (!upload || upload !== this.onFlush) return;
      const stored = await AsyncStorage.getItem(key);
      const batches: LocationBatch[] = stored ? JSON.parse(stored) : [];
      if (batch) batches.push(batch);
      while (batches.length && upload === this.onFlush) {
        if (!(await upload(batches[0]))) break;
        batches.shift();
      }
      if (batches.length) {
        await AsyncStorage.setItem(key, JSON.stringify(batches.slice(-MAX_STORED_BATCHES)));
      } else if (stored) {
        await AsyncStorage.removeItem(key);
      }
    }).catch(() => {
      console.warn('[Location] Could not process the location upload queue');
    });
    return this.pending;
  }
}

export const locationBatchManager = new LocationBatchManager();
