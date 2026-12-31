# Job applications: mobile integration

Two forms share one endpoint. Both send English job names and Hindi answer
labels in the existing fields. The [MBM card](./MBM_JOB_APPLICATION_BACKEND.md)
is per visit, never a shift.

**Backend change required:** The previous contract validated slugs and an ISO
date. Accept the labels below instead, including the relative joining preference
in `preferredWorkStartDate`. Store and display that preference as text in CRM;
no calendar date was collected. Do not calculate one or parse the field as a date.

## Request

Before applying, the app checks foreground location access and an active saved
job area. The server must verify that the signed-in vendor has an active area;
an address in the form is not proof.

`POST /api/v1/vendor/job-application/submit` as JSON with the signed-in
vendor's bearer token. Both development and release builds use `API_BASE_URL`
from [config.ts](../src/constants/config.ts), not an environment variable.
Set the HTTP or HTTPS origin without a trailing slash or `/api/v1`.
Use HTTPS for real vendor data; HTTP does not encrypt tokens or form details.

Both forms are selection-only. The app includes the signed-in vendor's
available `name`, `phone` and `email` in the submission without showing
contact inputs. Blank or unavailable fields are omitted, not sent as `null`.
The published backend contract requires name and phone. To accept incomplete
profiles, the backend must resolve missing details from the signed-in vendor
or make those fields optional. Otherwise the app displays the HTTP 400 message.

MBM requires all six answers, sends the saved address as `myCity` when
available, and never sends `workLocation`.

### Shift fields

| Field | Contract |
| --- | --- |
| `jobConcern` | `Japa`, `Nanny`, `Babysitter` or `Baby Maid`. |
| `workingHourType` | `10 घंटे` or `24 घंटे`. |
| `workLocationType` | `दिल्ली NCR`, `अपने शहर में`, `NCR` or `पूरे भारत में कहीं भी`. Delhi NCR 10-hour applications use `दिल्ली NCR` without asking. |
| `preferredWorkStartDate` | `तुरंत`, `1 हफ्ते में`, `15 दिनों में` or `1 महीने में`. |
| `myCity` | Omitted because the saved address is not a separate city name. |
| `workLocation` | Saved address if available for a local choice (`दिल्ली NCR` or `अपने शहर में`). |

```json
{
  "name": "Example Vendor",
  "phone": "9000000000",
  "jobConcern": "Baby Maid",
  "workingHourType": "24 घंटे",
  "workLocationType": "पूरे भारत में कहीं भी",
  "preferredWorkStartDate": "1 महीने में"
}
```

Omit unused fields. The token determines the conversation, not the
contact phone number. The app sends no vendor ID, form ID,
webhook secret, HTML or socket event.

## Confirmation

- Submit once and disable the button while pending. Each accepted request
  creates a separate **Job Application (Nanny App)** message in Contact Center.
- Only HTTP 201 with `success: true` and nonblank `data.message.hi` and
  `data.message.en` confirms success. Display the Hindi message in the app.
  Do not wait for a socket event or message ID.
- For HTTP 400, retain the form and display the server's validation message.
  HTTP 401 uses the shared token refresh or sign-in flow.
- For HTTP 502, timeout, connection loss or an invalid confirmation, keep
  the answers and show “Submission could not be confirmed. Please check
  before resubmitting.” Never resend automatically: CRM may have saved it.

Deploy CRM before the app backend. Only the backend calls the CRM webhook
and verifies its persisted message ID. CRM owns storage, unread counters,
timestamps and realtime notifications.
