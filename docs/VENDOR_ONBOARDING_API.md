# Momkidcare vendor login and signup

**Base:** `config1.API_HOST/api/v1/vendor` · JSON · HTTP 200 on success.

## 1. Login or register

Everyone uses the **same mobile number field**. If the number is unregistered, save the vendor immediately after OTP verification and show them in **VMS Contact Center → New User**. Start signup automatically, even if they later exit without answering a question.

| Endpoint | JSON request | Behavior |
| --- | --- | --- |
| `POST /auth/send-otp` | `{"mobile":"0000000000"}` | Send or resend for any number. Return `{"success":true}` without revealing registration status. |
| `POST /auth/verify-otp` | `{"mobile":"0000000000","otp":"012345"}` | Verify first, then create or reuse one vendor per mobile. Keep both digit strings intact. No location. |

**Verification response** (new vendor):

```json
{
  "success": true,
  "data": {
    "accessToken": "<access token>", "refreshToken": "<refresh token>", "expiresIn": 900,
    "vendor": {"id": "<vendor id>", "mobile": "0000000000"},
    "isNewUser": true,
    "onboardingProgress": {"nextStep": "personal", "answers": {}}
  }
}
```

Require nonblank tokens and vendor ID, the verified 10-digit mobile, a positive token lifetime in seconds and explicit signup state. Vendor names are optional.

- `isNewUser: true` means **pending**, not necessarily first login. Resume at the first unfinished applicable `nextStep` with all confirmed `answers`.
- `isNewUser: false` with `onboardingProgress: null` means **complete**. Open Home.

## 2. Restore and save

Use `Authorization: Bearer <access token>` for all three calls. No identity fields. Each returns `success: true` with `data.isNewUser` and `data.onboardingProgress`.

| Endpoint | When and what to send |
| --- | --- |
| `GET /onboarding/progress` | Restore on restart or check a timed-out write. After logout or reinstall, OTP verification returns the same vendor ID and saved state. |
| `PUT /onboarding/progress` | On **Next**, send only the completed step, e.g. `{"step":"experience","answers":{"hasWorkExperience":false}}`. Use the returned answers and next step, including after edits. |
| `PUT /onboarding` | At `workplace`, send the saved answers, `preferredWorkArea` and required `location` together. Onboarding itself does not create a job area. |

**Last progress write:** `PUT /onboarding/progress` with `{"step":"residence","answers":{"livesInDelhi":true}}`. Return `nextStep: "workplace"` with the confirmed answers. No location yet.

**Example progress response** after selecting fresher:

```json
{
  "success": true,
  "data": {
    "isNewUser": true,
    "onboardingProgress": {
      "nextStep": "jobs",
      "answers": {
        "fullName": "Demo Name", "age": 25, "religion": "Sikhism", "gender": "Female",
        "hasWorkExperience": false, "previousWork": []
      }
    }
  }
}
```

## 3. Required fields and completion

Validate in order. Arrays must be nonempty and unique when applicable. On edits, keep valid answers, clear incompatible ones and recompute `nextStep`.

| Step | Required fields and allowed values |
| --- | --- |
| `personal` | `fullName`: nonblank. `age`: integer 18–999. `religion`: `Hindu`, `Muslim`, `Sikhism`, `Christian`, `Buddhism`, `Jainism`, `Shinto`, `Judaism`. `gender`: `Male`, `Female`. |
| `experience` | `hasWorkExperience`: boolean. If `false`, set `previousWork: []`, remove `childcareExperience` and skip to `jobs`. If `true`, omit `previousWork` until answered, including after switching from `false`. Never send `null`. |
| `previous` | `previousWork`: `Childcare`, `Other` or both. Require `childcareExperience` only for `Childcare`: `Under 1 year`, `1-3 years`, `3-5 years`, `Over 5 years`. Otherwise omit it. |
| `jobs` | `preferredJobs`: one or more of `Nanny`, `Babysitter`, `Japa Maid`, `Baby Maid`. |
| `hours` | `workingHours`: one or more of `6 hours`, `10-12 hours`, `24 hours`. |
| `residence` | `livesInDelhi`: boolean. Ask directly; never infer from an address. |
| `workplace` | `preferredWorkArea`: `Delhi NCR` for either answer; `Anywhere in India` only if `true`, `Own city` only if `false`. Require `location`: nonblank `address`, numeric `latitude` (-90 to 90) and `longitude` (-180 to 180). |

