package com.nannyapp.location

import android.Manifest
import android.annotation.SuppressLint
import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.work.*
import com.google.android.gms.location.*
import com.nannyapp.BuildConfig
import com.nannyapp.MainActivity
import com.nannyapp.location.LocationCadence.FRESH_MS
import com.nannyapp.location.LocationCadence.MOVING_MS
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Foreground service that keeps location tracking alive.
 *
 * Self-sufficient: when the JS bridge is dead (app killed), this service
 * collects location via FusedLocationProvider and POSTs batches directly
 * to the backend over HTTP.
 *
 * Uses WorkManager periodic keepalive to restart itself if killed by OEM.
 */
class LocationForegroundService : Service(), Application.ActivityLifecycleCallbacks {

    companion object {
        private const val TAG = "LocationFgService"
        private const val CHANNEL_ID = "nanny_location_channel"
        private const val NOTIFICATION_ID = 1001
        private const val PREFS_NAME = "NannyLocationPrefs"
        private const val KEY_VENDOR_ID = "vendorId"
        private const val KEY_API_BASE = "apiBaseUrl"
        private const val KEY_AUTH_TOKEN = "authToken"
        private const val KEY_SERVICE_ACTIVE = "serviceActive"
        private const val KEY_ACTIVATED_VENDOR = "locationActivatedVendor"
        private const val KEY_STAGE_VERIFIED_VENDOR = "stageVerifiedVendor"
        private const val KEEPALIVE_WORK_NAME = "location_keepalive"
        private const val KEY_FENCE = "shiftFence"

        fun saveFence(context: Context, id: String, lat: Double, lng: Double, radius: Float, end: Long) {
            val fence = JSONObject().put("id", id).put("latitude", lat).put("longitude", lng)
                .put("radius", radius.toDouble()).put("endTime", end)
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit().putString(KEY_FENCE, fence.toString()).apply()
        }

        fun clearFence(context: Context, id: String? = null) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val fence = prefs.getString(KEY_FENCE, null) ?: return
            if (id == null || JSONObject(fence).getString("id") == id) {
                prefs.edit().remove(KEY_FENCE).apply()
            }
        }

