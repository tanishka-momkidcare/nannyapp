package com.nannyapp.location

internal object LocationCadence {
    const val MOVING_MS = 2 * 60_000L
    const val STATIONARY_MS = 10 * 60_000L
    const val FRESH_MS = 30_000L

    fun shouldReport(ageMs: Long, distanceMeters: Float, transition: Boolean): Boolean {
        if (ageMs < FRESH_MS) return false
        return transition || ageMs >= STATIONARY_MS || distanceMeters >= 100f
    }
}
