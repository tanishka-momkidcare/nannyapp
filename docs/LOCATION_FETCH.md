# Momkidcare: Location tracking in every app state

**Android requests a location every 2 minutes. It does not send every reading.**
With or without a shift, the target is a report after **100 metres of movement**
or **10 minutes without that much movement**. Opening or leaving the app and
shift events can produce additional reports. These are targets, not guarantees.

**Close all on the tested Samsung phone:** On 28 December 2026 the service was
not running when checked after Close all. There was no recorded startup after
the update, so the test could not establish whether the service started before
Close all or whether Android stopped it. **Continued tracking after Close all
has not been verified on that phone.** See the [verification steps](#how-to-verify-close-all).

## Open, in the background, or closed

The table applies to Android debug and release builds with a signed-in account,
the required permissions and a running location service. A **request** asks the
phone for a position. A **report** is an attempt to send a usable position.
Only a **server acknowledgement** confirms delivery.

| App state | Quick request | Regular requests | Moving reports | Stationary reports |
| --- | --- | --- | --- | --- |
| After activation and eligibility checks | At service startup or resume | Every 2 min | About every 2 min if movement qualifies | About every 10 min |
| App stays open | No repeated startup request | Every 2 min | Same | Same |
| Home button or switching apps | When the main screen stops | Every 2 min | Same | Same |
| Screen locked or off | If the main screen stops | Every 2 min while the service runs | Same if Android allows | Same if Android allows |
| Back button closes the last screen | When the main screen stops | Every 2 min while the service runs | Same | Same |
| Swipe away one app or tap **Recent Apps > Close all / Clear all** | If Android delivers the task-removal event | Every 2 min **only if the service survives** | Same if running | Same if running |
| Android or the phone's battery manager kills the service | No guaranteed last reading | None until recovery | None while stopped | None while stopped |
| Android 13+ **Active apps > Stop** | No final callback | The entire app stops; scheduled jobs may still run later | None while stopped | None while stopped |
| **Settings > Apps > Force stop** | No guaranteed final reading | None until the user opens the app again | None | None |
| Phone powered off | None | None until restart and recovery | None | None |
| Logged out or required permission revoked | Tracking stops | None | None | None |

**Close all is not Force stop.** Removing the task detaches the app screens
and their timers. It does not clear the signed-in tracking configuration or
the active shift's saved geofence. The Android service can keep running with
its ongoing notification even when the app is no longer in Recent Apps.
Some phone manufacturers also stop services on Close all. Android's
[Active apps > Stop](https://developer.android.com/develop/background-work/services/fgs/handle-user-stopping)
is a separate control in the notification panel.

## Login and permission conditions

| Condition | Result |
| --- | --- |
| Welcome, sign-in or OTP screen; no signed-in vendor | No automatic tracking. |
| Signup pending, restore failed, or no tracking-enabled feature opened since sign-in | No tracking, even with Always access. Final signup requires a Google Places selection or one-time GPS lookup. Only the GPS action asks for foreground access. Login and ordinary Home browsing do not request permission. |
| First Job Location, application, Create Shift or debug location action | Activate for the current vendor and check permission. Activation survives restart for the same signed-in account only. Logout or fresh sign-in resets it. |
| Activated vendor with token and precise background access | Debug tracking can start. Android release builds also require the signed-in vendor's Home stage. Neither a saved job address nor an active shift is required for tracking. |
| Android release stage check | Only `Onboard`, `Not Available`, `Available` and `Engaged` in `GET /api/v1/vendor/home` → `data.vendor.stage` allow continuous tracking, shift tracking and the Home permission warning. The match is exact. `category` is not used. `Qualified` and other stages still have normal Home access. |
| No foreground location permission | Request access in the app first. If Android blocks the prompt, show steps and a button for opening Settings. |
| “While using the app” (including approximate) | Users can apply after confirming a job area. Approximate access permits manual search, not GPS selection. Home offers optional background access: an in-app prompt on Android 10 or instructions with a Settings button on newer Android. Continuous tracking and shift creation still need precise and background access. Before Android 10, precise access includes background access. |
| Permission revoked later | The service checks permission before delivery; the app rechecks on resume. Restore permission and reopen the app to resume tracking. |
| Physical activity permission denied | Regular tracking continues. A shift can still start if this is the only missing permission, but motion-triggered checks are unavailable. |
| Logout, forced sign-out, or no valid session after startup | The app stops the service, clears its saved configuration and fences, and cancels periodic recovery. Closing the screens alone does not do this. |
| Device location switched off | Permission alone cannot supply a fresh position. Turn device location back on. A recent cached reading may still be available briefly. |

Release builds recheck on app open, resume and Home refresh. A failed check,
invalid stage or account mismatch disables tracking and hides the warning.
While the app is closed, the Android service and boot/keepalive recovery use
the last release approval for that vendor, not a new request on each upload.
Changes made while closed take effect on the next check. Older or debug-only
service configurations cannot authorize release tracking.

## Which readings get sent?

- **Moving:** The first usable reading at least **100 metres** from the last
  reported position qualifies. This is straight-line displacement, not steps
  or total distance walked. Walking out and back between checks may not qualify.
- **Stationary:** If displacement stays below 100 metres, the service reports
  the first usable reading at least **10 minutes** after the previous report.
- **Opening or leaving the app:** A quick reading can be sent even without
  movement. The service skips a new request if a quick request or native upload
  is in progress, or the last reported fix is under **30 seconds** old.
  Switching apps and immediately swiping away therefore may produce only one report.
- **Duplicate or older readings:** The service rejects a position less than
  30 seconds newer than the last reported fix, even for a quick request.
  Rotating the screen does not trigger a departure request.
- **Freshness and accuracy:** A quick request can reuse a fix up to 30 seconds
  old or wait up to **6 seconds**. If a qualifying reading has no accuracy
  estimate or is less accurate than **50 metres**, the service can try one
  fresh high-accuracy request for up to **6 more seconds**. It skips an
  unusable result. These limits do not include network upload time.

**Example:** A stationary nanny gets a report at 9:00. With no app transitions
or shift events, Android can check at 9:02, 9:04, 9:06 and 9:08 without sending
anything. The next report is due around 9:10. If she is 120 metres away at
9:04, that reading qualifies instead, and the stationary timer starts again.

## What changes during a shift?

The regular schedule above stays in effect. A **geofence** is the circle around
the client's location. Its radius comes from the assignment; the shift creation
screen starts at 150 metres. A **GPS burst** requests up to 3 high-accuracy
readings over 45 seconds. A burst does not guarantee three uploads.

| Shift condition | Additional behavior while the app's JavaScript engine runs |
| --- | --- |
| No active shift (`shift: null`) | No shift bursts or attendance checks. Regular tracking continues. |
| Future, expired, mismatched or invalid assignment | Not activated. The assignment must match the nanny, have valid coordinates and a positive radius, and be within its start and end times. |
| Active, outside the fence | Periodic GPS burst every **15 min in release** or **2 min in debug**. |
| Outside the fence but within **500 m** of the client | A qualifying location update can trigger a burst without waiting for the timer. |
| Enters or exits the assigned fence | Request a burst and immediately flush the transition if its accuracy is acceptable. The 100 m filter does not apply to the transition. |
| Inside the fence | Skip the periodic outside-fence burst. Regular tracking and exit monitoring continue. |
| Activity changes from still to another state | An activity update with confidence of at least 50 can trigger a burst. Regular movement reports still use the 100 m rule. |
| Burst already running | Do not start a second overlapping burst. Ignore late results from an ended or replaced shift. |
| Shift ends or expires | Remove shift monitoring and return to regular signed-in tracking. Resume rechecks expiry if app timers were suspended. |

After the app is swiped away, JavaScript timers may stop. The Android service
can still mark regular readings as inside or outside the saved geofence until
the shift expires. Do not assume that JavaScript-only bursts or entry/exit
reports continue after Close all.

### Shift alerts are not extra tracking schedules

During a shift the app checks for speed above 42 m/s between readings more
than 3 seconds apart, more than 10 minutes observed outside the fence, and
mock-location signals on Android GPS bursts. A gap without an engine update
for 45 minutes in release or 15 minutes in debug raises a local suspicion
score. These are review signals, not proof of misconduct. They do not change
the standard 2-minute sampling interval.

## Manual location requests

| User action | What happens |
| --- | --- |
| Open job-location setup or edit | Setup waits for a selection. The job-area editor uses a position for nearby results with precise access. Neither saves an address on open. |
| Search in signup or the job-area editor | Search after two characters and a 350 ms pause. Changing the search or closing the picker cancels obsolete requests. Signup search does not request GPS or use recent job areas. |
| Complete signup | After confirmation, save the selected address and coordinates as a `HOME` job area before opening Home. A failed save blocks Home with a location-only retry. No additional GPS lookup, permission prompt or tracking activation. |
| Tap **Use current location** for a job | Accept a fix up to 30 seconds old or request one for up to 6 seconds. Address lookup has a separate 4-second limit. Saving the job location has a separate 20-second request timeout. |
| Open the create-shift map | With precise access, request a regular position to centre the map. |
| Tap the shift map's current-location button | Request high accuracy, accepting a fix up to 5 seconds old and waiting up to 6 seconds. This request is separate from the regular job-location request. |

Selecting or saving a job address does not change the reporting interval.
The app saves addresses through `POST /api/v1/job-location`, not the tracking endpoint.

## Uploads, failures and recovery

Both upload paths use `POST /api/v1/location/batch` and require `success: true`.
Only one path is responsible for each regular Android reading.

| Situation | What happens |
| --- | --- |
| App open with an active listener | The service hands the reading to JavaScript for authenticated upload. The first foreground fix waits for the active shift lookup. The service measures the next interval from the handed-off fix, not the server response. |
| Background, task removed, or no active listener | The service uploads directly using the saved token. It advances the reporting reference only after acknowledgement. JavaScript may analyse the same reading but does not upload it again. |
| Internet unavailable or server rejects the batch | JavaScript keeps up to 10 unacknowledged batches per vendor and retries in order at initialization or the next upload. Native-only failures are logged, not queued for replay. |
| Access token expired | The app's API client can refresh the token and update the service while JavaScript is available. Native HTTP alone cannot renew it. Reopen the app and sign in again if required. |
| Buffered shift readings | The app flushes on a service handoff, fence event, backgrounding, shift end, 50 buffered points, or the 2-minute check. A pending batch replaces a fallback snapshot on that check. |
| Native registration fails | The running service schedules another registration attempt in 2 minutes. A lost permission stops tracking instead. |
| Service fails to start or stops producing updates | While the app is open, JavaScript can take snapshots if startup fails or after at least **12 minutes** without an engine update. It checks every 2 minutes and suppresses stationary repeats for 10 minutes. This does not recover a closed app. |
| Phone reboots or Android kills the process | Android can restart the service. A boot receiver and a periodic **15-minute recovery task** can also request a restart with saved configuration and permissions. This is not a 15-minute location schedule or a restart deadline. |
| Battery saver, restricted background usage, or manufacturer task manager | Android may delay location, networking or recovery, or terminate the service. Check the app's background battery settings. No interval is guaranteed while restricted. |
| Poor reception or indoors | The phone may return no fix or one outside the accuracy limit. Move to a clearer area and check again. |

## How to verify Close all

1. Open Momkidcare, sign in and confirm precise and background access. Confirm
   the location service is running **before** closing the app. A notification
   is a useful indicator, but by itself does not prove a server upload.
2. Confirm a baseline report. Wait more than 30 seconds, then open Recent Apps
   and tap **Close all**. Leave Momkidcare closed during the test.
3. Check that the service is still running. In a debug build, look for
   `Task removed; tracking service still active`, then a later
   `Periodic location received`. The first message alone only proves that
   Android delivered the removal callback.
4. Confirm `Native location upload acknowledged` or a new server record
   **after** closing. If stationary, allow at least 10 minutes from the last
   report plus time for the next usable reading. A quick report at closing
   can restart that clock. A later periodic upload, not just the closing
   report, confirms continued tracking.
5. If the service is absent, record that separately from a failed upload.
   Reopen the app and check permissions, battery settings and connectivity.
   Do not include coordinates, addresses or access tokens in test notes.

## iOS and web

The current iOS target does not include the native tracking bridge. iOS and web
use foreground snapshots subject to device or browser permission. Do not expect
Android-style tracking after closing the app or browser tab.

Implementation: [reporting rules](../android/app/src/main/java/com/nannyapp/location/LocationCadence.kt),
[Android service](../android/app/src/main/java/com/nannyapp/location/LocationForegroundService.kt),
[app upload and recovery logic](../src/context/LocationTrackingContext.tsx) and
[shift checks](../src/services/location/LocationTrackingEngine.ts).