        /** Call from JS bridge to persist config for the service. */
        fun saveConfig(context: Context, vendorId: String, apiBase: String, authToken: String) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            if (prefs.getString(KEY_VENDOR_ID, null) != vendorId) clearFence(context)
            prefs.edit()
                .putString(KEY_VENDOR_ID, vendorId)
                // Configurations from before feature-level activation must not restart on boot.
                .putString(KEY_ACTIVATED_VENDOR, vendorId)
                // Only the release tracking provider requires a verified Home stage before saving.
                .putString(KEY_STAGE_VERIFIED_VENDOR, if (BuildConfig.DEBUG) null else vendorId)
                .putString(KEY_API_BASE, apiBase)
                .putString(KEY_AUTH_TOKEN, authToken)
                .putBoolean(KEY_SERVICE_ACTIVE, true)
                .apply()
        }

        fun clearConfig(context: Context) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit().clear().apply()
            // Cancel keepalive worker
            WorkManager.getInstance(context).cancelUniqueWork(KEEPALIVE_WORK_NAME)
        }

        /** Check if service should be running. */
        fun isConfigured(context: Context): Boolean {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val vendor = prefs.getString(KEY_VENDOR_ID, null)
            return prefs.getBoolean(KEY_SERVICE_ACTIVE, false) &&
                !vendor.isNullOrBlank() &&
                prefs.getString(KEY_ACTIVATED_VENDOR, null) == vendor &&
                (BuildConfig.DEBUG || prefs.getString(KEY_STAGE_VERIFIED_VENDOR, null) == vendor) &&
                !prefs.getString(KEY_API_BASE, null).isNullOrBlank() &&
                !prefs.getString(KEY_AUTH_TOKEN, null).isNullOrBlank() &&
                ActivityCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
                    PackageManager.PERMISSION_GRANTED &&
                (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
                    ActivityCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION) ==
                        PackageManager.PERMISSION_GRANTED)
        }

        /** Start the service from any context (WorkManager, BroadcastReceiver, etc.) */
        fun startIfConfigured(context: Context) {
            if (!isConfigured(context)) return
            val intent = Intent(context, LocationForegroundService::class.java).apply {
                putExtra("title", "Momkidcare")
                putExtra("body", "लोकेशन ट्रैकिंग चालू है")
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            } catch (e: Exception) {
                Log.w(TAG, "Could not start service: ${e.message}")
            }
        }
    }

    private var fusedClient: FusedLocationProviderClient? = null
    private var locationCallback: LocationCallback? = null
    private var vendorId: String? = null
    private var apiBase: String? = null
    private var lastUpload: Location? = null
    private var uploading = false
    private var requestingFix = false
    private val handler = Handler(Looper.getMainLooper())
    private val retryRegistration = Runnable {
        if (isConfigured(this)) startSelfSufficientTracking() else stopSelf()
    }

    override fun onCreate() {
        super.onCreate()
        application.registerActivityLifecycleCallbacks(this)
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Log.i(TAG, "onStartCommand called")
        if (!isConfigured(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        val title = intent?.getStringExtra("title") ?: "Momkidcare"
        val body = intent?.getStringExtra("body") ?: "Location tracking active"

        createNotificationChannel()

        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setOngoing(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build()

        try {
            startForeground(NOTIFICATION_ID, notification)
        } catch (error: SecurityException) {
            Log.w(TAG, "Location permission changed while starting the service", error)
            stopSelf()
            return START_NOT_STICKY
        }

        // Load config from SharedPreferences
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val configuredVendor = prefs.getString(KEY_VENDOR_ID, null)
        if (locationCallback != null && vendorId == configuredVendor && apiBase == prefs.getString(KEY_API_BASE, null)) {
            if (intent?.hasExtra("fromApp") == true) requestQuickFix()
            return START_STICKY
        }
        vendorId = configuredVendor
        apiBase = prefs.getString(KEY_API_BASE, null)
        lastUpload = null
        uploading = false
        requestingFix = false

        // Start self-sufficient location tracking
        startSelfSufficientTracking()

        // Schedule WorkManager keepalive to restart service if OEM kills it
        scheduleKeepalive()

        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        if (BuildConfig.DEBUG) Log.d(TAG, "Task removed; tracking service still active")
        requestQuickFix()
        super.onTaskRemoved(rootIntent)
    }

    override fun onActivityResumed(activity: Activity) {
        if (activity is MainActivity) requestQuickFix()
    }

    override fun onActivityStopped(activity: Activity) {
        if (activity is MainActivity && !activity.isChangingConfigurations) requestQuickFix()
    }

    override fun onActivityCreated(activity: Activity, state: Bundle?) = Unit
    override fun onActivityStarted(activity: Activity) = Unit
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit

    override fun onDestroy() {
        application.unregisterActivityLifecycleCallbacks(this)
        stopSelfSufficientTracking()
        super.onDestroy()
    }

    // ─── WorkManager keepalive ──────────────────────────────────────────────

    private fun scheduleKeepalive() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.NOT_REQUIRED)
            .build()

        val keepaliveWork = PeriodicWorkRequestBuilder<LocationKeepaliveWorker>(
            15, TimeUnit.MINUTES // Minimum interval for periodic work
        )
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.LINEAR, 1, TimeUnit.MINUTES)
            .build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            KEEPALIVE_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            keepaliveWork
        )
        Log.i(TAG, "Keepalive worker scheduled")
    }

    // ─── Self-sufficient location tracking ──────────────────────────────────

    @SuppressLint("MissingPermission")
    private fun startSelfSufficientTracking() {
        if (vendorId == null || apiBase == null) {
            Log.w(TAG, "No config saved — skipping self-sufficient tracking")
            return
        }

        if (ActivityCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
            != PackageManager.PERMISSION_GRANTED) {
            Log.w(TAG, "Location permission not granted")
            stopSelf()
            return
        }

        // Stop existing callbacks before re-registering
        stopSelfSufficientTracking()

        fusedClient = LocationServices.getFusedLocationProviderClient(this)

        val request = LocationRequest.Builder(
            Priority.PRIORITY_BALANCED_POWER_ACCURACY,
            MOVING_MS
        ).apply {
            setMinUpdateIntervalMillis(MOVING_MS)
            setMaxUpdateAgeMillis(FRESH_MS)
            setWaitForAccurateLocation(false)
        }.build()

        val callback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                if (locationCallback !== this) return
                if (BuildConfig.DEBUG && result.lastLocation != null) Log.d(TAG, "Periodic location received")
                result.lastLocation?.let { deliver(it, transition = false) }
            }
        }
        locationCallback = callback
        try {
            fusedClient?.requestLocationUpdates(request, callback, Looper.getMainLooper())
                ?.addOnFailureListener { error ->
                    if (locationCallback === callback) {
                        Log.w(TAG, "Location registration failed; retrying in two minutes", error)
                        handler.postDelayed(retryRegistration, MOVING_MS)
                    }
                }
            requestQuickFix()
        } catch (error: SecurityException) {
            Log.w(TAG, "Permission lost while registering for location", error)
            stopSelf()
        }
    }

    @SuppressLint("MissingPermission")
    private fun requestQuickFix(precise: Boolean = false, transition: Boolean = true) {
        val client = fusedClient ?: return
        if (requestingFix || uploading || !sessionActive()) return
        val previous = lastUpload
        if (previous != null &&
            SystemClock.elapsedRealtimeNanos() - previous.elapsedRealtimeNanos < FRESH_MS * 1_000_000L) return
        val request = CurrentLocationRequest.Builder()
            .setPriority(if (precise) Priority.PRIORITY_HIGH_ACCURACY else Priority.PRIORITY_BALANCED_POWER_ACCURACY)
            .setMaxUpdateAgeMillis(if (precise) 0L else FRESH_MS)
            .setDurationMillis(6_000L)
            .build()
        val fix = try {
            client.getCurrentLocation(request, null)
        } catch (error: SecurityException) {
            Log.w(TAG, "Permission lost during location request", error)
            stopSelf()
            return
        }
        requestingFix = true
        fix.addOnCompleteListener { task ->
            if (client !== fusedClient) return@addOnCompleteListener
            requestingFix = false
            if (task.isSuccessful) {
                task.result?.let { deliver(it, transition, allowRefinement = !precise) }
            } else {
                Log.w(TAG, "Quick location request failed", task.exception)
            }
        }
    }

    private fun sessionActive(): Boolean {
        if (!isConfigured(this)) {
            stopSelf()
            return false
        }
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_VENDOR_ID, null) == vendorId && prefs.getString(KEY_API_BASE, null) == apiBase
    }

    private fun deliver(loc: Location, transition: Boolean, allowRefinement: Boolean = true) {
        if (uploading || !sessionActive()) return
        val previous = lastUpload
        if (previous != null) {
            val age = (loc.elapsedRealtimeNanos - previous.elapsedRealtimeNanos) / 1_000_000L
            if (!LocationCadence.shouldReport(age, previous.distanceTo(loc), transition)) return
        }
        if (!loc.hasAccuracy() || loc.accuracy > 50f) {
            if (allowRefinement) requestQuickFix(precise = true, transition = transition)
            else Log.w(TAG, "No sufficiently accurate location available")
            return
        }
        if (NannyLocationModule.forwardLocation(loc)) {
            lastUpload = loc
        } else {
            postLocationBatch(loc)
        }
    }

    private fun stopSelfSufficientTracking() {
        handler.removeCallbacks(retryRegistration)
        requestingFix = false
        uploading = false
        locationCallback?.let { fusedClient?.removeLocationUpdates(it) }
        locationCallback = null
        fusedClient = null
    }

    private fun insideFence(location: Location): Boolean {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val fence = JSONObject(prefs.getString(KEY_FENCE, null) ?: return false)
        if (System.currentTimeMillis() >= fence.getLong("endTime")) {
            clearFence(this, fence.getString("id"))
            return false
        }
        val distance = FloatArray(1)
        Location.distanceBetween(location.latitude, location.longitude,
            fence.getDouble("latitude"), fence.getDouble("longitude"), distance)
        return distance[0] <= fence.getDouble("radius")
    }

    private fun postLocationBatch(loc: Location) {
        val vid = vendorId ?: return
        val base = apiBase ?: return
        val callback = locationCallback ?: return
        uploading = true

        // Run HTTP on background thread
        Thread {
            var conn: HttpURLConnection? = null
            var acknowledged = false
            try {
                val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                if (!isConfigured(this) || prefs.getString(KEY_VENDOR_ID, null) != vid ||
                    prefs.getString(KEY_API_BASE, null) != base) return@Thread
                val authToken = prefs.getString(KEY_AUTH_TOKEN, null) ?: return@Thread
                val point = JSONObject().apply {
                    put("latitude", loc.latitude)
                    put("longitude", loc.longitude)
                    put("accuracy", loc.accuracy.toDouble())
                    put("timestamp", loc.time)
                    put("activityType", "UNKNOWN")
                    put("provider", "foreground-service")
                    put("isInsideGeofence", insideFence(loc))
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) put("isMock", loc.isMock)
                }

                val body = JSONObject().apply {
                    put("nannyId", vid)
                    put("batchTimestamp", System.currentTimeMillis())
                    put("deviceInfo", JSONObject().apply {
                        put("platform", "android")
                    })
                    put("points", JSONArray().put(point))
                }

                val url = URL("$base/api/v1/location/batch")
                conn = url.openConnection() as HttpURLConnection
                conn.requestMethod = "POST"
                conn.setRequestProperty("Content-Type", "application/json")
                conn.setRequestProperty("Authorization", "Bearer $authToken")
                conn.doOutput = true
                conn.connectTimeout = 15_000
                conn.readTimeout = 15_000

                OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }

                val code = conn.responseCode
                if (code in 200..299 && conn.inputStream.bufferedReader().use {
                        JSONObject(it.readText()).opt("success") == true
                    }) {
                    acknowledged = true
                    if (BuildConfig.DEBUG) Log.d(TAG, "Native location upload acknowledged")
                } else {
                    Log.w(TAG, "Batch failed: HTTP $code")
                }
            } catch (e: Exception) {
                Log.w(TAG, "Batch send error: ${e.message}")
            } finally {
                conn?.disconnect()
                handler.post {
                    if (locationCallback === callback) {
                        uploading = false
                        if (acknowledged) lastUpload = loc
                    }
                }
            }
        }.start()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Location Tracking",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Shows when location tracking is active"
                setShowBadge(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }
}
