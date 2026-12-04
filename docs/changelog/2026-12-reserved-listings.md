# Reserved listings: ranked last instead of shown as available (Dec 2026)

**Date:** 2026-12-02 (feature), 2026-12-04 (follow-up fixes)
**Scope:** listing feeds, search, the boosted rail, Trending, the AI assistant, the product card, and every place a deal enters or leaves a reserved stage.
**Goal:** a listing reserved for one buyer should never look buyable to everyone else, and the change must add no latency to browsing.
**Verification:**
- All 25 backend suites pass (`npm test`), including 8 new tests.
- The frontend builds and lints clean.
- Checked by hand in Chrome on the local app: the reserved calculator left Limited time deals, showed the tag and ranked last; after the backfill, all 17 VIT listings' flags matched their product pages.

Feature doc: [features/reserved-listings.md](../features/reserved-listings.md).

---

## Summary

| Problem | Fix |
|---|---|
| Only the product page knew a listing was reserved, because it looked the Deal up on each load. Feeds, search, Limited time deals and Trending showed reserved items like any other, and the card offered "Chat with seller". | New `Product.is_reserved`, kept in sync with the Deal at every reserve and release point. |
| Reserved items could sit above available ones. | Feed and search sort on a reserved rank first, in every sort, so reserved listings always come last. |
| Paid "Limited time deals" slots and Trending showed items nobody could buy. | The boosted rail (Home and `/deals`) and Trending skip reserved listings. The AI assistant stops suggesting them. |
| The card didn't say an item was reserved. | Amber "Reserved" tag, a faded photo and a "Reserved" hover button in place of "Chat with seller". Save still works. |

### Follow-up fixes (2026-12-04)

| Problem | Fix |
|---|---|
| Deleting a buyer's account hard-deletes their deals, so a listing they had reserved stayed "Reserved" for good. | `deleteUserPermanently` releases the listings the deleted user had reserved as a buyer. |
| A reserved listing could still earn the Hot deal tag and use one of the campus's few hot slots. | `maybeMarkHot` skips reserved listings, and the per-campus hot count ignores them, so a hot item that gets reserved frees its slot. |
| The product page could show "Hot deal" next to "Reserved". | The chip is hidden while reserved, matching the card. |

## Latency

- No new queries on any read path.
- The reserved rank is computed in a scoring stage that feed and search already run, and their sorts were already in memory.
- The rails gain one condition on records they already read.
- Flag writes run in the background, so no request waits for them.
- No new index.

## Deploy steps

1. Deploy the backend and frontend together. Older frontends simply ignore `is_reserved`.
2. Run the one-time backfill from `backend/` with production `MONGO_URL`:
   ```
   node scripts/backfillReservedListings.js
   ```
   Without it, listings reserved before the deploy keep showing as available until their deal next changes.

The backfill has already been run on the database in `backend/.env` (2026-12-04): 4 listings marked reserved, 20 marked available.
