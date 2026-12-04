# Reserved listings: visible, marked, ranked last

When a seller confirms a deal, the listing is **reserved** for that one buyer until the deal completes or falls through. Other students still see it, but it's marked "Reserved", it always comes after available listings, and it's left out of the promotional rails.

Shipped: 2026-12-02. Follow-up fixes: 2026-12-04 (see [the changelog](../changelog/2026-12-reserved-listings.md)).

---

## Why this approach

| Option | Problem |
|---|---|
| Hide reserved listings | On campus, deals often fall through (no-shows, ghosting). Hiding makes the item disappear and come back, breaks shared links, and loses the backup buyers who would step in. |
| Show them like any other listing (the old behaviour) | Buyers open items they can't buy, and the card even offered "Chat with seller". A paid "Limited time deals" slot showed something unbuyable. |
| **Visible, marked "Reserved", ranked after available listings** | Honest. Buyers can still save it as a backup. It never pushes an available item down. |

## What people see

| Surface | Reserved listing |
|---|---|
| Home feed, Explore, Category, Search (every sort: recommended / relevant, latest, price low, price high) | Shown **after every available listing**, with a "Reserved" tag. |
| Limited time deals (Home boosted rail and the `/deals` page) | **Not shown.** If the deal is cancelled while the boost is still running, it comes back by itself. |
| Trending | **Not shown.** |
| Unideals AI suggestions (`searchProducts`, `getTrendingProducts`, `getBudgetBundle`) | **Not suggested.** Asking about a listing by name or id (`getProductDetails`, `compareTwoProducts`) still finds it. Price estimates still count its price. |
| Product card | Amber "Reserved" tag in the top-left (it replaces the Hot deal tag), photo slightly faded. The hover button says "Reserved" instead of "Chat with seller" and isn't clickable; clicking the card still opens the listing. Save (♥) keeps working. The seller's own card keeps "View listing". |
| Product page | Unchanged: "Reserved for another buyer" notice and a disabled "Reserved" button. The reserving buyer keeps their Chat button. No "Hot deal" chip while reserved. |
| Wishlist, My listings | The card shows the "Reserved" tag. |
| Hot deal tag | A reserved listing can't earn it. A hot listing that gets reserved frees its campus slot for an available one. |

**Known limitation:** a seller's boost timer keeps running while the item is reserved and out of the rail. Pausing it is a possible follow-up.

## How it works

### Source of truth

A listing is reserved while one of its deals is in `deal_confirmed`, `pickup_scheduled` or `payment_confirmed`. This is the same set used by:
- `getProductReservation` (product page CTA);
- the single-reservation guard in `confirmDeal`, which allows at most one reserved deal per listing.

The Deal stays the source of truth. `Product.is_reserved` (Boolean, default `false`, no index) is a copy that the feeds can sort on and the rails can filter on without looking up deals.

### Writes: `setProductReserved(productId, reserved)`

`backend/src/services/product.service.js`. It runs one conditional `updateOne` that is **not awaited**, so a deal action never waits for it, and it swallows errors. When the value actually changes, it clears the Trending cache. The Product model's query hooks clear the feed and boosted-rail caches, because `is_reserved` is in `BOOSTED_RAIL_FIELDS` (`utils/boostedCache.js`).

| Event | Where | Flag |
|---|---|---|
| Seller confirms the deal | `deal.service.js` `confirmDeal` | `true` |
| Seller undoes back to Negotiating | `revertDealStage` | `false` |
| Either side cancels **the reserved deal** | `cancelDeal` (only when that deal held the reservation, so cancelling another buyer's chat never clears it) | `false` |
| No-show reported | `reportNoShow` | `false` |
| Reservation expires after the meetup | `runHandoverFollowups` | `false` |
| Deal completes | `finalizeDeal`, in the same write that marks the listing sold | `false` |
| Admin moves an order into or out of a reserved stage | `admin.order.service.js` `updateAdminOrderStatus` | follows the new stage |
| The reserving buyer's account is deleted | `userDeletion.service.js` `deleteUserPermanently` (their deals are hard-deleted) | `false` |

### Reads

- **Feed** (`getAllProducts`) and **search** (`searchProducts`): `reservedRank` (`1` if reserved, else `0`) is computed inside a scoring `$addFields` stage the pipeline already runs. It is the **first** key of every sort. `is_reserved` is sent to the card. A listing without the field ranks as available.
- **Boosted rail** (`getBoostedProducts`) and **Trending** (`getTrendingProducts`): `is_reserved: { $ne: true }` in the match.
- **Card fields:** `is_reserved` is included in the feed, search, wishlist and My listings projections.

## Latency

- **Feeds and search:** no extra query, join or deal lookup. Both pipelines already sort in memory after scoring, so the extra boolean sort key costs effectively nothing.
- **Rails:** one extra condition on records they already read.
- **Deal actions:** the flag write runs in the background and isn't awaited.
- **Indexes:** no new index.
- **Caches:** a reservation change clears the feed and rail caches, exactly as editing or selling a listing already does.

## Upgrading a database: one-time backfill

Listings reserved before this shipped don't have the flag. Run once per environment, from `backend/` with `MONGO_URL` set:

```
node scripts/backfillReservedListings.js
```

- It sets `is_reserved: true` on listings held by a live deal and `false` on every other listing.
- It is idempotent and safe to re-run.
- It writes through the raw collection, so a running server keeps its cached rails for up to 30 s (Trending up to 5 min).
- Re-run it if a background flag write ever failed. The listing only keeps its old position until then.

## Edge cases

| Case | Behaviour |
|---|---|
| Two buyers chatting about one item | Only one deal can be reserved (guard in `confirmDeal`). Cancelling the other buyer's negotiation leaves the reservation alone. |
| Seller unlists, then relists, a reserved item | The flag is kept, because the deal is still active. |
| Hot listing gets reserved | The Hot deal tag is hidden on the card and the product page, and its campus slot is freed. |
| Listing saved before the field existed | Ranks as available until the backfill runs. Available listings never change order because of it. |
| Flag write fails | The listing keeps its previous position. Re-running the backfill fixes it. The product page is always right, because it reads the Deal. |

## Tests

- `backend/tests/deals.integration.test.mjs`, "Reserved listings":
  - confirm sets the flag and undo clears it;
  - cancelling the reserved deal clears it;
  - cancelling another buyer's negotiation keeps it;
  - completion clears it;
  - feed and search rank reserved listings last in every sort, and the boosted rail and Trending skip them.
- `backend/tests/userDeletion.integration.test.mjs`: deleting a buyer frees the listing they had reserved.
- `backend/tests/views.integration.test.mjs`: a reserved listing never becomes hot, and a hot listing that gets reserved frees its slot.

## Files

| Area | Files |
|---|---|
| Model and cache | `backend/src/models/Product.model.js`, `backend/src/utils/boostedCache.js` |
| Writes | `backend/src/services/deal.service.js`, `backend/src/services/admin.order.service.js`, `backend/src/services/userDeletion.service.js`, `setProductReserved` in `backend/src/services/product.service.js` |
| Reads | `backend/src/services/product.service.js` (feed, search, boosted, trending, hot deal), `backend/src/services/assistant.tools.js`, `backend/src/controllers/wishlist.controller.js` |
| UI | `frontend/src/features/product/components/ProductCard.jsx`, `frontend/src/features/product/pages/ProductDescription.jsx` |
| Backfill | `backend/scripts/backfillReservedListings.js` |
