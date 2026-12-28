# Nanny app: Bank Account screen requirements

Please use the same bank records and existing fields as VMS. Changes made in
either app should appear in the other after refresh. The labels below describe
what users see, not new backend field names.

## What the frontend needs

| Screen field | Account card | Add / Edit form |
| --- | --- | --- |
| Bank name | Show above the account type when available. | Optional. Show the saved name and allow users to change or clear it. |
| Account type | Show Savings or Current. | Select Savings or Current. |
| Payment priority | Show Primary or Secondary. | Select Primary or Secondary independently of account type. |
| Account holder’s name | Show the saved name. | Required. Pre-fill on edit. |
| Relationship to account holder | — | Self by default for new accounts. Also supports Mother, Father, Brother, Sister, Spouse and Other. Preserve the saved choice on edit. |
| Account number | Hide all but the last four digits. Show the full number only on eye tap. | Required when adding. On edit, show the masked number and keep the original unless a replacement is entered. |
| IFSC code | Show beside the account holder’s name. | Required. Pre-fill on edit. |
| Branch / bank address | Show below verification status when available. | Optional. Keep separate from the bank name. |
| Verification status | Show Verified, Pending Approval or Rejected. | Read-only. Show the updated status after saving. |
| Bank proof | Offer Download if a proof exists, otherwise Add Proof. | Upload a cancelled cheque or passbook. Show existing files and allow downloads. |

## How the screen should work

- **Account list:** Show the primary account first in dark navy and secondary
  accounts in light grey. Show the account count and disable Add at two accounts.
- **Switch priority:** Allow changes from the card or form. Making one account
  primary makes the previous primary secondary. Making the primary secondary
  leaves no primary. Show “अभी कोई मुख्य खाता नहीं है।” in that case.
- **Verification:** A primary account can still be pending approval. Show it
  first in navy with a Primary badge and Pending Approval status, without
  promising payouts. Approval applies to the whole account, never to priority.
- **Backend:** A masked number ending in four digits is sufficient to display
  an account. For local reveal, include the full number as text, preserving
  leading zeros. If both are sent, the last four digits must match.
  Prevent response caching. Development
  builds allow HTTP or HTTPS; use only test data and test credentials over HTTP.
- **Frontend only:** Show exactly four small lowercase `x` marks followed by
  the last four digits on one line, e.g. `xxxx1234`. Hide the eye button when only
  a masked number is available. If a full number is present, use the supplied
  mask or mask all but the last four digits locally. Toggle visibility
  locally on eye tap. Hide the number again after 30 seconds, on leaving the
  screen or when the app goes into the background.
- **Delete:** Show Delete on every account and require confirmation. The
  current API only permits non-primary deletion. If it refuses, show the
  error and refresh without automatically changing payment priority.
- **Missing data:** Keep the existing empty state when there are no accounts.
  Never show sample data. If loading or saving fails, show the error instead
  of reporting an empty list or a successful change.

## Approval and payment preference

Review is manual and applies to the whole account. Reviewers need **CRM Edit**
permission and access to that vendor, not a particular job title. To preview
proofs in VMS, open **CRM → expert → Clients & Payments → Payments →
Primary/Secondary → View passbook**. This is not an approval control.

| Action | Expected result |
| --- | --- |
| Add or change details in the nanny app | Adding submits a request to add the bank account. Changed details go back for account review. |
| Change priority | Use only `isPrimary` for cards, switches and forms. The change is immediate, even during verification. Demotion does not select another account. |
| Reject | Clear primary status. Show the reviewer’s reason. Correct details or upload a replacement proof on the same account to resubmit. |
| Append proof to a verified account | Verification stays unchanged. Do not delete verified proofs or the last proof. |
| Create or edit from VMS | VMS-created accounts start verified. VMS edits do not reset verification. |

Before a switch or a form save that changes priority, the app explains the
effect and asks for confirmation. Cancelling sends no request.
Rejected accounts must be corrected before switching.

Card switches and priority-only edits use
`PATCH /api/v1/vendor/bank-accounts/:accountId/toggle-primary` with **no body**.
The app uses the updated list returned by the server. Creating an account or
changing details and priority together still sends the selected preference
with the form. The app refreshes after other writes or uncertain results,
without automatically repeating the write. Use the header refresh button to
check a review decision. The app never sends a vendor ID or review decision.

## What is still missing

**Primary deletion:** The backend must allow deletion of an active primary
for this action to succeed directly. Until then, switch it to secondary first.

1. **VMS review controls:** CRM has approve and reject handlers, but the inspected
   VMS UI lacks a pending review queue and approve/reject actions. Add permission-
   checked actions, require a rejection reason and refresh the vendor record.
2. **Payout policy:** Confirm what happens to payments when no verified primary
   exists, including while a previously active account is under review. Do not
   assume a fallback account or promise a payout date.
3. **VMS verification enforcement:** Align the VMS toggle and set-primary rules.
   The toggle can currently bypass the verification check. The payout service
   must validate eligibility independently before transferring money.
4. **Nanny notifications:** CRM agent events do not notify the nanny. Review
   decisions currently require a list refresh. A nanny notification channel is
   needed if automatic updates are required.
5. **Deployment and live verification:** Release builds and the production
   backend require a trusted HTTPS API host. Enforce TLS
   at the edge, trust only the configured proxy and prevent response caching.
   Verify private proof storage access and migrate older CRM proofs outside
   the supported vendor/account folder if they must be downloadable. Keep all
   storage credentials server-side. Test upload, review, rejection, resubmission,
   download and priority changes against the deployed service.