Resume pending drafts with `Sikh`, `Jain` or `Other` at `personal`. Require a current selection and retain other answers. Never reopen completed profiles. On resume, the server repairs invalid or duplicate `previousWork` entries. Childcare without a valid duration stays at `previous`.

**Final request** · `PUT /onboarding`

```json
{
  "fullName": "Demo Name", "age": 25, "religion": "Sikhism", "gender": "Female",
  "hasWorkExperience": true, "previousWork": ["Childcare", "Other"],
  "childcareExperience": "1-3 years", "preferredJobs": ["Nanny", "Japa Maid"],
  "workingHours": ["6 hours", "10-12 hours"], "livesInDelhi": true,
  "preferredWorkArea": "Anywhere in India",
  "location": {"address": "Saket, New Delhi, India", "latitude": 28.5245, "longitude": 77.2066}
}
```

Only `{"success":true,"data":{"isNewUser":false,"onboardingProgress":null}}` confirms completion. Repeated writes must not reopen signup.

## 4. Errors and location

Display `message`, e.g. `{"success":false,"code":"INVALID_OTP","message":"गलत OTP। फिर कोशिश करें।"}`. Never assume completion on network errors, missing fields, 404 or server failures.

- **400:** Invalid OTP or answers. `OTP_EXPIRED` requires a new code. `INVALID_LOCATION` leaves the draft unchanged. Coordinate limits are inclusive; zero is valid. **401:** Refresh or log in.
- **409:** Reload progress before editing. **429:** Wait before retrying; honor `Retry-After`.

Before final signup, select a Google Places result (no GPS permission) or use current GPS with foreground permission and Google address lookup. No location in step saves. Do not infer `livesInDelhi` or activate tracking. No permission prompt at login or Home.

**After confirmed completion, before Home**, the app separately calls `POST /api/v1/job-location` with the same location and signed-in vendor ID:

```json
{"locations":[{"vendorId":"<vendor id>","locationType":"HOME","address":"Saket, New Delhi, India","latitude":28.5245,"longitude":77.2066}]}
```

Confirm an active record before opening Home. If the save fails, retain the pending location for this vendor on this device. Retry checks Home for an active match before repeating the location request, never the onboarding submission. Ordinary logins do not create job locations. Apply still requires foreground permission and an active saved job area.

## 5. Deployment and CRM

1. Deploy CRM `/webhooks/vendor-registered` first, then OTP and onboarding together. Both servers share the CRM database and webhook secret. MongoDB must support transactions. The app backend derives the notification URL beside `/webhooks/form-lead`. SMS and socket delivery are separate from persistence.
2. Commit OTP consumption and new BD lead creation together. Start in **New User** (`status: 1`) with a pending `vendorSignup` draft and no interaction. Repeat login never resets CRM status.
3. On first verified login or progress access, mark existing leads without `vendorSignup` complete. Preserve pending drafts. On the built backend, `node dist/db/repairPreviousWork.js` counts affected drafts; `--apply` repairs them without changing completed profiles or overwriting concurrent edits.
4. In one atomic write, mark signup complete, save `userProfile.vendorAppProfile` including `location`, and create one readable VMS `app` interaction containing all answers, mobile, address and coordinates. Notify VMS only after commit. No extra interactions for step saves, failures, new logins or retries. Leave historical messages unchanged.
