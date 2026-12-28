package com.nannyapp.location

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.os.Build
import android.os.Looper
import androidx.core.app.ActivityCompat
import com.facebook.react.bridge.*
import com.facebook.react.common.LifecycleState
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.gms.location.*
import java.lang.ref.WeakReference

/**
 * NannyLocationModule — Android native module for battery-efficient location tracking.
 *
 * Uses:
 * - FusedLocationProviderClient (BALANCED_POWER_ACCURACY, 100m displacement)
 * - GeofencingClient for geofence monitoring
 * - ActivityRecognitionClient for motion detection
 * - GPS burst mode for short high-accuracy captures
 */
class NannyLocationModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName() = "NannyLocationModule"

    @ReactMethod
    fun addListener(eventName: String) = Unit

    @ReactMethod
    fun removeListeners(count: Int) = Unit

    private val fusedClient: FusedLocationProviderClient by lazy {
        LocationServices.getFusedLocationProviderClient(reactContext)
    }
    private val geofencingClient: GeofencingClient by lazy {
        LocationServices.getGeofencingClient(reactContext)
    }
    private val activityClient: ActivityRecognitionClient by lazy {
        ActivityRecognition.getClient(reactContext)
    }

    companion object {
        @Volatile private var observer = WeakReference<NannyLocationModule>(null)

        // Keep the JS shift engine informed, but never rely on it for background uploads.
        fun forwardLocation(location: Location): Boolean {
            val module = observer.get() ?: return false
            val context = module.reactContext
            if (!context.hasActiveReactInstance()) return false
            val foreground = context.lifecycleState == LifecycleState.RESUMED
            val map = module.locationToMap(location)
            map.putString("nativeDelivery", if (foreground) "foreground" else "background")
            try {
                context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("onSignificantLocationChange", map)
            } catch (error: IllegalStateException) {
                android.util.Log.w("NannyLocation", "React bridge unavailable; sending natively", error)
                return false
            }
            return foreground
        }
    }

    private var gpsBurstCallback: LocationCallback? = null
    private var gpsBurstPromise: Promise? = null
    private var gpsBurstPoints: WritableArray? = null
    private var gpsBurstMaxPoints: Int = 3
    private var gpsBurstCount: Int = 0

    @ReactMethod
    fun getCurrentPosition(maxAgeMs: Double, timeoutMs: Double, promise: Promise) {
        readPosition(maxAgeMs.toLong(), timeoutMs.toLong(), Priority.PRIORITY_BALANCED_POWER_ACCURACY, promise)
    }

    @ReactMethod
    fun getPrecisePosition(promise: Promise) {
        readPosition(5_000L, 6_000L, Priority.PRIORITY_HIGH_ACCURACY, promise)
    }

    private fun readPosition(maxAgeMs: Long, timeoutMs: Long, priority: Int, promise: Promise) {
        if (!hasLocationPermission()) {
            promise.reject("PERMISSION_DENIED", "Precise location permission is required")
            return
        }
        val request = CurrentLocationRequest.Builder()
            .setPriority(priority)
            .setMaxUpdateAgeMillis(maxAgeMs)
            .setDurationMillis(timeoutMs)
            .build()
        try {
            fusedClient.getCurrentLocation(request, null)
                .addOnSuccessListener { location ->
                    if (location == null) {
                        promise.reject("LOCATION_TIMEOUT", "No recent location available")
                    } else {
                        promise.resolve(locationToMap(location))
                    }
                }
                .addOnFailureListener { promise.reject("LOCATION_UNAVAILABLE", it) }
        } catch (error: SecurityException) {
            promise.reject("PERMISSION_DENIED", error)
        }
    }

    // ─── Significant Location Change ─────────────────────────────────────────

    @ReactMethod
    fun startSignificantLocationChanges(promise: Promise) {
        if (!hasLocationPermission()) {
            promise.reject("PERMISSION_DENIED", "Location permission not granted")
            return
        }

        observer = WeakReference(this)
        promise.resolve(null)
    }

    @ReactMethod
    fun stopSignificantLocationChanges(promise: Promise) {
        if (observer.get() === this) observer.clear()
        promise.resolve(null)
    }

    // ─── Geofencing ──────────────────────────────────────────────────────────

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun addGeofence(regionMap: ReadableMap, promise: Promise) {
        if (!hasLocationPermission()) {
            promise.reject("PERMISSION_DENIED", "Location permission not granted")
            return
        }

        val id = regionMap.getString("id") ?: run {
            promise.reject("INVALID_ARGS", "Missing geofence id")
            return
        }
        val lat = regionMap.getDouble("latitude")
        val lng = regionMap.getDouble("longitude")
        val radius = regionMap.getDouble("radius").toFloat()
        val endTime = regionMap.getDouble("endTime").toLong()
        val remaining = endTime - System.currentTimeMillis()
        if (remaining <= 0) {
            promise.reject("INVALID_ARGS", "Shift already ended")
            return
        }

        val geofence = Geofence.Builder()
            .setRequestId(id)
            .setCircularRegion(lat, lng, radius)
            .setExpirationDuration(remaining)
            .setTransitionTypes(
                Geofence.GEOFENCE_TRANSITION_ENTER or Geofence.GEOFENCE_TRANSITION_EXIT
            )
            .setLoiteringDelay(30_000) // 30s dwell
            .build()

        val request = GeofencingRequest.Builder()
            .setInitialTrigger(GeofencingRequest.INITIAL_TRIGGER_ENTER)
            .addGeofence(geofence)
            .build()

        val intent = getGeofencePendingIntent()

        geofencingClient.addGeofences(request, intent)
            .addOnSuccessListener {
                LocationForegroundService.saveFence(reactContext, id, lat, lng, radius, endTime)
                promise.resolve(null)
            }
            .addOnFailureListener { e ->
                promise.reject("GEOFENCE_ERROR", e.message)
            }
    }

    @ReactMethod
    fun removeGeofence(regionId: String, promise: Promise) {
        LocationForegroundService.clearFence(reactContext, regionId)
        geofencingClient.removeGeofences(listOf(regionId))
            .addOnSuccessListener { promise.resolve(null) }
            .addOnFailureListener { e -> promise.reject("GEOFENCE_ERROR", e.message) }
    }

    @ReactMethod
    fun removeAllGeofences(promise: Promise) {
        LocationForegroundService.clearFence(reactContext)
        geofencingClient.removeGeofences(getGeofencePendingIntent())
            .addOnSuccessListener { promise.resolve(null) }
            .addOnFailureListener { e -> promise.reject("GEOFENCE_ERROR", e.message) }
    }

    // ─── GPS Burst Mode ──────────────────────────────────────────────────────

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun requestGPSBurst(durationMs: Double, maxPoints: Double, promise: Promise) {
        if (!hasLocationPermission()) {
            promise.reject("PERMISSION_DENIED", "Location permission not granted")
            return
        }

        gpsBurstPromise = promise
        gpsBurstPoints = Arguments.createArray()
        gpsBurstMaxPoints = maxPoints.toInt()
        gpsBurstCount = 0

        val request = LocationRequest.Builder(
            Priority.PRIORITY_HIGH_ACCURACY,
            (durationMs / maxPoints).toLong()
        ).apply {
            setMaxUpdates(gpsBurstMaxPoints)
            setDurationMillis(durationMs.toLong())
        }.build()

        gpsBurstCallback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                result.lastLocation?.let { loc ->
                    gpsBurstPoints?.pushMap(locationToMap(loc))
                    gpsBurstCount++

                    if (gpsBurstCount >= gpsBurstMaxPoints) {
                        finishGPSBurst()
                    }
                }
            }
        }

        fusedClient.requestLocationUpdates(
            request,
            gpsBurstCallback!!,
            Looper.getMainLooper()
        )

        // Safety timeout — ensure burst ends
        val callback = gpsBurstCallback
        android.os.Handler(Looper.getMainLooper()).postDelayed({
            if (gpsBurstCallback === callback) finishGPSBurst()
        }, durationMs.toLong() + 5000)
    }

    private fun finishGPSBurst() {
        gpsBurstCallback?.let { fusedClient.removeLocationUpdates(it) }
        gpsBurstCallback = null

        gpsBurstPromise?.resolve(gpsBurstPoints)
        gpsBurstPromise = null
        gpsBurstPoints = null
    }

    // ─── Activity Recognition ────────────────────────────────────────────────

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun startActivityRecognition(promise: Promise) {
        val intent = getActivityPendingIntent()
        activityClient.requestActivityUpdates(30_000L, intent) // every 30s
            .addOnSuccessListener { promise.resolve(null) }
            .addOnFailureListener { e -> promise.reject("ACTIVITY_ERROR", e.message) }
    }

    @ReactMethod
    fun stopActivityRecognition(promise: Promise) {
        activityClient.removeActivityUpdates(getActivityPendingIntent())
            .addOnSuccessListener { promise.resolve(null) }
            .addOnFailureListener { e -> promise.reject("ACTIVITY_ERROR", e.message) }
    }

    // ─── Foreground Service ──────────────────────────────────────────────────

    @ReactMethod
    fun startForegroundService(title: String, body: String, promise: Promise) {
        if (!LocationForegroundService.isConfigured(reactContext)) {
            promise.reject("NOT_READY", "Missing tracking configuration or location permission")
            return
        }
        val intent = Intent(reactContext, LocationForegroundService::class.java).apply {
            putExtra("fromApp", true)
            putExtra("title", title)
            putExtra("body", body)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactContext.startForegroundService(intent)
            } else {
                reactContext.startService(intent)
            }
            promise.resolve(true)
        } catch (e: IllegalStateException) {
            promise.reject("SERVICE_UNAVAILABLE", e)
        } catch (e: SecurityException) {
            promise.reject("PERMISSION_DENIED", e)
        }
    }

    @ReactMethod
    fun stopForegroundService(promise: Promise) {
        // Clear config so keepalive worker doesn't restart the service
        LocationForegroundService.clearConfig(reactContext)
        val intent = Intent(reactContext, LocationForegroundService::class.java)
        reactContext.stopService(intent)
        promise.resolve(null)
    }

    // ─── Tracking Config Persistence ─────────────────────────────────────────

    @ReactMethod
    fun saveTrackingConfig(vendorId: String, apiBase: String, authToken: String, promise: Promise) {
        LocationForegroundService.saveConfig(reactContext, vendorId, apiBase, authToken)
        promise.resolve(null)
    }

    // ─── Mock Location Detection ─────────────────────────────────────────────

    @ReactMethod
    fun checkMockLocation(locationMap: ReadableMap, promise: Promise) {
        // On Android, Location.isFromMockProvider() flags spoofed locations
        // We check the flag from the last known location
        val isMock = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            locationMap.hasKey("isMock") && locationMap.getBoolean("isMock")
        } else {
            false
        }
        promise.resolve(isMock)
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private fun locationToMap(location: Location): WritableMap {
        return Arguments.createMap().apply {
            putDouble("latitude", location.latitude)
            putDouble("longitude", location.longitude)
            putDouble("accuracy", location.accuracy.toDouble())
            putDouble("altitude", location.altitude)
            putDouble("speed", location.speed.toDouble())
            putDouble("heading", location.bearing.toDouble())
            putDouble("timestamp", location.time.toDouble())
            putString("provider", "fused")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                putBoolean("isMock", location.isMock)
            }
        }
    }

    private fun hasLocationPermission(): Boolean {
        return ActivityCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun getGeofencePendingIntent(): PendingIntent {
        val intent = Intent(reactContext, GeofenceBroadcastReceiver::class.java)
        return PendingIntent.getBroadcast(
            reactContext, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        )
    }

    private fun getActivityPendingIntent(): PendingIntent {
        val intent = Intent(reactContext, ActivityRecognitionReceiver::class.java)
        return PendingIntent.getBroadcast(
            reactContext, 1, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        )
    }
}
