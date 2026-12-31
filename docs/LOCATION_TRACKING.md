# Location Tracking, Geofencing & Fraud Detection — Complete System Guide

See [all tracking conditions](./LOCATION_FETCH.md) for app states, permissions, shift checks, manual requests, failures, recovery and the [Close all verification procedure](./LOCATION_FETCH.md#how-to-verify-close-all).

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture](#architecture)
3. [Data Flow](#data-flow)
4. [Tracking State Machine](#tracking-state-machine)
5. [Geofencing](#geofencing)
6. [Fraud Detection Pipeline](#fraud-detection-pipeline)
7. [Battery Optimization](#battery-optimization)
8. [File Map](#file-map)
9. [API Reference](#api-reference)
10. [Integration Guide](#integration-guide)
11. [Platform Setup](#platform-setup)

---

## System Overview

### Current tracking policy

- Login and Home do not require location. [Final signup](VENDOR_ONBOARDING_API.md) requires a Google Places selection or a one-time foreground GPS lookup. Neither activates tracking. The first Job Location, Apply, Create Shift or location debug action activates checks for this signed-in vendor, even when permission was already granted. A fresh login resets activation. Android recovery rejects older configurations without a matching activation marker.
- Tracking runs **including outside shifts**. Android requires precise and background access. Release builds also require an eligible [Home stage](LOCATION_FETCH.md#login-and-permission-conditions); debug builds do not filter by stage. Logout, revoked permission or loss of eligibility stops the tracking session.
- In both debug and release, **one Android foreground service** requests balanced-power fixes every **2 minutes**, with or without a shift. This continues in the background and after swiping away the task while the service is running. A displacement of at least **100 m** from the last report counts as moving. Otherwise it reports the first usable fix after **10 minutes**. These are targets, not guaranteed delivery times.
- Startup, resume, leaving the app and task removal request a quick fix unless one is in progress or the previous report is under 30 seconds old. Android can use a fix up to 30 seconds old or wait up to 6 seconds. If a reportable fix is worse than 50 m, the service tries one fresh high-accuracy fix for up to 6 more seconds before skipping it.
- With a foreground JS listener the service forwards the fix for authenticated upload. The first fix waits for shift classification, not another GPS read. In the background or without a listener the service posts directly, using the saved token. Axios refreshes it while JS is available. Native HTTP alone cannot renew expired tokens or replay missed fixes.
- The provider flushes pending shift points on backgrounding and every 2 minutes. It takes foreground snapshots on the same 2/10-minute policy when the service is unavailable or after 12 minutes without an engine update. It does not poll GPS alongside healthy native reporting.
- Shift tracking adds proximity checks and entry/exit reports. The backend must return `{shift: null}` or a matching assignment with coordinates, a positive radius and Unix millisecond `startTime`/`endTime`. On expiry the app removes the fence and motion checks, not regular tracking. Android also expires the OS fence independently of JS. Resume rechecks the deadline.
- Android boot and keepalive recovery require saved session configuration and permission. Force-stop can block recovery. Web and builds without the native module only have foreground snapshots; the current Xcode target does not include the iOS tracking bridge.

### Job area when applying or editing

With precise access, job setup and editing start a position request when opened and share any in-flight
JS request with the location button. Android uses the
fused provider, allowing a fix up to 30 seconds old or requesting a new one for up
to 6 seconds. The manual shift location button separately requests high accuracy
with a maximum fix age of 5 seconds. Only tapping the job location button looks up the address (4-second timeout).
The server save is separate; the app does not save a placeholder on lookup failure.
`POST /api/v1/job-location` must acknowledge each submitted location with a saved record
containing `_id` in the `data` array. If `isActive` is omitted, the app verifies
the matching location ID through Home. All applications require foreground access
and an active saved area. Approximate access allows manual search. A confirmed save opens
the requested application without submitting it; standalone edits return to the
previous screen. Failed saves keep the editor open for retry. Back cancels setup.

An ultra battery-efficient, event-driven location tracking system for the Momkidcare nanny service app. Key capabilities:

- **Real-time geofencing** — automatically detects when a nanny arrives at or departs from a client's home
- **Shift tracking** — records arrival/departure times, time inside geofence
- **Two-layer fraud detection** — client-side real-time heuristics + server-side analysis (via backend API)
- **Battery-first design** — never uses continuous GPS; relies on OS-level significant change + geofence APIs

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                         React Native (JS Layer)                       │
│                                                                       │
│  LocationTrackingContext (Provider)                                    │
│    ├── LocationTrackingEngine (State Machine)                         │
│    │      ├── FraudDetection (client-side heuristics) ◄── INTEGRATED │
│    │      ├── LocationBatchManager (buffer + flush + retry)           │
│    │      └── geoUtils (haversine, proximity)                        │
│    ├── locationApi (HTTP client)                                      │
│    ├── permissions (Android/iOS permission flow)                      │
│    └── JS Fallback (Geolocation polling — dev/emulator)              │
│                                                                       │
│  useLocationTrackingContext() ← single hook for all components        │
└───────────────────────────┬────────────────────────────────────────────┘
                            │ NativeEventEmitter
┌───────────────────────────┴────────────────────────────────────────────┐
│                     NannyLocationModule (Bridge)                       │
└──────────┬─────────────────────────────────┬───────────────────────────┘
           │                                 │
┌──────────┴────────────┐     ┌──────────────┴────────────┐
│    Android Native      │     │       iOS Native           │
│                        │     │                            │
│ • FusedLocationProvider│     │ • CLLocationManager        │
│ • GeofencingClient     │     │   (Significant Change)     │
│ • ActivityRecognition  │     │ • CLCircularRegion         │
│ • ForegroundService    │     │   (Region Monitoring)      │
│ • WorkManager (boot)   │     │ • CMMotionActivityManager  │
│ • BootReceiver         │     │                            │
└────────────────────────┘     └────────────────────────────┘

                      ↓ Regular reports (2 min moving / 10 min stationary)

┌────────────────────────────────────────────────────────────────────────┐
│                        Backend API (external)                          │
│                                                                       │
│  POST /api/v1/location/batch   — Ingest location points               │
│  GET  /api/v1/location/shifts/active — Active shift lookup            │
│  POST /api/v1/location/fraud/alert   — Fraud signal report            │
│                                                                       │
│  Server-side fraud detection + cron jobs run on the backend service.   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Complete Request Lifecycle

```
1. OS detects location change
   └── NannyLocationModule emits 'onSignificantLocationChange'

2. LocationTrackingEngine.onSignificantLocationChange()
   ├── Updates state (lastLocation, lastUpdateTime)
   ├── Resets silence timer
   ├── Runs FraudDetection.checkForFraudSignals() ◄── CLIENT-SIDE FRAUD CHECK
   │     ├── Teleportation check (>42 m/s)
   │     └── Geofence violation tracker (>10 min outside)
   ├── Checks proximity to client (within 500m → GPS burst)
   └── Calls LocationBatchManager.addPoint()

3. LocationBatchManager.addPoint()
   ├── Filter: accuracy > 50m → REJECT
   ├── Skip displacement < 100m except service-selected fixes and fence events
   └── Buffer point (up to 50 points)

4. LocationBatchManager.flush() (on service handoff, geofence transitions, backgrounding, shift end, full buffer or 2-minute tick)
   ├── Calls uploadLocationBatch() → POST /api/v1/location/batch
   ├── On success → remove acknowledged batch
   └── On failure → queue up to 10 batches per vendor → retry on the next upload or initialization

5. Backend API processes the batch (server-side, external)
   └── Return: { pointsSaved, fraudAlerts }
```

### Geofence Event Flow

```
Nanny approaches client home (within 500m)
  └── Engine triggers GPS burst (30-60s, 1-3 high-accuracy points)

Nanny enters geofence (OS-level CLCircularRegion / GeofencingClient)
  └── onGeofenceTransition(ENTER)
       ├── state.isInsideGeofence = true
       ├── GPS burst → accurate arrival timestamp
       ├── BatchManager.addGeofenceEvent(ENTER)
       └── Engine → GEOFENCE_MONITOR mode (GPS off, monitor exit only)

Nanny inside geofence
  └── Periodic shift GPS bursts pause; regular location reports continue.

Nanny exits geofence
  └── onGeofenceTransition(EXIT)
       ├── state.isInsideGeofence = false
       ├── GPS burst → accurate departure timestamp
       ├── BatchManager.addGeofenceEvent(EXIT)
       └── Engine → ACTIVE mode

Backend API receives batch with geofence events
  └── Records arrival/departure timestamps from ENTER/EXIT events
```

---

## Tracking State Machine

```
                    ┌──────────┐
         App Start  │  PASSIVE │ ← Regular tracking without shift checks
                    └────┬─────┘
                         │ Shift starts
                         ▼
                    ┌──────────┐
            Moving  │  ACTIVE  │ ← Periodic updates + activity tracking
                    └────┬─────┘
                         │
              ┌──────────┼──────────┐
              │          │          │
              ▼          ▼          ▼
        ┌──────────┐ ┌────────┐ ┌───────────────┐
 Still  │   IDLE   │ │ BURST  │ │GEOFENCE_MONITOR│ ← GPS off, exit-only
        └──────────┘ │(30-60s)│ └───────────────┘
                     └────────┘          │
                                 Fraud concern?
                                         ▼
                                 ┌──────────────┐
                                 │  SUSPICIOUS  │ ← Elevated frequency
                                 └──────────────┘
```

### Transition Rules

| From | To | Trigger | Battery Impact |
|------|----|---------|---------------|
| PASSIVE | ACTIVE | Shift starts + user moving | Low |
| ACTIVE | IDLE | User STILL (activity recognition) | Negligible |
| ACTIVE | GEOFENCE_MONITOR | Entered client geofence | Negligible |
| ACTIVE | BURST | Near client (≤500m) or every 15-20 min | Brief spike |
| GEOFENCE_MONITOR | ACTIVE | Exited geofence | Low |
| ANY | SUSPICIOUS | Suspicious score ≥ 60 | Moderate |
| ACTIVE | PASSIVE | Shift ends | Negligible |

### evaluateMode() Decision Logic

```
1. suspiciousScore ≥ threshold? → SUSPICIOUS (overrides all)
2. Not on shift? → PASSIVE
3. Inside geofence? → GEOFENCE_MONITOR
4. Activity = STILL? → IDLE
5. Default → ACTIVE
```

---

## Geofencing

### How It Works

- Geofence is a circular region around the client's address (default: 150m radius)
- Created when `startShift()` is called, removed on `endShift()`
- Uses **OS-level** geofence APIs: `CLCircularRegion` (iOS), `GeofencingClient` (Android)
- The OS monitors the region at hardware level — zero app battery usage

### Configuration

| Parameter | Default | Purpose |
|-----------|---------|---------|
| `geofenceRadius` | 150m | Fence size around client |
| `nearClientRadius` | 500m | Triggers GPS burst for precise positioning |
| `gpsBurstDuration` | 45s | Duration of high-accuracy GPS burst |
| `gpsBurstMaxPoints` | 3 | Max GPS readings per burst |

### Precision Strategy

When a nanny gets within 500m of client, the engine fires a GPS burst to get a precise fix before the geofence transition. This ensures:
- Accurate arrival timestamps (within seconds)
- Correct geofence ENTER/EXIT determination
- High-quality data for attendance records

---

## Fraud Detection Pipeline

### Two-Layer Design

```
Layer 1: CLIENT-SIDE (real-time, on-device)
├── Runs on every location update during active shift
├── Integrated directly into LocationTrackingEngine
├── Detects:
│   ├── LOCATION_SPOOFING: Teleportation (>150 km/h between points)
│   ├── LOCATION_SPOOFING: Mock location flag (Android checkMockLocation)
│   └── GEOFENCE_VIOLATION: Outside fence >10 min (with proper time tracking)
├── Actions:
│   ├── Auto-escalates tracking mode (severity → suspicious score increase)
│   └── Reports to backend via fraudAlertCallback
└── Min time gap: 3s between points (avoids GPS jitter false positives)

Layer 2: SERVER-SIDE (handled by backend API — external to this repo)
├── Real-time: analyzes each batch upload for spoofing/speed anomalies
├── Periodic: cron checks for tracking silence, double-job patterns, fake leave
└── Deduplication: prevents duplicate alerts within a time window
```

### Severity → Suspicious Score Mapping (Client-Side)

| Severity | Score Increase | Effect |
|----------|---------------|--------|
| CRITICAL | +50 | Immediate SUSPICIOUS mode if score ≥ 60 |
| HIGH | +30 | Likely triggers SUSPICIOUS mode |
| MEDIUM | +15 | Builds toward threshold |
| LOW | +5 | Recorded but minimal impact |

---

## Battery Optimization

### Core Principles

1. **No continuous high-accuracy GPS** — use balanced-power fixes and short refinements.
2. **Stationary** — keep sampling but limit ordinary uploads to a 10-minute heartbeat.
3. **Inside geofence** — skip the periodic shift burst, not ordinary tracking.
4. **One upload path per fix** — use JS in the foreground and native HTTP otherwise.

---

## File Map

### Frontend (React Native)

| File | Purpose | Connects To |
|------|---------|-------------|
| `src/services/location/types.ts` | All TypeScript types, interfaces, config defaults | Every location file |
| `src/services/location/geoUtils.ts` | Haversine, proximity checks, accuracy filter | Engine, BatchManager |
| `src/services/location/LocationTrackingEngine.ts` | Core state machine + fraud integration | FraudDetection, BatchManager, NativeModule |
| `src/services/location/LocationBatchManager.ts` | Buffer, flush, per-vendor retry queue | Engine, locationApi |
| `src/services/location/FraudDetection.ts` | Client-side teleportation + geofence violation | Engine (called on every location update) |
| `src/services/location/locationApi.ts` | HTTP client for batch upload, shift fetch, fraud report | BatchManager, Context |
| `src/services/location/permissions.ts` | Android/iOS permission flow | Engine (shift start) |
| `src/services/location/index.ts` | Barrel exports | All consumers |
| `src/context/LocationTrackingContext.tsx` | Provider: engine init, JS fallback, AppState handling | useLocationTrackingContext |
| `android/app/src/main/java/com/nannyapp/location/LocationCadence.kt` | Movement, stationary and transition thresholds | Android service |

### Native Modules

| File | Purpose | Connects To |
|------|---------|-------------|
| `ios/nannyApp/NannyLocationModule.swift` | CLLocationManager, CMMotionActivityManager, CLCircularRegion | Engine (via NativeEventEmitter) |
| `ios/nannyApp/NannyLocationModule.m` | Objective-C bridge declarations | Swift module |

### Dependency Graph

```
LocationTrackingContext (Provider)
├── LocationTrackingEngine
│   ├── FraudDetection.checkForFraudSignals() ← called on every location update
│   ├── FraudDetection.checkMockLocation() ← async, on GPS bursts
│   ├── LocationBatchManager
│   │   └── locationApi.uploadLocationBatch()
│   ├── geoUtils (distanceBetween, isInsideRadius)
│   └── permissions (checkShiftReadiness)
├── locationApi (uploadLocationBatch, fetchActiveShift, reportFraudAlert)
└── JS Fallback (Geolocation.getCurrentPosition → uploadLocationBatch)

→ JS uses locationApi.ts; the Android service sends background fixes directly.
```

---

## API Reference

### POST `/api/v1/location/batch`
Upload a batch of location points from the mobile app.

**Request:**
```json
{
  "nannyId": "string",
  "batchTimestamp": 1234567890,
  "deviceInfo": { "platform": "ios|android", "batteryLevel": 0.85 },
  "points": [
    {
      "latitude": 28.6139,
      "longitude": 77.2090,
      "accuracy": 10,
      "timestamp": 1234567890,
      "isInsideGeofence": true,
      "activityType": "WALKING",
      "provider": "gps",
      "geofenceEvent": "ENTER"
    }
  ]
}
```
**Limit:** Max 100 points per batch.

**Response:** `{ success: true, pointsSaved: 5, fraudAlerts: 0 }`

### GET `/api/v1/location/shifts/active?nannyId=...`
Get the currently active shift. Auto-transitions SCHEDULED → ACTIVE.

### POST `/api/v1/location/fraud/alert`
Report a client-detected fraud signal.

### GET `/api/v1/fraud/alerts?nannyId=...&type=...&resolved=false`
List fraud alerts (admin). Paginated with `limit` and `page`.

### PUT `/api/v1/fraud/alerts/:id/resolve`
Mark a fraud alert as resolved.

---

## Integration Guide

### Using the Context in a Component

```tsx
import { useLocationTrackingContext } from '../context';

function HomeScreen() {
  const {
    trackingState,     // { mode, isShiftActive, isInsideGeofence, currentActivity, ... }
    activeShift,       // ShiftAssignment | null
    isInitialized,     // boolean
    lastSentAt,        // Date | null (JS uploads)
    sendCount,         // number (acknowledged JS batches)
    startShift,        // (shift: ShiftAssignment) => Promise<void>
    endShift,          // () => Promise<void>
  } = useLocationTrackingContext();
}
```

### Starting a Shift

```tsx
const handleStartShift = async () => {
  try {
    await startShift({
      shiftId: 'shift_123',
      nannyId: 'nanny_456',
      clientId: 'client_789',
      clientLocation: { latitude: 28.6139, longitude: 77.2090 },
      geofenceRadius: 150,
      startTime: Date.now(),
      endTime: Date.now() + 8 * 60 * 60 * 1000,
    });
  } catch (err) {
    // Handle missing permissions
  }
};
```

---

## Platform Setup

### Android
- `play-services-location:21.3.0` in dependencies
- Permissions: `FINE_LOCATION`, `BACKGROUND_LOCATION`, `ACTIVITY_RECOGNITION`, `FOREGROUND_SERVICE`, `BOOT_COMPLETED`
- Register `NannyLocationPackage` in `MainApplication.kt`
- Register receivers and services in `AndroidManifest.xml`

### iOS
- `NSLocationAlwaysAndWhenInUseUsageDescription` in Info.plist
- `NSMotionUsageDescription` in Info.plist
- `location` in `UIBackgroundModes`
- `CLLocationManager` significant change API
- `CLCircularRegion` for geofencing
- `CMMotionActivityManager` for activity recognition
