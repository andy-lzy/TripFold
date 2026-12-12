# Itinerary import

## Date-heading preview

Open an existing trip, choose **Itinerary → Import plan**, and paste text. Choose **Preview** to parse date headings locally using the trip's existing calendar dates.

```text
## 2026-11-01
- Visit the museum
- Walk the old town

## 2026-11-02
- Harbor walk
```

A date heading is a `YYYY-MM-DD` line with an optional Markdown heading prefix and trailing colon. Lines under a matching heading become editable activities, with a single list marker removed. Text before a date, unrecognized headings and their sections, dates outside the current trip, and headings with no activities become Ideas notes. Trips without calendar dates can capture pasted text as Ideas.

## Free-text preview

**Preview with AI** explicitly sends the draft lines and the trip's calendar dates to Anthropic through `preview-plan`. The Edge Function checks that the signed-in caller is an owner or editor and uses the caller's Supabase permissions to read calendar days. The model returns proposed dates and optional activity tickets by source line number. The client shows the original line text, rejects out-of-trip dates, and shows unassigned or conflicting lines as Ideas notes. This path accepts up to 120 nonblank lines and 12,000 characters per preview. A service failure leaves the draft available for the local **Preview** action.

Configure `ANTHROPIC_API_KEY` in the Edge Function's server-side environment. The default model is `claude-haiku-5-5` and can be configured with `ANTHROPIC_IMPORT_MODEL`. For local development, run `npx supabase functions serve preview-plan --env-file <local-functions-env-file>` with the key in an untracked file. [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Supabase function environment variables](https://supabase.com/docs/guides/functions/secrets)

## Screenshot input

In **Itinerary → Import plan**, use **Choose screenshot** to select one PNG or JPEG up to 4 MiB and check its thumbnail. **Read screenshot** sends the selected image to Anthropic through `preview-plan`. The function requires owner or editor access and checks the decoded image format and size.

The identified text is appended to the editable draft. Review dates and any `[unreadable]` markers before using either preview. If recognition fails, the selection and draft remain available for a retry. This flow uses the same confirmation as pasted text and saves only the reviewed itinerary entries.

## Activity tickets

**Preview with AI** can suggest a ticket when the activity name and confirmation code appear on the same line and the activity can be placed on a trip date. It can also copy a price when that line has an amount next to an explicit currency code, such as `USD 25.50`.

The preview shows the source line next to the proposed details. Choose **Save ticket as booked** for each ticket you want to record. On confirmation, a selected ticket uses the reviewed day as its fixed reservation date and stores the code and any supported price. The ticket appears under **Bookings → Tickets** and any recorded price contributes to **Booking costs**. An unchecked suggestion saves the activity name and day as a regular itinerary entry.

## Preview and saving

The preview labels each activity's destination and counts the Ideas notes. **Back to text** preserves the draft for correction. Confirmation appends the reviewed entries to the existing trip in one write with `source = 'paste_import'`. Activities and opted-in tickets use the same itinerary rows as manual items. Exact times can be entered in the editor.

Confirmation checks the date against the selected day before saving. If trip dates changed, the traveler can return to the text and build a fresh preview. IDs and ticket selections stay stable while retrying an open preview, so retrying a lost save response leaves the original rows in place. Day and item access use the trip's existing Supabase policies.

The Phase 3 plan also includes more booking types and image storage for booking proof. [Roadmap](../roadmap.md#pasted-text-preview-and-import)
