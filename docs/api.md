# Qless API

All public customer access goes through SECURITY DEFINER RPCs over
PostgREST (`/rest/v1/rpc/<fn>`), callable with the anon key. Staff and
owner flows use the authenticated Supabase client directly (RLS-enforced)
plus server actions.

## Public (anon key)

| Function | Input | Output | Notes |
| -------- | ----- | ------ | ----- |
| `join_queue` | `p_business_id`, `p_service_id`, `p_display_name`, `p_idempotency_key` | ticket row incl. `access_token`, ticket number | Validates queue open + service active; idempotent |
| `get_ticket` | `p_token` | entry fields + `position`, `waiting_minutes` | Token-scoped; unknown token → `Ticket not found.` |
| `cancel_ticket` | `p_token` | `{id, status}` | WAITING/CALLED only |
| `get_availability` | `p_business_id`, `p_service_id`, `p_day` | `[{start, end, available}]` | 15-min grid, business tz; no names leak |
| `book_appointment` | `p_business_id`, `p_service_id`, `p_display_name`, `p_start` | `{id, access_token, start_time, end_time, status}` | Advisory-locked; rejects overlaps/past/horizon/out-of-hours |
| `cancel_appointment` | `p_token` | `{id, status}` | BOOKED + future only |

Errors surface as `P0001` with a human-readable `message` (e.g.
`"Business not found."`, `"That slot was just taken — pick another."`).

## Authenticated (members)

Direct table access under RLS (`queue_entries` full history for members,
`appointments` members-only) plus:

| Function | Input | Output | Notes |
| -------- | ----- | ------ | ----- |
| `call_next` | `p_business_id` | claimed entry or null | `SKIP LOCKED`, members only |
| `transition_entry` | `p_entry_id`, `p_to_status` | updated entry | Enforces transition table |
| `staff_appointment_update` | `p_appointment_id`, `p_to_status` | `{id, status}` | BOOKED → COMPLETED/CANCELLED/NOSHOW |
| `find_profile_by_email` | `p_email` | profile row or null | Authenticated-only; revoked from anon to prevent enumeration |

## Server actions (Next.js, cookie session)

- Team: `inviteMember` (managers may add `staff` only), `removeMember`, `getTeam`.
- Services: create/toggle via `service-manager` actions.
- Hours: `saveHours` upserts all 7 `business_hours` rows (`requireManager`).
- Analytics: `getAnalytics(businessId)` — last 14 UTC days: per-day
  served/cancelled/skipped + avg wait (created→called), arrivals by UTC
  hour, per-service completions + avg service time (started→completed).

## Realtime channels

- `queue_entries`: ticket page subscribes per entry id; staff board
  subscribes `business_id=eq.<id>` wildcard. Both have poll fallbacks.
- `appointments`: staff board subscribes `business_id=eq.<id>`.
