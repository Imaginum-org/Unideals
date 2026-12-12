# Night Mart 🌙: Feature Spec (Unideals)

> **Name:** students see it as **Night Deals** (v1.4). "Night Mart" stays the code and admin name (`/night`, `nightMart` files, the admin portal).
> **File:** `docs/features/night-mart.md` | **Version:** 1.5 | **Status:** Built (MVP Phase 1). Off on every campus until an admin turns it on. See **As built** below for where the build differs from the original draft.
> **Date:** 2026-12-04 (v1.5: 2026-12-07)
> **Stack:** Frontend React 18 + Vite 6 (`frontend/`) | Backend Express 5 + Mongoose 9 (`backend/`) | Admin portal (`../Unideals-Admin`)
> **Scope:** MVP Phase 1. Phase 2 and later are listed in §19.
> **Pilot campus:** VIT Vellore (`vit-vellore`). Hostels, timings and rules are **admin-configurable for every campus**. Nothing here is hard-coded to VIT.

---

## As built (2026-12-04)

The feature was built from this spec. Where the build differs, **this section wins** over the sections below.

### v1.5 changes (2026-12-07): these win over everything else in this file

- **Opening hours are 21:00 → 09:00** (`NIGHT_DEFAULTS.closes_at` and the `Campus.night_mart.closes_at` default are `"09:00"`; 12 h is still within the 1–12 h admin limit). Campuses that saved their own `closes_at` keep it.
- **Posts stay up for 2 nights** (`NIGHT_POST_NIGHTS = 2` in `config/nightMart.js`). There's no timer to pick any more: the composer's "Keep it up for 30 min / 1 h / 2 h" is gone, `ttl_minutes` in the request is ignored, and `post_ttl_minutes` in the admin settings is unused (kept so old settings still validate). `postEndsAt()` in `utils/nightMart.js` gives the end: closing time of the night it's posted in (or the next night, if posted during the day), plus one more day. It uses the **schedule only** (never an override or `NIGHT_MART_ALWAYS_OPEN`), so a post from 10 PM Mon (or 2 PM Mon) ends 09:00 Wed. A post from last night stays in the feed tonight. The "you just posted this" duplicate check now looks at all open, unexpired posts, not just tonight's. `return_by` must be before the post ends. Chats go read-only `chat_grace_hours` after the **post** ends (`read_only_after = expires_at + grace`). `GET /status` returns `postNights` and `postEndsAt` (in place of `ttlChoices`/`defaultTtl`). Cards show "2 nights", then "Last night", then minutes left; the composer, post page, Your posts, and the browse and locked pages all say "stays up for 2 nights".
- **Admins can use Night Deals at any time** (`user.role === "admin"`, `hasNightAdminAccess`). Outside the hours `isOpen` is `true` for them, `publicOpen` is the real window and `adminAccess: true`; writes go through `assertNightUsable`. They still only see **their own block**. The header shows an "Admin view" pill and the hero says when it opens for students.
- **Students get a locked page outside the hours** (`components/NightLocked.jsx`, rendered by `NightLayout` when `status.enabled && !status.isOpen`): moon with a lock, a live countdown (hours/mins/secs on the server clock) to `opensAt`, the hours, "Posts stay up 2 nights", their block, "Back to Unideals", "Your night posts" (→ My listings → Night Deals) and an alerts link. When the countdown ends it refreshes the status and the page opens. Paused blocks get the same page, worded "paused". `useNightStatus` follows `publicOpen` for its open/close timer.
- **Light mode.** Night Deals opens **dark** by default; the sun/moon switch (`NightThemeSwitch`, header and locked page) toggles light, remembered per device in `localStorage` `unideals:night-theme` (separate from the main site's theme). `NightLayout` holds `forceDark()` or the new `forceLight()` lock from `ThemeContext` (the student's own theme is never changed). Colours are `nd-*` Tailwind tokens backed by CSS variables (`--nd-*` in `styles/index.css`: light values on `:root`, navy values on `.dark`), so every night component follows the `dark` class. The theme flip uses the same circular view-transition as the main toggle.
- **Square choice buttons.** Filters (All / Has / Needs / Cash ⇄ UPI), modes, meet points and quick amounts use the Sell form's square, blue-outlined choices (`chipCls`, `optionCls`, `choiceCardCls` in `ui/nightUi.js`).
- **Header (v1.5):** built like the main navbar, and in light mode with its exact colours: wordmark (back to Unideals) | block pill (the campus pill's look: grey fill, no border) | search | divider, a "Unideals" button (the main navbar's Night Deals button, mirrored), round light/dark, Your posts and Chats icons, divider | Post (the Sell button's look) + avatar. Phones: back, mark, block, light/dark, Chats. The tab bar's last tab shows the Unideals logo. Light mode uses the main site's colours (page `#F7F8FA`, white cards, `#E1E5EA` borders) with no sky; category tiles copy `Category.jsx` (a shadow on hover, no border colour change; the picked tile has a plain blue border).
- **Chats open the small chat box** (the main navbar's `MsgDropdown`, now exported from `Header.jsx` with `title`, `emptyText` and `viewAllLabel` props) titled "Night chats", loading `GET /api/conversations?kind=night&limit=5`; a row opens that chat, "View all chats" opens `/chat`. `getUserConversations` takes `kind = all | night | product` (`unreadTotal` then counts only those rows, so the night box never publishes it as the global badge).
- **No full-screen transitions.** Post buttons and the ways back to Unideals change pages normally (an earlier colour sweep was removed at the product owner's request). Only the light/dark switch keeps the site's circular theme reveal, the same as the main theme toggle.
- **Meet spot like the Sell page's Pickup.** The composer's "Meeting up" shows a Block card and a **Meet spot** dropdown: the block presets (Block lobby, My floor, Your floor, Night canteen) plus the student's own saved pickup spots (`GET /api/pickup-spots`), with "Add pickup spot" (the same `PickupSpotModal`, saved with `createPickupSpot`, max 3) and "Manage spots". A saved spot is posted as `meet_point: "spot"` with `meet_spot: { name, detail }` (new `NightPost.meet_spot`; text cleaned like the note, so room and phone numbers are masked, and screened; a blank name is refused). The post page, the chat's `NightDealBar` and the first chat message show the spot's name (and detail).
- **Photo from your phone.** The composer's photo box has the Sell page's "Upload a file | Use your phone" switch; the phone side is the same QR handoff (`PhoneHandoffCard`, one photo). Phone photos land in the student's own upload folder, so the post accepts them; a new phone photo replaces the current one.
- **My listings and Orders have a Night Deals section** (`?section=night`, a Marketplace | Night Deals switch shown only on campuses with it on; `components/account/`). My listings → Night Deals lists my night posts from the last 30 days (`GET /my-posts?scope=all`) with All/Live/Ended filters, the chats on each and a Close button. Orders → Night Deals lists my night chats for the Buying or Selling side (`GET /my-deals?role=buying|selling`: `deals[]` plus `counts`) with All/Active/Completed/Cancelled and an Open chat button. "Buying" = I receive the item or the cash notes.
- **Local testing:** `NIGHT_MART_ALWAYS_OPEN=true` keeps it open for everyone, so students never see the locked page. Remove it (or set `false`) and restart to see the student lock.

**Data model**
- **Night chats reuse `Conversation.product_id`** to hold the `NightPost` `_id`, with `kind: "night"`. The existing unique index `{ buyer_id, seller_id, product_id }` therefore already gives "one chat per post per pair", and two different posts between the same pair get two chats. There is **no `night_post_id` field and no index migration** (§6.6 and §18 step 2 are superseded).
- Night chat fields live in one `night` subdoc on `Conversation`: `post_type, title, price, quantity, cash_direction, cash_amount, hostel_code, night_key, started_by, started_at, status, done_by, done_qty, done_at, cancelled_by, no_show_by, read_only_after`. `product_snapshot.title` is also set, so the chat list and chat search work unchanged.
- `night.started_at` is the server time the chat opened. The 15-minute no-show rule counts from it.
- The once-a-night "Night Mart is open" alert is claimed per block (`Hostel.night_mart.last_announced_night`), so two server instances never both send it.
- Offer quantity: `remaining` goes down atomically and never below 0. If the giver enters more than is left, Done takes what is left.

**Student API (`/api/night`, all behind `auth`)**

| Method & path | Purpose |
|---|---|
| `GET /status` | Window, eligibility, my block, limits, tonight's counts, `serverNow` |
| `GET /hostels` | Blocks I can pick (eligible types only, resident buckets) |
| `PUT /hostel` · `POST /hostel/change-request` (multipart `proof`) · `DELETE /hostel/change-request` | Set, request a change, cancel the request |
| `PATCH /preferences` · `POST /rules/accept` | Alerts, floor, show floor, day scholar · accept rules |
| `GET /feed` · `GET /my-posts` | My block's live feed (`?type=&category=&q=&cursor=`; `q` is a title search, max 60 chars) · my recent posts with their chats (still up or from the last 3 days; `?scope=all` = last 30 days) |
| `GET /my-deals` | My night chats for Orders (`?role=buying\|selling`), with `counts` (v1.5) |
| `GET /posts/:postId` | One post for the post page. My block only (another block's post is `NIGHT_POST_NOT_FOUND`). Works while closed for my own posts and posts I have a chat on; anyone else gets `NIGHT_POST_CLOSED` once it ends. Adds `live` |
| `POST /posts` · `PATCH /posts/:postId` · `POST /posts/:postId/close` | Create, edit, close |
| `POST /posts/:postId/respond` · `POST /posts/:postId/report` | Open the chat · report the post (reasons in §6.7; same block or in a chat with it) |
| `POST /threads/:conversationId/done` · `/cancel` · `/no-show` | Night chat actions |

Night post reports go through `POST /api/night/posts/:postId/report`, not `report.routes.js`. Duplicates are refused in the service (`ALREADY_REPORTED`) because the `Report` unique index only covers products and users. A post is hidden automatically at 3 pending reports. In the admin Reports queue, **Resolve** keeps it hidden and **Dismiss** puts it back if its night isn't over.

**Admin API (`/api/admin`, access key `nightMart`, campus-scoped)**

| Method & path | Purpose |
|---|---|
| `GET` / `POST /night-mart/campuses/:campusId/hostels` · `POST …/hostels/bulk` | List / add blocks · add a letter range (`prefix`, `from`, `to`, `skip`) |
| `PATCH` / `DELETE /night-mart/hostels/:hostelId` | Edit, deactivate, pause · delete (only with no residents) |
| `GET` / `PATCH /night-mart/campuses/:campusId/settings` | Settings + live window + counts · save settings |
| `POST /night-mart/campuses/:campusId/override` · `POST …/repick` | Force open/closed until a time · open the re-pick window |
| `GET /hostel-requests` · `GET /hostel-requests/:id/proof` · `PATCH /hostel-requests/:id` | Block-change queue · private photo (no-store, audited) · approve/reject |
| `GET /users/:id/night-mart` · `PATCH /users/:id/hostel` · `PATCH /users/:id/night-ban` | User summary · set/clear block · pause/restore |
| `GET /night-mart/posts` · `PATCH /night-mart/posts/:postId` | All night posts with filters · hide/restore |

`GET /admin/attention` also returns `pendingHostelRequests` (sidebar badge and header inbox).

**Frontend (student)**: Night Mart is a **separate section** with its own layout (`features/nightMart/layout/NightLayout.jsx`), not a page inside the main header:
- Routes (login required): `/night` (browse), `/night/new?type=offer|request|cash_swap` (post form), `/night/post/:postId` (post page), `/night/mine` (your posts and their chats).
- **Dark by default, light on request (v1.5; it was always dark).** Entering the section calls `forceDark()` (or `forceLight()` if the student picked light) from `ThemeContext` (a counter, so the saved theme in `localStorage` is never changed) and puts `.night-mode` on `<html>`. That class keeps the brand blue accent (`#3838EC`), gives selects and sheets a navy surface, and sets the browser `theme-color`. Leaving restores the student's own theme. Night chats in `/chat` also force dark while open.
- **Same UI as the main site, on a night palette (v1.3).** Shared tokens live in `features/nightMart/ui/nightUi.js`: Sell-button shapes (`BTN_PRIMARY` etc.), the panel surface, chips, the section heading, the page gutter. Palette: page `#070A16`, surfaces `#12162A`, inputs and chips `#1A1F38`, borders `#232A45`.
  - Night header built like the main navbar: the floating rounded bar, the Unideals wordmark (back to Unideals) | **my block** where the campus pill sits, built like the main campus pill (building icon, "MH P Block", a lock once it's locked; while the one free change is open it shows a chevron and opens `BlockPicker`), the main-style search (rotating placeholder words, Ctrl/⌘ K), icon buttons (Your posts, Chats, leave), the Sell-style "Post +" button and the avatar, which opens the **same profile menu as the main navbar** (`ProfileDropdown`, exported from `Header.jsx`, recoloured by `html.night-mode .profile-dropdown`). On phones: back, the mark, the block pill, Chats, and a search row on `/night`. Open/closed and the block show as plain text in the hero's trust row, not as chips.
  - Phone tab bar built like `MobileTabBar` (pill behind the active tab, the rounded ＋ button in the middle): Night Mart, Your posts, ＋, Chats, Unideals. A fixed star-field backdrop (`NightSky`).
- **Browse laid out like the Unideals home:**
  - A hero in the `HomeHero` layout: rounded banner, curved light shapes, the headline with the hand-drawn underline, white and glass buttons (Post to your block / I need something / Cash ⇄ UPI), and the trust row. On `lg` it shows the animated scene `NightHeroArt`: a glowing crescent that rocks, a shopping bag swinging from its tip, twinkling stars, a shooting star, a hostel block with flickering windows and floating post cards. Plain SVG and CSS (`nm-*` keyframes in `styles/index.css`), all stopped under `prefers-reduced-motion`. Phones get the glowing mark instead.
  - "Shop by Category" with the same tile box as the main `Category.jsx` (9:8 tile, icon, label, hover border), drawn with new flat illustrations in the `CategoryIcon` palette (`NightCategoryIcon`).
  - Type tabs (All / Has / Needs / Cash ⇄ UPI), title search, and the card grid. `NightGridCard` has the same frame, photo ratio, type scale (`pc-*`), price row with "Save N%", hover "Chat with seller"-style reply button and avatar/tick footer as `ProductCard`. Narrow cards shorten the cash badge (container query). Filters live in the URL (`?cat=&type=&q=`); live socket posts that don't match the filters are ignored.
- **Post page** laid out like a product page: big picture, badges, price/MRP, time and quantity left, the reply/open-chat button (or Close for my own post), note, meet point/floor/return time, the author card (first name, tick, night deals done), safety tips, Report, and "More from your block" in the same category. Price/quantity edits and removals arrive live over the socket.
- **Posting is a full page** (`pages/NightNewPost.jsx`, v1.3; it was a pop-up): sections for the kind of post, details (mode chips, title with quick ideas, category tiles with the `NightCategoryIcon` art, quantity/price/MRP), an optional photo (tap or drop; uploaded on pick, deleted again if you remove it, switch to a cash swap or leave without posting) and meeting up (meet point, how long it stays up, note). Cash swaps get direction cards, quick amounts and the safety note. A live preview (`NightGridCard` with `preview`) and the Post button sit in a sticky right column on desktop; on phones the button is pinned to the bottom and the tab bar is hidden. Every "Post" button goes to this page (`openComposer(type)` navigates); after posting you land on the new post. If you're not set up or it's closed, the page says so (`NightSetupCard`).
- **Picking the block is a full-screen step** (`components/BlockGate.jsx`, v1.4) in the same format as `CampusGate` and `GenderGate` (logo, welcome line, selectable cards with a check, one Continue). It's asked **once at the start**, right after campus and gender (`MainLayout` + `useStartBlockGate`), only if the campus has it on, the student has no block and hasn't said they're a day scholar; it can be skipped ("Skip for now") or answered "I don't live in a hostel" (`day_scholar: true`). The answer is remembered per account on the device (`unideals:block-gate:<userId>`). Inside Night Deals the same screen (night palette, no skip, "Back to Unideals") replaces the old setup card whenever the block is missing or must be picked again (`HOSTEL_*` blockers). `BlockPicker` stays for changes from Settings and the header pill.
- The category row starts with **All** (a four-tile icon) instead of "Everything" with a moon.
- Entry points: a **Night Deals button in the main navbar** (shaped like the navbar's own icon buttons, with a very light grey fill (`#F4F5F7`; white at 6 % in dark mode) so it stands out a little: a flat gold moon with the bag in the text colour (`NightMartIcon duo`) and the "Night Deals" label on wide screens; no status dot; a 40 px round icon button on phones). It's no longer in the avatar menu, the desktop account sidebar or the phone Profile list (v1.4); other entry points: the Home banner (night-sky strip) only while it's open; Settings tab "Night Deals" (still `/settings?tab=night-mart`); in chat, night threads show `NightDealBar` instead of the deal card, have no ₹ offer button, no `/offer`, `/spot`, `/listing` or `/meet` commands, report the post (not a listing), and lock the composer after `read_only_after`. Chat listens for `night:thread` socket events.

**Admin portal**: sidebar group **Night Mart** with *Blocks & Settings* (`/night-mart`), *Night Posts* (`/night-mart/posts`) and *Block Requests* (`/night-mart/requests`, badge); a Night Mart section in the user drawer; Night posts as a Reports queue type.

**Turning it on for a campus**
1. `cd backend && npm run seed:campuses && npm run seed:hostels` (seeds `vit-vellore` with MH A–T and LH A–H, Night Mart off; idempotent).
2. In the admin portal, give staff the **Night Mart** access section (Roles & Access) if they aren't Super Admins.
3. Night Mart → Blocks & Settings → pick the campus → fix blocks (deactivate letters that don't exist, add floors/zones) → switch **Night Mart is on** → Save.
4. Tests: `npm run test:night-mart` (65 tests) and `npm test`.

**Always open (no 9 PM window):** set `NIGHT_MART_ALWAYS_OPEN=true` in `backend/.env` and restart the server. Every campus that has Night Mart **enabled** is then open all day (`reason: "always_open"`). Campus off, a paused block and an admin *force closed* still win. The window's `closesAt` rolls 24 h ahead, so nothing is cut at 9 AM; posts still end after 2 scheduled nights (v1.5). `opensAt` is only set inside the real scheduled window, so the "it's open" push still goes out at the scheduled time and not at noon. Nightly limits (`posts_per_night`, etc.) count per `nightKey`, which outside the window is the date of *now − 12 h*. Keep it `false` in production (`.env.sample` documents it).

**Post photos (optional):** offers and requests can carry one photo, `image: { url, file_id }`, uploaded through the normal signed ImageKit upload. The server only accepts URLs under `${IMAGEKIT_URL_ENDPOINT}/unideals/<authorId>/` with a valid `file_id`, so a post can't point at someone else's file or another host. Cash swaps never show a photo. Like the title, the photo is locked once someone has replied. The composer uploads on pick and deletes the upload if the post is never made. The nightly cleanup job deletes photos from ImageKit before the post is purged. This reverses the original "no images in the MVP" decision in §3 at the product owner's request.

**Test mode (open outside 9 PM):** `npm run night:test-mode -- on [campus-slug] [hours]` turns Night Mart on and adds a *force open* override (default `vit-vellore`, 72 h, max 31 days). `npm run night:test-mode -- off` switches it off and returns to the normal schedule; `-- status` shows the current state. A running server picks it up within ~15 s.

---

## 1. Problem and goal

At VIT Vellore the hostel gates close at **9 PM**, and so does the main gate. After that:
- Students can't leave their block. Swiggy and Zomato can't reach them.
- Every block's WhatsApp group (E-block group, M-block group…) fills up with:
  - *"anyone has Maggi? will pay"*, *"need a kettle for 20 min"*, *"selling 4 Lays ₹20 each"*
  - *"need ₹500 cash, will UPI"*, because the night canteen in some blocks (M block, P block…) takes **cash only** and most students only have UPI.

WhatsApp groups work, but they have problems:

| Problem | Why |
|---|---|
| Messages get lost | 200 people, one thread, no "fulfilled" state |
| No accountability | No ratings or reports, and you can't tell who is actually in the block |
| Cash-swap scams | Fake UPI screenshots and "send first" scams, with nobody to report to |
| Privacy | Phone numbers are exposed to the whole group, and people share room numbers in public |
| Restricted items | Nothing stops it |

**Goal:** a small marketplace that only opens **after the gates close** and is **scoped to your own hostel block**. It lets you sell, request, lend and swap cash ⇄ UPI with block-mates, with the trust layer Unideals already has (verified accounts, chat, reports, moderation).

**Non-goals (MVP):**
- Food delivery or runners across blocks. People can't leave the block, so the feature doesn't pretend they can.
- In-app payments or escrow. Payment stays off-platform (cash/UPI), as in the main marketplace.
- Any platform fee or commission on night deals.
- Changes to the daytime marketplace. Night Mart is a separate space.

---

## 2. Final concept (locked)

**Name: `Night Mart 🌙`.** Route `/night`, API `/api/night`.

| Primitive | What it is |
|---|---|
| **Hostel block** | Every hostel resident sets their block once (e.g. *MH E Block*). It's locked after that. Hostels are created per campus by admins (§3). |
| **Night window** | Night Mart opens and closes on a per-campus schedule, **21:00 to 06:00 IST by default**. Outside the window you can't post, browse the feed or reply. The time is always the server's time (§4). |
| **Block feed** | You only ever see posts from **your own block** (or your block's *zone*, if an admin groups connected blocks). The server works out the block from your account and never from the request. |
| **Night post** | A short post that disappears on its own. It has one of three types (below). It expires after its own timer (2 h by default) or when the window closes, whichever comes first. |
| **Night chat** | Tapping "I can help" / "I want this" opens a 1-to-1 chat (the existing chat system, `kind: 'night'`). You meet at the block lobby or a floor corridor, and both people tap **Done**. |

**Three post types:**

| Type | Example | Fields |
|---|---|---|
| `offer` (I have) | "5 Maggi packets, ₹20 each", "Kettle to lend till 11:30", "Free: half a bread loaf" | mode `sell` / `lend` / `free`, qty, price per unit, optional MRP |
| `request` (I need) | "Need 2 Maggi", "Need an iron for 15 min", "Anyone has a Type-C charger?" | mode `buy` / `borrow`, qty, max price (optional) |
| `cash_swap` (Cash ⇄ UPI) | "Need ₹500 cash, will UPI", "Have ₹1000 cash, want UPI" | direction `need_cash` / `need_upi`, amount |

~~**Not in the MVP:** images on night posts.~~ *Changed in v1.2: one optional photo per post (see "Post photos" in As built). The privacy risk (room doors, faces, ID cards) is handled by the existing report flow; screen photos in moderation if it becomes a problem.*

---

## 3. Hostels: admin-managed and per campus

Every campus has different hostel names. VIT Vellore has MH A–T and LH A–H. VIT Chennai, Bhopal, Amaravati and future campuses have their own. So hostels are **data that admins manage**, not constants in code.

### 3.1 The `Hostel` collection (new)

One document per block.

| Field | Meaning |
|---|---|
| `campus_id` | The campus this block belongs to |
| `code` | Stable short key, unique per campus, e.g. `MH-E`, `LH-A`. Can't be changed after creation (like campus slugs) |
| `name` | Display name, e.g. "Men's Hostel E Block". Admins can rename it freely |
| `type` | `mens` / `ladies` / `mixed`. This decides who may live there (§5.2) |
| `zone` | Optional. Blocks with the same zone **share one feed** (e.g. two blocks that are physically connected). A zone can't mix `mens` and `ladies` |
| `floors` | Optional floor count, used for the floor picker |
| `night_mart` | Per-block override: `enabled`, `opens_at`, `closes_at`. For example, the LH curfew may differ from the MH curfew, or a block can be piloted or paused on its own |
| `is_active` | Soft-off. A block with residents is never hard-deleted |
| `sort_order` | Display order in pickers |

### 3.2 VIT Vellore seed (`backend/src/seeds/hostels.seed.js`, new)

| Hostel | Codes | Type | Count |
|---|---|---|---|
| Men's Hostel (MH) | `MH-A` … `MH-T` | `mens` | 20 |
| Ladies' Hostel (LH) | `LH-A` … `LH-H` | `ladies` | 8 |

- Display names follow the pattern `"MH E Block"` / `"LH A Block"`.
- The seed creates the **full letter ranges given**. If a letter doesn't exist on campus (for example if there's no MH I or MH O block), an admin **deactivates it in one click**. Real block names, floor counts and zones are filled in from the admin portal (§12), not in code.
- Other campuses start with **no hostels and Night Mart disabled**. An admin adds their blocks from the portal, using single add, "add a range" (prefix `MH` + letters `A`–`T`) or CSV paste, and then switches the campus on.

### 3.3 Admin rules for hostels

- `code` is unique per campus and immutable. Renaming `name` updates the denormalised `User.hostel.code` label and nothing else breaks, because users reference blocks by `_id`.
- **Deactivating** a block hides it from pickers. Residents are asked to pick again (for free) the next time they open Night Mart. Their open posts close.
- **Changing a zone** re-stamps the `feed_key` of that block's open posts in the same admin action, so no post is stranded in an old feed.
- A campus **can't be switched on** for Night Mart until it has at least one active hostel.

---

## 4. The night window

### 4.1 Config (per campus, overridable per block)

Stored on `Campus.night_mart` (see §6.1) and editable from the admin portal.

| Setting | Default | Notes |
|---|---|---|
| `enabled` | `false` | Master switch per campus |
| `timezone` | `Asia/Kolkata` | All window maths happens in this zone |
| `opens_at` | `"21:00"` | When the gates close |
| `closes_at` | `"09:00"` (v1.5; was `"06:00"`) | When Night Deals closes. If `closes_at` is earlier than `opens_at`, the window crosses midnight |
| `post_ttl_minutes` | `120` | **Unused since v1.5**: posts stay up for 2 nights. Kept so old settings validate |
| `chat_grace_hours` | `12` | Night chats stay writable this long after close, for "I'll pay you in the morning". After that they're read-only |
| `quiet_from` | `"01:00"` | No block alerts from this time until close. Direct chat messages are still delivered |
| `override` | `{ mode: 'auto' }` | `force_open` / `force_closed` with an `until` time and a `reason`. Used for fest nights, exam weeks, holidays and incidents |
| `repick_until` | `null` | Re-pick window for the yearly room reallocation (§5.3) |

Validation:
- `opens_at` must differ from `closes_at`.
- The window must be between 1 h and 12 h long.
- `HH:mm` must be 24-hour format.

### 4.2 Rules

1. **Only the server's clock counts.** Every write and every feed read calls `getNightWindow()`. The client never decides whether Night Mart is open. Its countdown uses `serverNow` from `GET /api/night/status`.
2. **Never use `Date#getHours()`**, because it reads the process timezone. The job registry runs in **UTC by default** (`backend/src/jobs/jobRegistry.js:13`, `JOBS_TIMEZONE`). Window maths must use `Intl.DateTimeFormat` with the campus `timezone`. No new date library is needed; the backend has none today.
3. **`night_key`** is the local date of the evening the window opened (e.g. `"2026-12-04"` for 21:00 Dec 4 → 06:00 Dec 5). Per-night limits, "my posts tonight" and analytics all key off it. As a result, **limits don't reset at midnight**.
4. **Post expiry** (v1.5) = closing time of the night it's posted in (or the next night) + 1 day, from the schedule (`postEndsAt`). Feed queries always filter `expires_at > now`. They never trust a background job to have flipped the status.
5. **Order of precedence:** campus `override` (if `until` is in the future) → block `night_mart.enabled=false` (that block is closed) → block `opens_at`/`closes_at` → campus `opens_at`/`closes_at`.

### 4.3 Reference implementation (`backend/src/utils/nightMart.js`, new)

```js
// Pure + unit-testable. NEVER reads process TZ.
const hm = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

const localParts = (date, timeZone) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return { ymd: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
};

export const getNightWindow = ({ campus, hostel, now = new Date() }) => {
  const cfg = campus?.night_mart;
  if (!cfg?.enabled) return { enabled: false, isOpen: false };
  const ov = cfg.override;
  if (ov?.mode === "force_closed" && ov.until > now) return { enabled: true, isOpen: false, reason: "force_closed", until: ov.until };
  if (ov?.mode === "force_open" && ov.until > now) return { enabled: true, isOpen: true, reason: "force_open", closesAt: ov.until, nightKey: /* evening ymd */ };
  if (hostel && hostel.night_mart?.enabled === false) return { enabled: true, isOpen: false, reason: "block_paused" };

  const open = hm(hostel?.night_mart?.opens_at || cfg.opens_at);
  const close = hm(hostel?.night_mart?.closes_at || cfg.closes_at);
  const { ymd, minutes } = localParts(now, cfg.timezone);
  const crosses = close <= open;
  const isOpen = crosses ? minutes >= open || minutes < close : minutes >= open && minutes < close;
  const nightKey = crosses && minutes < close ? previousDay(ymd) : ymd; // previousDay: plain calendar maths
  // opensAt / closesAt: absolute Dates built with zonedTimeToUtc(ymd, "HH:mm", tz), a ~15-line Intl offset helper
  return { enabled: true, isOpen, nightKey, opensAt, closesAt };
};

export const feedKeyFor = (hostel) =>
  hostel.zone ? `${hostel.campus_id}:zone:${hostel.zone}` : `${hostel.campus_id}:${hostel._id}`;
```

---

## 5. Who can use Night Mart

### 5.1 Eligibility (`assertNightEligible(user, hostel, window)`, checked on every request)

| Check | Error if it fails |
|---|---|
| Logged in, `status==='active'`, email verified | existing `401` / `403` |
| Campus active and `campus.night_mart.enabled` | `404 NIGHT_MART_DISABLED` (no hint that it exists) |
| `user.hostel.hostel_id` set | `409 HOSTEL_REQUIRED` → the client shows the block picker |
| Hostel active and on the user's current campus | `409 HOSTEL_INACTIVE` → free re-pick |
| Gender fits the hostel type (§5.2) | `403 HOSTEL_GENDER_MISMATCH` |
| Not banned from Night Mart (`night_mart.banned_until`) | `403 NIGHT_BANNED` + `until` |
| Window open (writes, feed and respond) | `403 NIGHT_MART_CLOSED` + `opensAt` |
| **Cash swaps only:** `is_college_verified === true` (both the poster **and** the responder) | `403 COLLEGE_VERIFICATION_REQUIRED` |
| Night Mart rules accepted (`night_mart.rules_version` is current) | `409 RULES_NOT_ACCEPTED` → the client shows the rules sheet |

Admin and support staff **don't** get a back door into other blocks' feeds from the student app (v1.5: an `admin`-role account can use **its own block** outside the hours, nothing more). They moderate from the admin portal (§12), limited to the campuses in their scope.

### 5.2 Hostel type ↔ gender (reuses `User.gender` and the Girls Corner lock)

| Hostel type | Who may select it |
|---|---|
| `ladies` | `gender === 'female'` only. This mirrors the Girls Corner rule, so `other` and `null` aren't eligible |
| `mens` | `male` or `other` |
| `mixed` | Anyone with a gender set |
| any type, with `gender === null` | `409 GENDER_REQUIRED`, linking to Settings to set gender first |

Ladies' blocks never appear in the picker for anyone who isn't eligible. Because gender is already locked (set once, changed only through an ID-card request; see `docs/features/girls-corner.md`), nobody can switch to female to enter an LH feed.

### 5.3 Setting and locking the block

1. **First set is free:** `PUT /api/night/hostel { hostelId, floor? }`. It's stored with `source: 'self'` and `set_at: now`.
2. **One free correction within 24 h** of the first set, but only if the user has had no Night Mart activity yet (no posts, no night chats). This covers people who picked the wrong block by accident.
3. After that, the block is **locked**. Changing it needs `POST /api/night/hostel/change-request` with a photo of a **hostel ID card or room-allotment slip**. The photo is stored in a new `HostelProof` collection, which mirrors `models/GenderIdCard.model.js`: kept in its own collection and not on the CDN, deleted on approve, reject or cancel, with a 30-day TTL. At most one request every 30 days (`429 HOSTEL_LOCKED`, `retryAfter`).
4. **Yearly reallocation:** students change blocks every academic year. An admin sets `campus.night_mart.repick_until` (e.g. the first 2 weeks of the semester). Until then, **every user can re-pick once without proof.** Without this, admins would be flooded with requests.
5. Admins can set or correct a user's block directly (`source: 'admin'`). This is audit-logged.
6. **Things that clear the block automatically:**
   - the user changes campus (`PUT /api/user/updateProfile { campus_slug }`)
   - an approved gender change makes the current block ineligible (hook into `services/genderRequest.service.js`)
   - the block is deactivated

   Whenever the block is cleared, that user's open night posts close and their sockets leave the old feed room.

**Floor** is optional and private by default. If the author ticks "show my floor", the post shows "Floor 3". **Room numbers are never collected** (§13.4).

---

## 6. Data model changes

### 6.1 `backend/src/models/Campus.model.js`: add `night_mart`

```js
night_mart: {
  _id: false,
  enabled:          { type: Boolean, default: false },
  timezone:         { type: String, default: "Asia/Kolkata" },
  opens_at:         { type: String, default: "21:00", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  closes_at:        { type: String, default: "09:00", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  post_ttl_minutes: { type: Number, default: 120, min: 15, max: 360 },
  chat_grace_hours: { type: Number, default: 12, min: 0, max: 48 },
  quiet_from:       { type: String, default: "01:00" },
  override: {
    mode:   { type: String, enum: ["auto", "force_open", "force_closed"], default: "auto" },
    until:  { type: Date, default: null },
    reason: { type: String, maxlength: 140, default: null },
  },
  repick_until:     { type: Date, default: null },
  limits: {                                   // see §14 for meaning + defaults
    active_posts: { type: Number, default: 3 },
    posts_per_night: { type: Number, default: 8 },
    responses_per_night: { type: Number, default: 15 },
    max_unit_price: { type: Number, default: 2000 },
    max_markup_multiplier: { type: Number, default: null }, // null = warn only
  },
  cash_swap: {
    enabled:     { type: Boolean, default: true },
    min_amount:  { type: Number, default: 50 },
    max_amount:  { type: Number, default: 2000 },
    max_per_night: { type: Number, default: 5000 },
    fee_allowed: { type: Boolean, default: false },
    max_fee:     { type: Number, default: 0 },
    require_college_verified: { type: Boolean, default: true },
  },
  extra_blocked_terms: { type: [String], default: [] }, // campus-specific hostel bans, e.g. "induction"
  rules_version:     { type: String, default: "1" },
  last_announced_night: { type: String, default: null }, // night_key; stops duplicate "open" pushes
},
```
Migration: none. Defaults apply to existing campus documents, and `enabled: false` keeps every campus off.

### 6.2 `backend/src/models/Hostel.model.js` (new)

```js
{
  campus_id:  { type: ObjectId, ref: "Campus", required: true },
  code:       { type: String, required: true, uppercase: true, trim: true, match: /^[A-Z0-9-]{1,12}$/ },
  name:       { type: String, required: true, trim: true, maxlength: 80 },
  type:       { type: String, enum: ["mens", "ladies", "mixed"], required: true },
  zone:       { type: String, trim: true, maxlength: 40, default: null },
  floors:     { type: Number, min: 0, max: 30, default: null },
  night_mart: {
    enabled:   { type: Boolean, default: true },
    opens_at:  { type: String, default: null },
    closes_at: { type: String, default: null },
  },
  is_active:  { type: Boolean, default: true },
  sort_order: { type: Number, default: 0 },
}
// indexes
{ campus_id: 1, code: 1 }                  unique
{ campus_id: 1, is_active: 1, sort_order: 1 }
```

### 6.3 `backend/src/models/User.model.js`: add `hostel` and `night_mart`

```js
hostel: {
  _id: false,
  hostel_id: { type: ObjectId, ref: "Hostel", default: null },
  code:      { type: String, default: null },        // denormalised label
  floor:     { type: Number, default: null },
  show_floor:{ type: Boolean, default: false },
  source:    { type: String, enum: ["self", "admin"], default: "self" },
  set_at:    { type: Date, default: null },
  repicked_night: { type: String, default: null },   // repick window used (campus repick_until id)
  change_request: {
    requested_hostel_id: { type: ObjectId, ref: "Hostel", default: null },
    status:      { type: String, enum: ["pending", "approved", "rejected", "cancelled"], default: null },
    requested_at:{ type: Date, default: null },
    reviewed_at: { type: Date, default: null },
    review_note: { type: String, maxlength: 300, default: null },
  },
},
night_mart: {
  _id: false,
  alerts:            { type: Boolean, default: false },   // opt-in block alerts
  rules_version:     { type: String, default: null },
  rules_accepted_at: { type: Date, default: null },
  deals_done:        { type: Number, default: 0 },        // trust signal on posts
  no_show_strikes:   { type: [Date], default: undefined }, // rolling 30-day window
  banned_until:      { type: Date, default: null },
},
// indexes
{ "hostel.hostel_id": 1 }  partial: { "hostel.hostel_id": { $type: "objectId" } }  // block counts + alert targeting
{ "hostel.change_request.status": 1 } partial: { "hostel.change_request.status": "pending" } // admin queue badge
```
The existing User hooks already evict `utils/userCache.js` on every write, so a block change is visible to the auth middleware straight away.

`sanitizeAuthUser()` / `GET /api/user/userProfile` return `hostel { hostel_id, code, name, type, floor, show_floor, locked, change_request.status }` and `night_mart { alerts, rules_version, banned_until }`. They **never** return another user's floor.

### 6.4 `backend/src/models/NightPost.model.js` (new)

```js
{
  author_id:  { type: ObjectId, ref: "User", required: true },
  campus_id:  { type: ObjectId, ref: "Campus", required: true },
  hostel_id:  { type: ObjectId, ref: "Hostel", required: true },
  feed_key:   { type: String, required: true },          // feedKeyFor(hostel), server-stamped
  night_key:  { type: String, required: true },          // "2026-12-04"
  type:       { type: String, enum: ["offer", "request", "cash_swap"], required: true },
  mode:       { type: String, enum: ["sell", "lend", "free", "buy", "borrow"] }, // offer: sell|lend|free, request: buy|borrow
  category:   { type: String, enum: ["instant_food", "snacks", "drinks", "groceries", "appliance", "stationery", "electronics_accessory", "other"] },
  title:      { type: String, trim: true, maxlength: 80 },
  note:       { type: String, trim: true, maxlength: 300 },
  is_cooked:  { type: Boolean, default: false },          // "Made by me", shown as a tag
  quantity:   { type: Number, min: 1, max: 20, default: 1 },
  remaining:  { type: Number, min: 0 },                   // offers only
  price:      { type: Number, min: 0 },                   // per unit; 0 = free
  mrp:        { type: Number, min: 0, default: null },
  return_by:  { type: Date, default: null },              // lend/borrow
  cash_swap: {
    direction: { type: String, enum: ["need_cash", "need_upi"] },
    amount:    { type: Number },                          // multiple of 10, within campus limits
    fee:       { type: Number, default: 0 },
  },
  floor:      { type: Number, default: null },            // only if author opted to show
  meet_point: { type: String, enum: ["block_lobby", "my_floor", "your_floor", "night_canteen"], default: "block_lobby" },
  status:     { type: String, enum: ["open", "done", "closed", "expired", "hidden"], default: "open" },
  responders_count: { type: Number, default: 0 },
  first_response_at: { type: Date, default: null },
  expires_at: { type: Date, required: true },
  hidden_at:  { type: Date, default: null },
  report_count: { type: Number, default: 0 },
  purge_at:   { type: Date, required: true },             // expires_at + 30 days (keeps report evidence)
}
// indexes
{ feed_key: 1, status: 1, expires_at: 1, createdAt: -1 }   // the feed
{ author_id: 1, night_key: 1 }                             // per-night limits + "my posts"
{ campus_id: 1, night_key: 1, status: 1 }                  // admin + analytics
{ status: 1, expires_at: 1 }                               // expiry sweep
{ purge_at: 1 }  expireAfterSeconds: 0                     // hard delete after 30 days
```

### 6.5 `backend/src/models/HostelProof.model.js` (new)

This is a copy of `GenderIdCard.model.js` (Buffer in its own collection, `user_id` unique, jpeg/png/webp, 5 MB max, 30-day TTL). It's a separate collection so that a user can have a gender request and a hostel request open at the same time without the `user_id` unique index clashing.

### 6.6 `backend/src/models/conversation.model.js`: night threads

```js
kind:          { type: String, enum: ["product", "night"], default: "product" },
product_id:    { ...existing, required: function () { return this.kind !== "night"; } },
night_post_id: { type: ObjectId, ref: "NightPost", default: undefined },
night_snapshot: {                 // thread list + header, survives post purge
  type: String, title: String, price: Number, quantity: Number,
  cash_direction: String, cash_amount: Number, hostel_code: String, night_key: String,
},
night_state: {
  status:   { type: String, enum: ["open", "done", "cancelled"], default: undefined },
  done_by:  { type: [ObjectId], default: undefined },
  done_qty: { type: Number, default: undefined },
  done_at:  { type: Date, default: undefined },
  no_show_reported_by: { type: ObjectId, default: undefined },
},
read_only_after: { type: Date, default: undefined },  // window close + chat_grace_hours
```

**Who is buyer and who is seller in a night thread.** The existing chat code uses these slots for unread counts:

| Post | `seller_id` (hands over the item or cash notes) | `buyer_id` (receives) |
|---|---|---|
| `offer` | author | responder |
| `request` | responder | author |
| `cash_swap` `need_cash` | responder (gives cash) | author |
| `cash_swap` `need_upi` | author (gives cash) | responder |

**Indexes (as built: no migration).** The draft planned a partial-index migration here. The build instead stores the `NightPost` `_id` in `product_id`, so the existing unique index `{ buyer_id, seller_id, product_id }` already means one thread per post per pair, and a double tap returns the same thread (E11000 is caught and the existing thread is re-read). See **As built**.

Night threads **don't** create a `Deal` row. Every code path that assumes `Deal.findOne({ conversation_id })` exists must handle `null` for `kind: 'night'`. That includes the conversation detail, offers, the deal routes and `Myorders`. Offer and deal endpoints return `400 NOT_A_PRODUCT_CHAT` for night threads.

### 6.7 `backend/src/models/Report.model.js` and `config/constants.js`

- `target_model` enum: add `"NightPost"`.
- `REPORT_REASONS` (+ `REPORT_REASON_LABELS`):
  - `not_in_block` (*"Not actually in this block"*)
  - `night_scam` (*"Scam: didn't pay, didn't deliver, fake payment, or didn't return a borrowed item"*)
  - `price_gouging` (*"Way overpriced"*)
  - The existing `prohibited_item`, `inappropriate_content` and `spam_or_advertisement` also apply.
- New `NIGHT_POST_TYPE`, `NIGHT_POST_STATUS`, `NIGHT_CATEGORIES`, `HOSTEL_TYPE` enums and labels.
- `models/Notification.model.js` `NOTIFICATION_TYPES`: add `"night_mart"`.

---

## 7. Backend API: students (`/api/night`, new router `routes/nightMart.routes.js`)

Mounted in `backend/src/app.js` next to the other `/api/*` routers. Every route uses `auth`. Rate limits use the same `express-rate-limit` pattern as `routes/conversation.route.js`.

| Method & path | Purpose | Notes |
|---|---|---|
| `GET /status` | Window + eligibility in one call | `{ enabled, isOpen, opensAt, closesAt, serverNow, nightKey, reason, hostel, eligible, blockers[], limits, myCounts, cashSwap }`. Works when closed. Cache-Control `no-store` |
| `GET /hostels` | Active hostels for my campus, **filtered to the types I'm eligible for** | Used by the picker. Includes `resident_count_bucket` ("10+", "50+") for social proof, never exact counts or names |
| `PUT /hostel` | Set my block (first set, 24 h correction, or repick window) | `{ hostelId, floor?, show_floor? }`. Otherwise `429 HOSTEL_LOCKED` |
| `POST /hostel/change-request` | Locked → request a change with proof | multipart `proof` + `hostelId`. Reuse `validateIdCardFile` from `services/genderRequest.service.js` |
| `DELETE /hostel/change-request` | Cancel the pending request | Deletes the proof |
| `PUT /preferences` | `{ alerts?, show_floor? }` | |
| `POST /rules/accept` | `{ version }` | Stamps `rules_version`, `rules_accepted_at` |
| `GET /posts` | My block's feed | `?type=&cursor=`. Only `status:'open'` and `expires_at > now`, sorted `createdAt:-1`, page size 20. `403 NIGHT_MART_CLOSED` when closed |
| `GET /posts/mine` | My posts tonight (and on past nights) | `?night=`. Works when closed (history) |
| `POST /posts` | Create a post | The server stamps `author_id, campus_id, hostel_id, feed_key, night_key, expires_at, purge_at`. Client values for those fields are **ignored** |
| `PATCH /posts/:id` | Edit my open post | Before the first response: any field except `type`. **After the first response: the price can only go down**, the quantity can change, and the title, type and cash amount are locked (`409 POST_LOCKED_AFTER_RESPONSE`) |
| `POST /posts/:id/close` | Close my post early | `status:'closed'`, system message to open threads |
| `POST /posts/:id/respond` | "I want this" / "I can help" / "I'll swap" | Idempotent. Returns `{ conversationId }` (§7.1) |
| `POST /threads/:conversationId/done` | Mark the deal done | Both sides must tap it. The giver enters `qty` for offers |
| `POST /threads/:conversationId/cancel` | Cancel this thread | The post stays open for others |
| `POST /threads/:conversationId/no-show` | The other person didn't turn up | Allowed 15 min after the thread opened. Adds a strike (§13.6) |

**Reports (as built):** `POST /api/night/posts/:postId/report` (see **As built** for the final path list). Users are reported through the existing user-report route with `conversation_id`, so the chat evidence snapshot works as it does today.

### 7.1 `respond` logic (`services/nightMart.service.js`)

```
1. load post (lean). If missing, or post.feed_key !== feedKeyFor(myHostel) → 404 NIGHT_POST_NOT_FOUND   // anti-enumeration
2. assertNightEligible(me) (window open, not banned, rules accepted)
3. post.author_id === me → 400 SELF_RESPONSE
4. post.status !== 'open' || post.expires_at <= now → 410 NIGHT_POST_CLOSED
5. cash_swap → both me and the author must be college-verified (if the campus requires it)
6. per-night responses limit (count night threads I started with this night_key) → 429 NIGHT_LIMIT_REACHED
7. map roles (§6.6) → Conversation.findOne({ night_post_id, buyer_id, seller_id }) || create({
     kind: 'night', night_post_id, night_snapshot, night_state: { status: 'open' },
     read_only_after: window.closesAt + chat_grace_hours })   // NO product_id, NO Deal row
   (E11000 race on the partial unique index → re-read and return the existing thread)
8. first thread only: $inc responders_count, set first_response_at; system message:
   "🌙 Night Mart · {block} · '{title}'. Meet at {meet_point}. Never pay before you meet."
   cash_swap: also post the cash-swap safety card (§13.2)
9. notify author (existing notifyNewMessage path → in-app + push)
```

### 7.2 `done` logic

- `$addToSet night_state.done_by`. Once both participants are in it, set `status:'done'` and `done_at`, and add 1 to `night_mart.deals_done` for both users.
- **Offer:** `remaining -= qty` (atomic `findOneAndUpdate` with `remaining: { $gte: qty }`). When it reaches 0, the post becomes `done` and every other open thread on it gets *"This item is gone 🙏"*.
- **Request / cash swap:** the first completed thread sets the post to `done`, and the other threads get *"Sorted by someone else, thanks for helping!"*.
- Nothing is auto-completed. A thread where only one side tapped Done just stays `open` until `read_only_after`.

### 7.3 Existing services that need guards

| File | Change |
|---|---|
| `services/message.service.js` | Night thread and `now > read_only_after` → `403 NIGHT_CHAT_CLOSED`. Same `screenText()` + `ChatCooldown` as today. Voice notes and photos are allowed (same caps) |
| `services/conversation.service.js` | List and detail must include `kind`, `night_snapshot` and `night_state`, and skip the Deal populate for night threads |
| `controllers/conversation.controller.js`, `routes/deal.route.js` | Offers and deal-stage endpoints → `400 NOT_A_PRODUCT_CHAT` for `kind:'night'` |
| `services/report.service.js` | `NightPost` target: verify the reporter is in the same `feed_key`, or is a participant in a thread on that post. **Auto-hide at 3 pending reports** (products use 5; night posts live 2 h, so the bar is lower) |
| `services/campusScope.service.js` | `reportScopeStages` learns `target_model: 'NightPost'` → `campus_id` |
| `services/userDeletion.service.js` | Delete the user's NightPosts and HostelProof. Night threads follow the existing conversation rule |
| `services/genderRequest.service.js` | On approval, if the new gender isn't eligible for the current block: clear `hostel`, close the user's posts and leave the socket rooms |
| `controllers/user.controller.js` (`updateUserProfile`) | When `campus_slug` changes: clear `hostel` and close posts. Profile payload includes `hostel` + `night_mart` |
| Suspending a user (admin user service) | `NightPost.updateMany({ author_id, status:'open' }, { status:'hidden' })` |

---

## 8. Backend API: admin (`routes/admin.routes.js`)

New access section in `backend/src/config/accessFeatures.js`:
`{ key: "nightMart", label: "Hostels & Night Mart", description: "Hostel blocks, night timings and night posts", manage: "Edit hostels and timings, force open/close, hide night posts, review hostel change requests" }`.
Every route runs through the existing campus scope (`requireAccess` + campus checks), and every write is audit-logged (`services/auditLog.service.js`). Changes to the campus config also clear the admin stats cache, as campus edits do today.

| Method & path | Access | Purpose |
|---|---|---|
| `GET /admin/campuses/:campusId/hostels` | nightMart view | Block table with `resident_count`, `open_posts_tonight` |
| `POST /admin/campuses/:campusId/hostels` | nightMart manage | Create one block |
| `POST /admin/campuses/:campusId/hostels/bulk` | nightMart manage | `{ prefix:"MH", from:"A", to:"T", type:"mens", skip:["I","O"] }` or CSV rows. Idempotent on `code` |
| `PATCH /admin/hostels/:id` | nightMart manage | Rename, type*, zone, floors, timings, active, order. *A type change is refused while residents of the wrong gender live there |
| `DELETE /admin/hostels/:id` | nightMart manage | Only allowed with **zero residents**. Otherwise `409`, deactivate instead |
| `GET /admin/campuses/:campusId/night-mart` | nightMart view | Config + live status (`isOpen`, `opensAt`, tonight's counters) |
| `PATCH /admin/campuses/:campusId/night-mart` | nightMart manage | Window, TTL, limits, cash-swap rules, blocked terms. Turning `enabled: true` requires at least one active hostel |
| `POST /admin/campuses/:campusId/night-mart/override` | nightMart manage | `{ mode, until, reason }`. Broadcasts `night:status` |
| `POST /admin/campuses/:campusId/night-mart/repick` | nightMart manage | `{ until }`. Opens the yearly re-pick window |
| `GET /admin/hostel-requests` | nightMart view | Pending block-change queue |
| `GET /admin/hostel-requests/:userId/proof` | nightMart view | Streams the photo, as the gender ID-card route does |
| `PATCH /admin/hostel-requests/:userId` | nightMart manage | Approve or reject with a note. Approve → move the block, delete the proof, notify the user |
| `PATCH /admin/users/:id/hostel` | nightMart manage | Set or clear a user's block (`source:'admin'`) |
| `PATCH /admin/users/:id/night-ban` | nightMart manage | `{ until, reason }` / lift the ban |
| `GET /admin/night-posts` | reports view | `?campus&hostel&night&status&reported`. Includes hidden posts |
| `PATCH /admin/night-posts/:id` | reports manage | `{ action: 'hide' \| 'restore' }`. Restore only before `expires_at` |

---

## 9. Realtime and notifications

### 9.1 Socket (new `backend/src/sockets/nightMart.socket.js`, registered in `sockets/index.js`)

- The client emits `night:join` when `/night` mounts. The server **re-derives** the user's hostel, runs `assertNightEligible`, and joins `night:<feedKey>`, then acks with the status. The client never sends a block or a key. Users **aren't** auto-joined on connect, which keeps the rooms small and stops idle tabs from receiving posts.
- `night:leave` when the page unmounts.
- Server → room events: `night:post:new`, `night:post:update` (remaining count, status), `night:post:remove` (expired/hidden/closed), and `night:status` (open/close/override). Payloads are the **public post card only** (§13.4).
- **When a block changes** (self, admin, gender approval, campus change, deactivation): `io.in('user:<id>').socketsLeave('night:<oldKey>')`, so a stale socket can never keep receiving the old block's posts.
- Nothing is emitted to night rooms while the window is closed. At close, a single `night:status { isOpen:false }` is broadcast.

### 9.2 Push and in-app alerts (reuse `services/notification.service.js` + `services/push.service.js` `pushToUsers`)

| Alert | Who | Rule |
|---|---|---|
| "🌙 Night Mart is open in {block}" | Users with `night_mart.alerts = true` | Once per night per campus (`last_announced_night` guard) |
| "New in {block}: Need 2 Maggi" | Same opt-in users in that `feed_key` | **Digest**: at most one push every 15 min per user, at most **6 per night**, none during quiet hours. Never sent to the author |
| Someone responded to my post | The author | Uses the existing `notifyNewMessage` path, so it's always delivered, including in quiet hours |
| Hostel request approved / rejected | The requester | `notifyUser({ type: "night_mart" })` |

Every push action URL is `/night` or `/chat?c=<id>`.

---

## 10. Background jobs (`backend/src/jobs/nightMart.job.js`, new; `scheduleNightMartJobs()` imported in `server.js` like the others)

| Key | Schedule | Work |
|---|---|---|
| `night_mart_expire` | `*/5 * * * *` (frequent) | `NightPost.updateMany({ status:'open', expires_at:{ $lte: now } }, { status:'expired' })` + `night:post:remove` emits. Feeds already filter by `expires_at`, so this is only for status and analytics accuracy |
| `night_mart_announce` | `*/5 * * * *` (frequent) | For each enabled campus whose window opened in the last 5 min and whose `last_announced_night !== nightKey`: atomically set it (`findOneAndUpdate` with that condition), then send the opening push. **Timezone-agnostic by design**, because it calls `getNightWindow()` instead of relying on a cron hour that would be read in UTC |
| `night_mart_digest` | `*/15 * * * *` (frequent) | Batch new posts per `feed_key` into alerts (§9.2) |
| `night_mart_cleanup` | `30 6 * * *` | Clear expired `no_show_strikes` (older than 30 days) and lift bans whose `banned_until` has passed. `NightPost` purge is handled by the TTL index |

All four run through `defineJob`, so they get the existing cross-instance lease and show on the admin Background Jobs page. With several API instances, only one sends the opening push.

---

## 11. Frontend: student app (`frontend/`)

### 11.1 New feature folder `frontend/src/features/nightMart/`

```
api/nightMartApi.js
context/NightMartContext.jsx      // status from GET /status + serverNow offset; re-fetch on focus and at opensAt/closesAt
hooks/useNightMartSocket.js       // night:join / leave / post events (reuse services/realtime.js connection)
pages/NightMart.jsx               // route /night
components/BlockPicker.jsx        // grouped MH / LH (only eligible types), search, "locked after this" confirm
components/NightRulesSheet.jsx    // must accept once per rules_version
components/NightClosed.jsx        // countdown to opensAt + "Alert me when it opens" toggle + how-it-works
components/NightFeed.jsx          // tabs: All | Need | Have | Cash ⇄ UPI; live updates
components/NightPostCard.jsx
components/NightComposer.jsx      // 3 type cards → short form; quick chips; local draft (like product/utils/draftStorage.js)
components/NightDealBar.jsx       // in chat: Done / Cancel / No-show, read-only banner
components/CashSwapSafetyCard.jsx
components/HostelSettingsCard.jsx // used inside Settings
copy/nightMart.copy.js            // all strings (§20), like product/copy/girlsCorner.copy.js
```

### 11.2 Screens

1. **Entry points:**
   - `components/layout/Header.jsx` + `MobileTabBar.jsx`: a 🌙 "Night Mart" item. It shows an "Opens 9 PM" chip before the window and a pulsing "Live" dot during it.
   - Hidden when the campus has `enabled:false`. The `enabled` flag comes from the `/status` call made by the context.
   - `features/product/pages/Home.jsx`: during the window, a slim banner reads *"Gates closed? Your block's open 🌙"* and links to `/night`.
2. **No block yet:** BlockPicker → rules sheet → feed. Day scholars see *"Night Mart is for hostel residents"* with a "Not a hosteller" dismiss that hides the nudge.
3. **Closed:** a countdown that uses the server offset, a toggle for the opening alert, three "how it works" cards, and "My posts from last night".
4. **Open:** the feed with sticky tabs and a floating "+ Post" button. Each card shows:
   - a type tag
   - the title, `₹price × qty` or `₹amount · Need cash/Need UPI`
   - MRP chip, "Made by me" tag, and the floor (if shown)
   - time left ("ends in 34 min")
   - the author's first name, avatar, verified tick and "🌙 12 night deals"
   - the action button

   The empty state reads *"Quiet night in {block}. Post what you need. Block-mates get a ping."*
5. **Composer:**
   - Type cards: **I have** / **I need** / **Cash ⇄ UPI**.
   - Quick chips: Maggi, Chips, Biscuits, Cold drink, Bread, Kettle, Iron, Charger, Earphones, Stationery.
   - Fields: price + qty, optional MRP, "Made by me" toggle, meet point, expiry (30/60/120 min, cut at close), and "show my floor".
   - Inline warnings: prohibited term, price above 2× MRP, cash-swap limits.
   - Cash swap without the verified tick → card disabled, with a link to College Verification in Settings.
6. **Chat (`features/chat/pages/Chat.jsx`):**
   - `kind:'night'` threads show a 🌙 header: block, post title, time left.
   - They hide `DealProgress` / offers / `HandoverPanel` and show `NightDealBar` instead.
   - The cash-swap safety card is pinned for cash threads.
   - After `read_only_after`, the composer is disabled with the read-only banner.
   - `features/chat/components/ConversationCard.jsx` shows a 🌙 tag.
   - Guard every `product_snapshot` access: night threads don't have one.
7. **Settings (`features/user/pages/Settings.jsx`):** a new "Hostel block" card (`HostelSettingsCard`) with:
   - the current block, plus a 🔒 or "free re-pick until …" badge
   - the "Request change" flow (proof upload, reusing the `GenderChangeRequest.jsx` UI pattern) and its status
   - "Night Mart alerts" and "Show my floor" toggles
8. **Reports:**
   - `features/chat/components/ReportUserModal.jsx` gets the 3 new reasons.
   - A night post card's ⋯ menu offers "Report post".
9. **Routes (`app/routes.jsx`):** `<Route path="/night" element={<NightMart />} />` inside the protected layout.
10. **Also update:**
    - `features/notification/utils/notificationMeta.js`: 🌙 icon for `night_mart`
    - `features/help/faqData.js`: 5 FAQ entries
    - `features/legal/content/legalContent.js`: a Night Mart rules section

**The client never gates on its own.** All UI states come from `/status` and server errors. If the device clock is wrong, the only effect is a wrong-looking countdown, which the server offset corrects.

---

## 12. Admin portal (`../Unideals-Admin/`)

| Where | What |
|---|---|
| `src/features/nightMart/pages/Hostels.jsx` (new) | Campus selector (`access/components/CampusScopePicker.jsx`) → block table: code, name, type, zone, floors, residents, open posts tonight, timing override, active toggle. Row drawer to edit. **"Add blocks" dialog**: single add, range (`MH` + `A`–`T`, skip letters), or CSV paste |
| `src/features/nightMart/components/NightMartSettingsPanel.jsx` (new) | On the same page: live status pill ("Open now, closes 06:00" / "Opens in 2h 13m" / "Force-closed until 8 Dec: End-sem exams"), enable switch, window, TTL, quiet hours, limits, cash-swap rules, extra blocked terms, **Force open / Force close** with until and reason, **Open re-pick window** |
| `src/features/nightMart/pages/HostelRequests.jsx` (new) | Queue that mirrors `features/users/pages/GenderRequests.jsx`: user, current → requested block, proof viewer, approve/reject with note |
| `src/features/nightMart/pages/NightPosts.jsx` (new) | Filter by campus, block, night, status and reported. Hide/restore. Link to reports |
| `src/features/campuses/pages/Campuses.jsx` | Each campus row: a "Hostels (28)" link + a Night Mart on/off chip |
| `src/features/users/components/UserDetailsDrawer.jsx` | Shows the block (+ source), night deals done, strikes, ban. Actions: set block, ban/unban |
| `src/features/reports/reportMeta.js` | Labels for `not_in_block`, `night_scam`, `price_gouging`, plus the `NightPost` target |
| `src/layouts/navigation.js` | Marketplace: **Hostels & Night Mart** (`feature: 'nightMart'`, Moon icon). Trust & Safety: **Hostel Requests** (`badgeKey: 'pendingHostelRequests'`) |
| `src/layouts/AttentionContext.jsx` | `pendingHostelRequests`, `hiddenNightPostsTonight` counts |
| `src/app/App.jsx` | Routes `/hostels`, `/hostel-requests`, `/night-posts` behind `AccessGuard` |

---

## 13. Safety, privacy and rules

### 13.1 Night Mart rules (shown once, accepted per `rules_version`)

1. Only for people who **live in this block**. Faking a block gets you banned from Night Mart.
2. **Meet at the block lobby or a corridor**, not inside rooms.
3. No alcohol, cigarettes, vapes, tobacco, drugs, medicines, or anything your hostel bans.
4. Swap cash ⇄ UPI **in person only**. Never pay before you meet.
5. Be fair on price. Block-mates can report gouging.
6. "Made by me" food is sold person to person. Unideals doesn't check food.
7. Follow your hostel's rules and timings. Night Mart doesn't change them.

### 13.2 Cash ⇄ UPI swaps

| Risk | Fix |
|---|---|
| Fake UPI screenshot | A safety card pinned in every cash thread: *"Check the money arrived in your bank app. Screenshots can be faked."* |
| "Send UPI first", then they vanish | Copy says *never pay before you meet*. Hand over the cash and send the UPI **while standing together**. No-show and `night_scam` reports apply |
| Counterfeit notes or a short count | Cap per swap (₹2,000 default), plus copy to count the notes in front of each other |
| Strangers or throwaway accounts | Both sides need the **college-verified tick** (`is_college_verified`) |
| Fee or profiteering | **Exact swaps only by default** (`fee_allowed:false`, server forces `fee: 0`). A campus can allow a small fixed fee from admin (`max_fee`) |
| Laundering or mule patterns | Amounts between ₹50 and ₹2,000, multiples of ₹10, at most ₹5,000 per user per night. Admin analytics flag users above ₹20,000 per rolling 30 days, for review only, nothing is auto-blocked |

### 13.3 Prohibited items (`backend/src/config/nightMart.js`, new)

- `NIGHT_BLOCKLIST`:
  - alcohol terms: beer, vodka, whisky, rum, daaru…
  - tobacco and smoking: cigarette/cig/smoke, vape/juul/pod, hookah, gutka/tobacco
  - drugs: weed, ganja, joint…
  - medicine terms: tablet names, "pills", paracetamol, dolo, crocin…
  - exam-paper or answer-key selling
- The text is normalised first: lower-case, leetspeak folded, spaces and dots removed. It's then checked **together with** the existing `screenText()` from `utils/profanity.js`.
- A campus's `extra_blocked_terms` are appended (e.g. *induction*, *heater* where the hostel bans them).
- Medicines get their own message pointing to the **block warden or the campus health centre**, so a real emergency isn't just shown a bare error.
- Each hit → `422 PROHIBITED_ITEM`. 3 hits in one night → a strike (§13.6).

### 13.4 Privacy

- **No room numbers, ever.** Post text is passed through `utils/maskPersonalInfo.js` (phone, UPI ID, email, long numbers), plus a new room-number mask (`/\b(room|rm|r\.?)\s*no?\.?\s*\d{2,4}\b/i` and block-room patterns like `E-512`). Contact details belong in the 1-to-1 chat, where the user chooses to share them. Chat messages are not masked.
- A public post card contains: first name, avatar, verified tick, deal count, type, title, note, price/qty/MRP/amount, floor (only if opted in), meet point and time left. It **never** includes the block code (everyone in the feed shares it), gender, phone, email or last name.
- Ladies' block feeds are reachable only by eligible female residents of that block. A male account can't select an LH block (§5.2), can't fetch LH posts (`feed_key` mismatch → 404), and can't join the room (server-derived key).
- Night posts are a separate collection, so they're **never** in search, sitemap/SSR (`services/sitemap.service.js`), the boosted rail, or the AI assistant's tools (`services/assistant.tools.js` must not query `NightPost`).

### 13.5 Price gouging

- Optional MRP. If the price is more than 2× MRP, the composer shows a warning and the card shows an "MRP ₹14" chip so buyers can judge for themselves.
- There's no hard cap by default, because a convenience markup at 1 AM is normal. A campus can set `max_markup_multiplier` (e.g. 3) to block above it (`422 PRICE_TOO_HIGH`).
- The `price_gouging` report reason feeds the auto-hide threshold.

### 13.6 Strikes and bans

| Event | Effect |
|---|---|
| Confirmed no-show (counted when the reporter has 3 or more completed night deals, or when staff confirm it) | 1 strike |
| 3 prohibited-item hits in one night | 1 strike |
| Post auto-hidden by reports, then confirmed by staff | 1 strike |
| **3 strikes in 30 days** | 7-day Night Mart ban (`banned_until`), shown in-app with the date |
| Confirmed `night_scam` or `not_in_block` | Staff decide. Options: hostel reset, 30-day ban, or account suspension through the existing flow (`tokenVersion++`) |

---

## 14. Limits (defaults, editable per campus)

| Limit | Default | Error |
|---|---|---|
| Open posts per user at once | 3 | `429 NIGHT_LIMIT_REACHED` |
| Posts per user per night | 8 | `429 NIGHT_LIMIT_REACHED` |
| Same title by the same user within 30 min | blocked | `409 DUPLICATE_NIGHT_POST` |
| New night chats started per user per night | 15 | `429 NIGHT_LIMIT_REACHED` |
| Unit price | ₹0–₹2,000 | `422 PRICE_OUT_OF_RANGE` |
| Quantity | 1–20 | validation `400` |
| Cash swap amount | ₹50–₹2,000, multiple of 10 | `422 CASH_SWAP_LIMIT` |
| Cash swap total per user per night | ₹5,000 | `422 CASH_SWAP_LIMIT` |
| Open cash-swap posts per user | 1 | `429 NIGHT_LIMIT_REACHED` |
| HTTP writes on `/api/night/*` | 30 / min / user | `429` (express-rate-limit) |
| Block alerts per user per night | 6, plus quiet hours | n/a (silently capped) |

**Paid plans (Pro / Pro+) don't raise these limits in the MVP.** At night everyone is stuck in the same block, so no one gets a paid advantage.

---

## 15. Error codes (final strings; the frontend keys off them)

| Code | HTTP | Message (default) |
|---|---|---|
| `NIGHT_MART_DISABLED` | 404 | Not found |
| `NIGHT_MART_CLOSED` | 403 | "Night Mart is closed. It opens at {opensAt}." (+ `opensAt`) |
| `HOSTEL_REQUIRED` | 409 | "Pick your hostel block to use Night Mart." |
| `HOSTEL_INACTIVE` | 409 | "Your block was updated. Please pick your block again." |
| `HOSTEL_GENDER_MISMATCH` | 403 | "You can't select this block." |
| `GENDER_REQUIRED` | 409 | "Set your gender in Settings first." |
| `HOSTEL_LOCKED` | 429 | "Your block is locked. Request a change with your hostel ID." (+ `retryAfter`) |
| `HOSTEL_REQUEST_PENDING` | 409 | "You already have a block-change request pending." |
| `RULES_NOT_ACCEPTED` | 409 | "Please accept the Night Mart rules." |
| `COLLEGE_VERIFICATION_REQUIRED` | 403 | "Cash swaps need the college-verified tick." |
| `NIGHT_BANNED` | 403 | "You're paused from Night Mart until {until}." |
| `NIGHT_LIMIT_REACHED` | 429 | "You've hit tonight's limit." |
| `DUPLICATE_NIGHT_POST` | 409 | "You just posted this." |
| `PROHIBITED_ITEM` | 422 | "This item isn't allowed on Night Mart." |
| `PRICE_OUT_OF_RANGE` / `PRICE_TOO_HIGH` | 422 | "That price isn't allowed here." |
| `CASH_SWAP_LIMIT` / `CASH_SWAP_FEE_NOT_ALLOWED` | 422 | "Cash swaps must be ₹{min}–₹{max}, with no fee." |
| `POST_LOCKED_AFTER_RESPONSE` | 409 | "People already replied, so you can only lower the price." |
| `NIGHT_POST_NOT_FOUND` | 404 | "Post not found." (also for posts from other blocks) |
| `NIGHT_POST_CLOSED` | 410 | "This post has ended." |
| `SELF_RESPONSE` | 400 | "That's your own post." |
| `NIGHT_CHAT_CLOSED` | 403 | "This night chat has closed." |
| `NOT_A_PRODUCT_CHAT` | 400 | "Not available in a Night Mart chat." |

The helper `nightMartError(key, extra)` lives in `utils/nightMart.js` and copies the `girlsCornerError` pattern from `utils/girlsCorner.js`.

---

## 16. Loopholes and edge cases (test all)

| # | Case | Expected |
|---|---|---|
| 1 | Post at 20:59:59 IST while the client clock says 21:00 | `403 NIGHT_MART_CLOSED`. Only server time counts |
| 2 | Phone clock or timezone is wrong | Countdown uses the `serverNow` offset. Gating is unaffected |
| 3 | API host runs in UTC (`JOBS_TIMEZONE` default) | Window maths uses the campus tz through `Intl`. Tests run with `TZ=UTC` and `TZ=America/New_York` and must give the same result |
| 4 | 00:30 IST | Same `night_key` as the evening before. Per-night limits **don't** reset at midnight |
| 5 | Post at 05:30 with a 2 h TTL | `expires_at` is cut to 06:00 |
| 6 | Window closes while a chat is active | Post expires. The chat stays writable until close + 12 h, then becomes read-only |
| 7 | Admin force-closes mid-night (incident, exams) | Writes return 403 immediately, `night:status` is broadcast, open posts expire. Chats follow the grace rule |
| 8 | Admin force-opens on a fest night before 21:00 | Open until `override.until` |
| 9 | LH block has a different curfew | Per-block `opens_at`/`closes_at` override |
| 10 | Day scholar or user with no block | `HOSTEL_REQUIRED`. Picker, or the "Not a hosteller" dismiss |
| 11 | Male user tries to pick an LH block (UI or direct API) | Not listed. `PUT /hostel` returns `403 HOSTEL_GENDER_MISMATCH` |
| 12 | `gender = null` | `GENDER_REQUIRED`, pointing to Settings |
| 13 | `gender = other` | MH and mixed allowed, LH not (same trade-off as Girls Corner, documented) |
| 14 | Female user in an LH block has a gender change approved | Block cleared, posts closed, sockets leave, must re-pick |
| 15 | Someone claims block E to read E's posts | Possible at first set (MVP risk). Block locks, `not_in_block` reports, staff can reset the block and ban. Posts never contain room numbers, so there's little to gain |
| 16 | Block-hopping to scan every block | Locked after the first set. Changes need proof, at most one per 30 days |
| 17 | Yearly room reallocation | Admin opens a re-pick window. One free change each, no proof |
| 18 | Wrong block picked by mistake | One free correction within 24 h if there has been no Night Mart activity |
| 19 | Admin deactivates a block that has residents | `HOSTEL_INACTIVE`, free re-pick, their open posts close |
| 20 | Admin renames a block | No user impact (referenced by `_id`). The `code` label is updated in bulk |
| 21 | Admin merges E and F into one zone | Open posts are re-stamped to the new `feed_key` in the same action, and sockets get `night:status` to rejoin |
| 22 | Zone that mixes `mens` and `ladies` blocks | `400` validation in admin |
| 23 | User changes campus | Block cleared, posts closed, rooms left |
| 24 | Guessing a post ID from another block (GET, respond, report) | `404 NIGHT_POST_NOT_FOUND`. Existence isn't leaked |
| 25 | Old socket still in an old block's room after a block change | `socketsLeave` on every block change. `night:join` always re-derives the key |
| 26 | Responding to your own post | `400 SELF_RESPONSE` |
| 27 | Double tap on "I want this" / two tabs | Partial unique index → same thread returned. A race E11000 is caught and the thread re-read |
| 28 | Three people respond to a 1-qty offer | Three threads (like DMs on WhatsApp). The first "Done" takes the item, and the others get "This item is gone" |
| 29 | Two "Done" taps racing for the last unit | Atomic `remaining: { $gte: qty }` update. The loser gets `410` and the thread stays open |
| 30 | Bait-and-switch: price raised after people reply | After the first response the price can only go down, and the title, type and amount are locked |
| 31 | Reseller flooding the block | 3 open / 8 per night, duplicate-title block, no plan perks at night |
| 32 | "b33r", "c!gs", "v a p e" | Normalised blocklist + `screenText`. `422 PROHIBITED_ITEM`. Repeats → strike |
| 33 | "Anyone has Dolo?" | Blocked with the warden / health-centre message instead of a bare error |
| 34 | ₹100 Maggi | Allowed with a warning and an MRP chip, reportable. A campus can set a hard multiplier |
| 35 | Cash swap over the cap, with a fee, or an odd amount | `422 CASH_SWAP_LIMIT` / `CASH_SWAP_FEE_NOT_ALLOWED` |
| 36 | Unverified user posts or responds to a cash swap | `403 COLLEGE_VERIFICATION_REQUIRED` (both sides) |
| 37 | Fake UPI screenshot | Safety card. `night_scam` report captures the chat (`chat_snapshot`). Staff can suspend |
| 38 | "Pay first", then no-show | Copy says never pay first. No-show button counts strikes |
| 39 | False no-show reports to grief someone | Counts only from reporters with 3 or more completed night deals, or when staff confirm. One per thread |
| 40 | Borrowed kettle not returned | `return_by` reminder posted as a system message in the thread. `night_scam` report |
| 41 | Room number or phone number typed into a post | Masked on save. The author sees a hint that contact details go in chat |
| 42 | Late-night harassment in a night chat | Existing profanity filter + `ChatCooldown`, report from chat, read-only after the grace period. A real Block/Mute feature is Phase 2 |
| 43 | Author suspended while posts are open | Posts hidden, threads read-only |
| 44 | Author deletes their account | Posts and HostelProof deleted. Threads follow the existing deletion behaviour |
| 45 | Banned user opens Night Mart | `403 NIGHT_BANNED` with the end date. The feed isn't readable |
| 46 | Push spam at 2 AM | Opt-in only, 15-min digest, 6 per night, quiet hours from 01:00 |
| 47 | Two API instances send the "Night Mart is open" push | Job lease + atomic `last_announced_night` guard, so only one is sent |
| 48 | Campus with Night Mart off, or new campus with no hostels | Entry hidden, API `404 NIGHT_MART_DISABLED`. Admin can't enable without at least one active hostel |
| 49 | Client shows an expired post from its cache | Respond returns `410 NIGHT_POST_CLOSED`. A `night:post:remove` event clears it |
| 50 | Report filed after a post expired | Posts are kept 30 days (`purge_at`), so the evidence survives |
| 51 | Night threads in My Orders / Deals / reviews | Excluded (no Deal row). Deal and offer routes return `400 NOT_A_PRODUCT_CHAT` |
| 52 | Old cached PWA client receives a night thread without `product_snapshot` | Ship the frontend **before** enabling any campus. The chat list guards against missing snapshots |
| 53 | Second night deal between the same two people | Works: each post's `_id` is the chat's `product_id`, so different posts give different chats (§6.6, As built) |
| 54 | Support staff scoped to Vellore try to edit Chennai hostels | Campus scope → 404 (existing `campusScope.service.js` behaviour) |
| 55 | Exam week / vacation (hostels empty) | Admin force-closes until a date, with a reason shown on the closed screen |
| 56 | Pre-9 "drafting" to post first | Allowed locally (composer draft). Nothing is sent to the server before open |
| 57 | Girls Corner overlap | Not needed. LH feeds are already female-only by construction, and `isGirlsOnly` doesn't apply to night posts |

---

## 17. Testing checklist (must pass before merge)

**Backend (`backend/tests/nightMart.integration.test.mjs`, new; `npm run test:night-mart`):**
- [ ] `getNightWindow`: open/closed at 20:59, 21:00, 23:59, 00:30, 05:59 and 06:00 IST; `night_key` across midnight; force_open, force_closed, block paused, block override. **Run under `TZ=UTC` and `TZ=America/New_York`**
- [ ] Eligibility matrix: no block, inactive block, gender null/other/male/female × mens/ladies/mixed, banned, rules not accepted, campus disabled
- [ ] `PUT /hostel`: first set ✓, 24 h correction ✓ (only with no activity), third change → 429, repick window ✓ once
- [ ] Change request with proof → admin approve → block moved, proof deleted, sockets moved
- [ ] Create post: server-stamped fields ignore client values; TTL cut at close; blocklist (leetspeak) → 422; masking of room/phone/UPI; limits (open, per-night, duplicate)
- [ ] Cash swap: verified both sides, min/max/multiple-of-10, nightly total, fee forced to 0
- [ ] Feed: only own `feed_key`; other block's ID → 404 on GET, respond and report; expired never returned even if the job hasn't run
- [ ] Respond: idempotent; **two different night posts between the same pair → two threads**; no Deal row; system message posted
- [ ] Done: both sides required; offer `remaining` decrement race; request auto-done; sibling threads notified
- [ ] Message after `read_only_after` → 403; offers/deal routes on a night thread → 400
- [ ] Reports: NightPost target, auto-hide at 3, campus scope stages include NightPost
- [ ] Jobs: expire, announce (single push across two simulated instances), digest caps + quiet hours
- [ ] Admin: hostel CRUD, bulk range with skip, delete refused with residents, zone re-stamp, override broadcast, scope limits
- [ ] Regression: `npm test` (existing suites, especially `deals`, `campusScope`, `userDeletion`, `genderRequest`, `notifications`) stays green

**Frontend (manual):**
- [ ] Entry chip: "Opens 9 PM" → "Live" switches at the server time, even with the device clock set wrong
- [ ] Picker shows only eligible block types, shows the lock confirm, and the rules sheet appears once
- [ ] Composer warnings (prohibited, 2× MRP, cash limits, unverified)
- [ ] Live feed updates across two browsers in the same block. A different block sees nothing
- [ ] Night chat: no deal panel, NightDealBar works, read-only banner after grace
- [ ] Settings hostel card: lock badge, request flow, alerts toggle
- [ ] Dark mode, mobile tab bar, and a 360 px width

**Admin (manual):** add VIT Vellore blocks by range, deactivate a letter, set an LH timing override, force-close with a reason, approve a hostel request, hide a night post.

---

## 18. Rollout, migration and metrics

1. **Backend first**, with every campus `night_mart.enabled = false` (the default).
2. **Indexes** (deploy step): run `node backend/scripts/indexes.mjs` (sync) to build the `Hostel` / `NightPost` / `HostelProof` / User indexes. No conversation index change is needed (see **As built**).
3. **Seed:** `npm run seed:hostels` (new script; seeds `vit-vellore` with MH A–T and LH A–H and is idempotent on `code`). Then an admin reviews it in the portal: deactivates letters that don't exist, fills in names, floors and zones, and sets any LH timing overrides.
4. **Ship the frontend + admin portal** (the frontend must be ahead of the flag; see edge case #52).
5. **Pilot:**
   - Enable `vit-vellore`, but keep `hostel.night_mart.enabled = true` only on 3–4 pilot blocks (e.g. MH E, MH M, MH P, LH A). Pause the rest.
   - Announce in those blocks' WhatsApp groups with a link to `/night`.
6. **Expand** to every VIT Vellore block after 2 weeks if the metrics look healthy. Then other campuses, once their admins have configured hostels.
7. **Rollback:** campus `enabled:false` or `force_closed`. The data stays, the entry disappears, and the guards stay in place.

**Metrics (admin analytics):**
- posts per night per block
- **fulfilment rate** (posts that reach `done`)
- median time to first response
- night chats per post
- cash-swap volume
- reports per 100 posts
- auto-hides
- share of campus users with a block set
- 7-day retention of Night Mart users
- alert opt-in rate
- strikes and bans per week

---

## 19. Out of scope (Phase 2 and later; don't build now)

- Images on night posts
- User Block/Mute (needed by Girls Corner too; needs a `Block.model`)
- Night ratings/reviews and a "Night Owl 🦉" badge (the `deals_done` counter is already stored for it)
- Cross-block runners (only if a campus ever lets students move between blocks after curfew)
- "Notify me when someone posts X" saved searches
- In-app UPI intent / payment confirmation
- Block-level "night canteen menu", shared by the canteen operator
- Automatic block verification (hostel ERP / room-allotment integration)
- Recurring posts ("I sell Maggi every night")

---

## 20. Copy strings (use verbatim; put them in `features/nightMart/copy/nightMart.copy.js`)

| Where | Text |
|---|---|
| Entry chip (before / during the window) | "Night Mart 🌙" · "Opens 9 PM" / "Live" |
| Home banner | "Gates closed? Your block's open 🌙" |
| Closed screen | "Night Mart opens at {opensAt} 🌙 Snacks, kettles and cash swaps with people in {block}, right after gates close." |
| Force-closed | "Night Mart is paused until {until}: {reason}" |
| Picker title | "Which hostel block do you live in?" |
| Picker hint | "Only people in your block see your posts. You can't change this freely later, so pick carefully." |
| Lock note | "Your block is locked 🔒 Moved rooms? Request a change with your hostel ID or room-allotment slip." |
| Re-pick badge | "Free re-pick until {date}: new semester, new block?" |
| Day scholar | "Night Mart is for hostel residents. Not a hosteller? No worries." |
| Composer types | "I have" · "I need" · "Cash ⇄ UPI" |
| Cash-swap safety | "Swap in person only. Count the cash together and check the money arrived in your bank app. Screenshots can be faked. Never pay before you meet." |
| Prohibited | "This item isn't allowed on Night Mart (hostel rules)." |
| Medicine | "Medicines can't be posted on Night Mart. Feeling unwell? Contact your block warden or the campus health centre." |
| Gouging warning | "That's more than 2× MRP. Block-mates can report posts they think are overpriced." |
| Contact masked hint | "Room and phone numbers are hidden on posts. Share them in chat if you want to." |
| Respond buttons | "I want this" (offer) · "I can help" (request) · "I'll swap" (cash) |
| First system message | "🌙 Night Mart · {block} · '{title}'. Meet at {meetPoint}. Never pay before you meet." |
| Item gone | "This item is gone 🙏" |
| Request sorted | "Sorted by someone else, thanks for helping!" |
| Chat read-only | "This night chat has closed. You can still report it." |
| Empty feed | "Quiet night in {block}. Post what you need. Block-mates get a ping." |
| Ban | "You're paused from Night Mart until {until}." |

---

## 21. File inventory (for the PR)

**Backend: new**
- `src/models/Hostel.model.js`
- `src/models/NightPost.model.js`
- `src/models/HostelProof.model.js`
- `src/config/nightMart.js`
- `src/utils/nightMart.js`
- `src/services/nightMart.service.js`
- `src/services/hostel.service.js` (also holds the block-change request review)
- `src/controllers/nightMart.controller.js`
- `src/controllers/admin.nightMart.controller.js`
- `src/routes/nightMart.routes.js`
- `src/validations/nightMart.validation.js`
- `src/validations/hostel.validation.js`
- `src/sockets/nightMart.socket.js`
- `src/jobs/nightMart.job.js`
- `src/seeds/hostels.seed.js`
- `tests/nightMart.integration.test.mjs`

**Backend: edit**
- `src/models/Campus.model.js`
- `src/models/User.model.js`
- `src/models/conversation.model.js`
- `src/models/Report.model.js`
- `src/models/Notification.model.js`
- `src/config/constants.js`
- `src/config/accessFeatures.js`
- `src/app.js`
- `server.js`
- `src/routes/admin.routes.js`
- `src/services/deal.service.js` (night chats → `NOT_A_PRODUCT_CHAT`)
- `src/services/moderation.service.js` · `src/services/admin.service.js` · `src/services/notification.service.js` (NightPost in the Reports queue)
- `src/controllers/admin.access.controller.js` (`pendingHostelRequests`)
- `src/sockets/index.js`
- `src/services/conversation.service.js`
- `src/services/message.service.js`
- `src/services/campusScope.service.js`
- `src/services/userDeletion.service.js`
- `src/services/admin.user.service.js`
- `src/controllers/user.controller.js`
- `package.json` (`seed:hostels`, `test:night-mart`)

**Frontend: new**
- `src/features/nightMart/**` (§11.1 was the plan; as built:)
  - `layout/NightLayout.jsx` · `context/NightContext.js`
  - `pages/NightMart.jsx` (browse) · `pages/NightPostPage.jsx` · `pages/NightMine.jsx`
  - `components/NightHeader.jsx` · `NightTabBar.jsx` · `NightSky.jsx` · `NightGridCard.jsx` · `NightMartIcon.jsx` · `NightMartNavButton.jsx` · `NightMartBanner.jsx` · `NightHeroArt.jsx` · `NightCategoryIcon.jsx`
  - `ui/nightUi.js` (shared class tokens)
  - `pages/NightNewPost.jsx` (post form) · `components/BlockGate.jsx` (block step) · `components/NightSetupCard.jsx` · `NightSheet.jsx` · `BlockPicker.jsx` · `RulesSheet.jsx` · `NightReportDialog.jsx` · `MyNightPosts.jsx` · `NightDealBar.jsx` · `HostelSettingsCard.jsx`
  - `hooks/useNightMart.js` · `hooks/useNightActions.js` · `api/nightMartApi.js` · `copy/nightMart.copy.js` · `utils/nightThread.js`

**Frontend: edit**
- `src/app/routes.jsx` (night routes under their own layout)
- `src/context/ThemeContext.jsx` (`forceDark()`) · `src/styles/index.css` (`.night-mode` palette, `nm-*` animations, narrow-card badge rule)
- `src/components/layout/Header.jsx`
- `src/features/user/components/MobileAccountMenu.jsx`
- `src/features/chat/hooks/useChatSocket.js`
- `src/features/product/pages/Home.jsx`
- `src/features/chat/pages/Chat.jsx`
- `src/features/chat/components/ConversationCard.jsx`
- `src/features/user/pages/Settings.jsx`
- `src/features/notification/utils/notificationMeta.js`
- `src/features/help/faqData.js` · `src/features/help/pages/FAQ.jsx`

**Admin portal (`Unideals-Admin`): new**
- `src/features/nightMart/api/nightMartApi.js`
- `src/features/nightMart/useNightCampuses.js` · `src/features/nightMart/hostelMeta.js`
- `src/features/nightMart/pages/NightMartAdmin.jsx` (blocks + settings)
- `src/features/nightMart/pages/HostelRequests.jsx`
- `src/features/nightMart/pages/NightPosts.jsx`
- `src/features/nightMart/components/NightSettingsPanel.jsx` (settings, override, re-pick)
- `src/features/nightMart/components/HostelDialogs.jsx` (add/edit, bulk add)
- `src/features/nightMart/components/UserNightSection.jsx`

**Admin portal (`Unideals-Admin`): edit**
- `src/layouts/navigation.js` · `src/layouts/Sidebar.jsx` · `src/layouts/Navbar.jsx`
- `src/layouts/AttentionContext.jsx`
- `src/app/App.jsx`
- `src/features/users/components/UserDetailsDrawer.jsx`
- `src/features/reports/reportMeta.js` · `src/features/reports/pages/ModerationQueue.jsx` · `src/features/reports/components/QueueItemCard.jsx`
- `src/shared/constants/constants.js` (report reasons, audit labels)

**Docs**
- this file
- `docs/README.md` (index row)
- `docs/architecture/notifications.md` (new `night_mart` type and alerts)

---

## Open questions for review

1. **Window end:** is 06:00 (when the gates reopen) right, or should the default close earlier (e.g. 02:00)? Admins can change it either way.
2. **VIT Vellore letters:** confirm the exact MH and LH block letters (the seed uses the full A–T and A–H ranges) and whether any blocks are physically connected and should share a zone.
3. **LH curfew:** do the ladies' hostels close at the same time as the men's?
4. **Cash-swap fee:** keep exact swaps only, or allow a small fixed fee (e.g. ₹10)?
5. **"Made by me" food:** allow it with a tag and a disclaimer (current spec), or allow only packaged items?
