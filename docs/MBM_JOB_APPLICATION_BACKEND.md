# MBM job applications: per-visit contract

**माँ-शिशु मालिश (Mother and Baby Massage, MBM)** uses the
[existing job application API](./JOB_APPLICATION_API.md). The dedicated
Home card pays **per visit**, not per 10-hour or 24-hour shift.

## Endpoint

```http
POST /api/v1/vendor/job-application/submit
Authorization: Bearer <vendor-access-token>
Content-Type: application/json
```

Use the existing app API, not the VMS or chat host. Identify the vendor from
the authenticated session, not from a phone number or a client-supplied ID.

## Example request

The form opens with no answers selected. This example shows six choices
made by the applicant. The backend must accept
display labels instead of slugs and must not parse the joining preference as a date.

```json
{
  "name": "Example Vendor",
  "phone": "9000000000",
  "jobConcern": "Mother and Baby Massage (MBM)",
  "workingHourType": "प्रति विज़िट",
  "massageType": "माँ और शिशु दोनों की",
  "massageExperience": "1–3 साल",
  "visitTime": "सुबह",
  "dailyHomes": "1–2 घर",
  "preferredWorkStartDate": "1 हफ्ते में",
  "workLocationType": "दिल्ली NCR",
  "myCity": "Noida, Uttar Pradesh"
}
```

## What to accept

The app sends available `name`, `phone` and `email` values from the signed-in
profile without showing contact fields. See the [shared contract](./JOB_APPLICATION_API.md)
for missing contact details. `myCity` is optional. For MBM, accept
`jobConcern: "Mother and Baby Massage (MBM)"` and require
`workingHourType: "प्रति विज़िट"`. These values are fixed by the MBM card;
the vendor does not choose a shift.

All six answers are required. Each is the selected Hindi label, not an array,
numeric index or option ID.

| Form question and ID | Request field | Accepted values |
| --- | --- | --- |
| आप कौन सी मालिश कर सकती हैं? (`massage_type`) | `massageType` | `माँ की मालिश`, `शिशु की मालिश`, `माँ और शिशु दोनों की` |
| मालिश का कितना अनुभव है? (`massage_experience`) | `massageExperience` | `नई हूँ, सीखना है`, `1 साल से कम`, `1–3 साल`, `3 साल से ज़्यादा` |
| आप दिन में किस समय विज़िट कर सकती हैं? (`visit_time`) | `visitTime` | `सुबह`, `दोपहर`, `शाम`, `कभी भी` |
| आप एक दिन में कितने घर जा सकती हैं? (`daily_homes`) | `dailyHomes` | `1–2 घर`, `3–4 घर`, `5 या ज़्यादा` |
| आप काम कब से शुरू कर सकती हैं? (`start_time`) | `preferredWorkStartDate` | `तुरंत`, `1 हफ्ते में`, `15 दिनों में`, `1 महीने में` |
| आप कहाँ काम करना चाहती हैं? (`work_location`) | `workLocationType` | `दिल्ली NCR`, `दिल्ली NCR के बाहर` |

For MBM, `myCity` is the vendor's saved address when available. It does not determine
the selected region. “Outside NCR” does not mean “outside my city”.
Omit `workLocation` for MBM because the
form does not collect a specific work address.

## Validation and storage

- Validate the category, visit type, required fields and allowed labels
  before saving. Reject missing, blank, invalid or conflicting answers. Do not
  supply default answers on the server.
- Save all six answers with the vendor's application. Make them available for
  review alongside the other applications, with the work type shown as
  “प्रति विज़िट”. Return success only after the complete record is saved.
- Japa, Nanny, Babysitter and Baby Maid use `10 घंटे` or `24 घंटे`
  and their existing location rules. Do not
  require MBM answers for those requests or add MBM to the shift-based forms.

## Responses

Use the existing job-application response shape. After CRM saves the message, return HTTP 201
with non-empty `data.message.hi` and `data.message.en`. The app displays the
Hindi message from `data.message.hi`.

```json
{
  "success": true,
  "message": "Application submitted successfully.",
  "data": {
    "message": {
      "hi": "माँ-शिशु मालिश के लिए आपका आवेदन सफलतापूर्वक जमा हो गया है।",
      "en": "Your mother and baby massage application was submitted successfully."
    }
  }
}
```

On validation failure, return HTTP 400 with `success: false` and a
specific, user-readable `message`. For example, if `visitTime` is missing:

```json
{
  "success": false,
  "message": "कृपया विज़िट का समय चुनें।"
}
```

Keep the endpoint's existing authentication. Each accepted POST creates a
new message. On HTTP 502, network loss or timeout, persistence is uncertain;
keep the form filled and do not automatically resend.

## Integration checks

1. Submit the example and verify all six saved values in the review view.
2. Submit a valid `दिल्ली NCR के बाहर` selection with a Noida address. Verify the
   selected region is stored independently of the address.
3. Omit `visitTime`, send `dailyHomes: 2`, or pair the MBM job name with `10 घंटे`.
   Each request must fail without creating an application.
4. Confirm existing 10-hour and 24-hour applications still work unchanged.

Mobile implementation: [API types](../src/services/jobApplicationApi.ts),
[MBM card](../src/screens/home/HomeScreen.tsx), [form template](../src/services/staticFormTemplates.ts)
and [submission handler](../src/components/JobApplicationSheet.tsx).
