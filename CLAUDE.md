# SU'rreal Magical Journal · 14su (English)

English crystal journal: React 18 + TypeScript + Vite, TanStack Query, Supabase project `tjouaydmwmokbuomyyub`, crystal/WebGL theme in `src/crystal/`. Dev: launch config `journal14-5194` (port 5194; 5192 belongs to `~/Desktop/13su`; 5190 belongs to `~/Desktop/10sujournal`, 5188 belongs to `~/Desktop/8sujournal`, 5186 to `~/Desktop/7.sujournal`; 5176 may be served by `~/Desktop/6journalsu`). Make sure the server runs from THIS folder. Folder `~/Desktop/11su` (copied from `~/Desktop/10sujournal` on 4 Dec 2026; that one from `~/Desktop/8sujournal` on 1 Dec 2026; earlier `7.sujournal` → `4sujournall` → `4magical journal` → `3su.journal` → `su magical journal2`; Turkish original: `~/Desktop/Su Kristal Defter`).

## ⚠️ Token economy (MANDATORY — read first)
- NEVER spend tokens unnecessarily (gereksiz token harcama): do only what was asked, with the fewest tool calls and short replies; no extra checks, agents or screenshots that change nothing.
- One task per chat: when a task is done, tell the user to start a NEW chat (long histories are the main cost). Never fork a long chat.
- Do NOT re-read files; grep exact lines. Never open `public/collections.json`, `public/nft/`, `package-lock.json`, `node_modules/`, `ios/build/`; never dump long files or logs.
- Edit in ONE batched script per round; type-check once. Screenshots only for a visible result, scale 0.5, never repeated.
- No exploring beyond the request. Reply in Turkish, short: what changed, what is unverified.

## Repos & deploy
- Current public app: repo `busrasuhaydar/7.sujournal` (remote `journal7`, local `main`; 10sujournal has no repo of its own yet — do not push to `journal7` without being asked). Live: https://busrasuhaydar.github.io/7.sujournal/. Previous: `5sujournall` (remote `journal5`), `4sujournall` (`journal4`), `3su.journal` (`journal3su`), `su-magical-journal3` (`journal3`), `su-magical-journal2` (`journal2`).
- GitHub Pages: `https://busrasuhaydar.github.io/<repo>/`, workflow `deploy.yml`; Vite base comes from the repo name. `.env` is committed and holds only the Supabase URL + anon key (never add secrets).
- This Mac has two `gh` accounts; run `gh auth switch -u busrasuhaydar` before pushing. After a push check `gh run list`; if no run started, `gh workflow run deploy.yml`.

## Differences from the original
- All UI text is English; dates use English month/weekday names; locale `en-US`/`en-GB`; time zone is still Europe/Istanbul.
- Routes are English: `/calendar/{year,month,week,agenda}`, `/day/:date`, `/tasks`, `/projects/:slug/{overview,tasks,gallery,pages,notes,timeline,social,opportunities,contacts}`, `/opportunities/:id`, `/contacts`, `/ideas`, `/collections/:slug`, `/gallery`, `/files`, `/settings`, `/social`.
- `public/collections.json` (was `koleksiyonlar.json`); collection projects still use the DB slug prefix `koleksiyon-<slug>` (existing data).
- Deployed from this project: `backup`, `calendar-sync`. The other `supabase/functions/*` are translated but not deployed (the live ones are the original Turkish versions, shared with the original app).
- Existing DB rows keep their Turkish values (task categories, project titles, etc.).

## Rules carried over
- Single-record principle, soft delete (`deleted_at`), RLS with `owner_id`, `memory_entries` append-only.
- Every button has an icon (lucide-react); no overlapping/fixed-position items (exception: the user's own free layout, canvas items and menus on desktop); check 375px and desktop.
- New CSS goes at the END of `src/styles/crystal.css`; add new pages to `NAV` in `src/crystal/Nav.tsx`.
- Check = `npx tsc -p tsconfig.json`. Reply to the user briefly.

## Pro features (migrations 0009–0017)
- Backups: `backups` table + private `backups` bucket, edge function `backup` (deployed; cron `weekly-backup` Sun 03:00 UTC). Google Drive needs secrets `GOOGLE_DRIVE_CLIENT_ID` / `GOOGLE_DRIVE_CLIENT_SECRET` (redirect URI: `<SUPABASE_URL>/functions/v1/backup?drive_callback=1`).
- Shared block editor `src/components/editor/` (BlockEditor, PageView, PageTree, History, Backlinks). Journal = `pages.journal_day`; free pages = `pages.project_id is null`. `[[page:id|Title]]` tokens → `entity_links` (from_type `page_mention`).
- Full-text search RPC `search_content(q)`; trash RPC `trash_list()`. Trash keeps items until the user deletes them: do NOT run `0012_history_trash_purge.sql` (30-day purge).
- Offline: `src/lib/offline.ts` (IndexedDB query cache + write queue via custom supabase fetch).
- New tables: inbox_items, artworks, application_kit, tags, tag_links (all: owner_id, RLS sahip_erisimi, log_change, deleted_at, realtime, TABLE_KEYS). Print pages live outside the Shell under `/print/*`.

## Personalization & important features (migrations 0018–0019)
- Both are applied to the live DB (0019 in parts, without its `drop trigger` / `unschedule` lines).
- Packages added: `@dnd-kit/core|sortable|utilities` only.
- Layout prefs live in `profiles.ui_prefs` (`layout`, `home_presets`, `dock`, `nav_pins`, `sort`, `view`, `defs`, `calendar`, `look`, `recent_blocks`). Edit mode = `src/lib/layout.tsx` (`useLayout`, `EditableItem`, `Sortable`, dnd-kit). Definitions/calendar/look applied in `src/lib/defs.ts`. List manual order = `position` + RPC `set_positions` (`src/lib/listSort.tsx`).
- Editor: `blockParts.tsx` (toolbar, format bubble, plus menu, paste, embed), `extraBlocks.tsx` (drawing, button). Columns = `content.row/col`. Inline tokens `__u__ ~~s~~ ==h== {c:|} {h:|} {d:|}`.
- Custom RRULE: `src/lib/rrule.ts` ↔ DB `rrule_next` / `complete_task`. `@date` parser `src/lib/dateParse.ts` (TR+EN).
- Automations: table `automations`, triggers `run_automations`, cron `date-automations`. Edge function `calendar-sync` (deployed, verify_jwt off): ICS feed `?token=` + hourly external ICS import (cron `calendar-sync`). Cron `month-summary` → `/summary/:period`.

## Free layout (src/lib/freeform.tsx, src/components/FreeCanvas.tsx)
- DOM-level engine: every `.main .glass.panel` (not record cards in `.cards`) can be resized from its corner/right/bottom edge and hidden (prefs `boxes[route][title]`: `w`,`h`,`hide`; old `x`/`y` are ignored — no free offsets, they caused overlaps). Width inside a grid = column span (`--fx-span`, Home grid is 12 columns on desktop), elsewhere px; height = px. Boxes inside a sortable `.ed-item` size the wrapper; reorder with the dnd-kit grip. Any button/heading text renamed (`renames[original]`) or hidden (`hidden_ui`). Canvas items (note/link/label, `canvas[route]`) sit in a flow row under the page content (order = `y`), drag grip reorders, corner resizes. Right-click (long-press on touch) opens the context menu. Phones (≤760px, one column): only height is adjustable, stored separately as `mh`; desktop/tablet `w`/`h` are not applied there. Touch screens (`pointer: coarse`) get 40px edit buttons and larger handles.
- Layout prefs saves are queued in `usePrefsWriter` (`src/lib/prefsSync.ts`); profile refetches keep the local `ui_prefs` while a save is in flight (prevents snap-back jitter). No wiggle animation in edit mode.

## Properties & views (migration 0020, applied to the live DB)
- `property_defs` (custom fields per entity: task/artwork/opportunity/contact/project/idea) + `props jsonb` on those tables, keyed by def id; write single values via RPC `set_prop` (atomic merge). `saved_views` (table/board/calendar/gallery/list + config: filters, sorts, group_by, date_by, visible, hidden).
- Registry of built-in fields + hooks: `src/lib/props.ts`. UI: `src/components/db/` (Database.tsx, cells.tsx, dialogs.tsx = FieldSettings + RecordPeek with "Linked here" reverse relations, DbSwitch.tsx = Classic/Database toggle per page via `ui_prefs.view["db:<page>"]`).
- Page block type `view` (content `entity`, `view_id`) embeds a database view in any page (`/Database view`).
- Relation values live only in `props` (not copied to `entity_links`); `src/components/db/Incoming.tsx` reads them for page Backlinks and the project "Linked content" panel.
- Editor blocks (migration 0021, applied): `toggle` (content.collapsed; children = following blocks with larger indent, `>> ` shortcut, ⌘↵ toggles), `code` (``` shortcut, Enter = newline, ⌘↵ exits), `table` (content.cells/header), `synced` (content.ref → live edit of the source block), "New subpage" (creates `pages.parent_id` child). Select mode: "Sync copy" and "Move to…" another page. `pages.position` is an integer.
- Live rich text: text blocks are contenteditable (`src/components/editor/RichText.tsx`, `rich.ts`) but still STORE the same inline token string (`**b**`, `{c:#hex|..}`…) so the Turkish app and old pages keep working; nested formats are supported by the shared parser. Code blocks stay textareas. Top toolbar + insert menu + quick picks + editor settings: `toolbar.tsx` (prefs in `ui_prefs.editor`).

## Navigation & templates (migration 0022, applied to the live DB)
- Table `templates` (kind: page/journal/project/opportunity/idea/task/contact/artwork/event, free-text `category` = the user's own template type; page and journal templates show up in each other's pickers; task/contact/artwork/event store `content.fields`). Built-ins live in `src/lib/templates.ts` (code), user templates in the table; the journal default (`ui_prefs.default_templates.journal`) auto-fills new days. New template can be started from anywhere via `openNewTemplate()` (host in Shell).
- Engine: `src/lib/templates.ts` (capture*/apply*, `insertPageTree`), `src/lib/recordOps.ts` (duplicate, move, copy link). UI: `TemplateUI.tsx` (picker + save dialog), `RecordMenu.tsx` ("⋯ More": copy link, duplicate, move, favorite, save as template; used for pages, projects, opportunities, ideas, tasks, contacts, db RecordPeek), `SideTree.tsx` (sidebar page tree; open state in `ui_prefs.tree_open`), Settings → `settings/Templates.tsx`.

## Fixes (migration 0023, applied)
- 0023 revokes EXECUTE on SECURITY DEFINER helpers from anon (and from signed-in users except `add_enum_value`, which Personalize uses). Triggers/cron unaffected.
- Old Turkish URLs (`/gun/:date`, `/firsatlar/:id`, `/sosyal?icerik=`, `/ayarlar`, …) redirect via `src/lib/legacyRoutes.tsx` (catch-all route). The live `dispatcher` edge function is the Turkish one and still writes those URLs.
- Pages are lazy-loaded in `main.tsx` (Suspense in Shell around `<Outlet />`). Tag matching uses a dotless-i-safe lowercase (`low()` in TagPicker); `autoIcons.tsx` rules match English and Turkish labels.

## Language switch & menu groups
- UI is English. The small EN / TR switch in the top bar (and on the sign-in screen, `src/components/LangToggle.tsx`) translates the visible UI in place: `src/lib/i18n.ts` walks text nodes + `placeholder`/`title`/`aria-label` with the dictionary `src/lib/i18n-tr.ts` (exact trimmed English → Turkish, plus date / prefix / " · " patterns) and restores the original on EN. User content is skipped (`.blocks`, `.rt`, contenteditable, inputs, `.no-i18n`). Choice is per device (`localStorage su-lang`). **The user's own words are never translated, in either language**: `setUserData` (fed from the React Query cache in `src/lib/data.ts`, except system data `notifications`/`holidays`/`weather`) protects every content string (titles, names, notes, categories, collection names/descriptions, renamed labels). In EN mode only Turkish system notifications from the shared dispatcher are shown in English (`EN_FIX`).
- When you add English UI text, add its Turkish line to `src/lib/i18n-tr.ts`.
- Menu: default groups **Studio** (Gallery … Contacts) and **Settings** (Files, Templates `/templates`, Trash `/trash`, Preferences `/settings`) come from `DEFAULT_NAV_GROUPS` in `src/crystal/Nav.tsx` until the user edits menu groups (then `ui_prefs.layout.nav.groups`).

## Free placement & backgrounds
- Tablet & computer: in edit mode every box has a move handle (top right) + right/bottom/corner resize. First move switches the screen to free placement (`ui_prefs.free_layout["<route>|d"|"|t"]`: x/w = share of page width, y/h px). Boxes never overlap: `resolveFree` pushes boxes down to keep `ui_prefs.free_gap` (default 24 px, "Spacing" slider). Edges snap to neighbours (pink guides). "Tidy up" = `tidyFree`, "Automatic layout" removes the free map. Canvas notes/link buttons live inside `.main` and take part (`data-fx-key="cv:<id>"`). Phone: one column, reorder + height only.
- Layout keys use the English source text (`sourceText` from i18n) so TR mode keeps the same layout.
- Backgrounds: every one used is listed in Settings → Personalize → Background gallery (storage `files/<uid>/ui/bg-*` + `ui_prefs.bg_history`). The current background is cached on the device (Cache Storage `su-bg`) and shown at start-up by `bootBackground()`; `index.html` sets `.bg-pending` so the castle never flashes. Signed `look` URLs are not persisted.
- Speed: signed file links are batched (`createSignedUrls`) and kept 6 days on the device (`localStorage su:signed`, 7-day links) so images come from the browser cache; the artwork viewer shows the CDN's resized image (`displayUrl` in `src/lib/nft.ts`, ~60 KB) instead of the IPFS original, and preloads ±2 neighbours. Originals are still used for save / copy / share.
- Artwork viewer text sits on a near-opaque frosted pane (`.lb .lb-card` at the end of crystal.css) so it is always readable.
- NFT images are stored in this site: `public/nft/full/` (full resolution; files above 4K capped at 3840 px) and `public/nft/thumb/` (480 px), paths in `collections.json` (`lf`, `lt`), made by `scripts/fetch_nft_images.py` (re-run to add new artworks). `useNfts` swaps them in (`thumb`, `full`); the remote originals stay for Save original / share. The service worker keeps every viewed image on the device (cache-first `su-img-v1`, also storage images keyed without their token).

## Page turn, zoom, free layout v2, undo
- Edit mode is calm: no animations/blur (`html.editing` rules at the end of crystal.css), WebGL frozen and redrawn only when a slab or box moves. Do not re-add page entrance animations on `.main > *`.
- Zoom never changes the look: no `html.zm` / CSS-glass fallback; the WebGL scene is not resized while pinch-zoomed.
- Free layout: stable box keys (`hero`, `ed:<id>`; old heading keys still read), resize from every edge/corner, auto-scroll while dragging, Alt = no snapping. The edit overlay lives inside `.free-wrap` (scrolls with the page).
- Edit mode undo/redo: `src/lib/undo.ts` (⌘/Ctrl+Z, ⇧⌘Z / Ctrl+Y, bar buttons).

## Page fold, deletes, text size (Nov 2026)
- Page turn v8 (`src/crystal/pageTurn.ts`): real paper fold — fold line = perpendicular bisector between the bottom-right corner and its moving position. The printed copy (`pf-flat`) NEVER moves: only its clip-path polygon follows the fold (a rotating clip box + counter-rotated content resampled text/images every frame = shimmer; do not go back to that). Only plain paper (`pf-flap` back side, crease) and shadows rotate. Driven by rAF; warmed up two frames before playing. Forward peels right→left, back lands from the left. The sheet stays on its page (never over the side menu). Copies are transparent so the real frosted page shows; the live page underneath is clip-path cut to the uncovered side only (never shows through), the leaf back is light frosted glass.
- Sub-pages turn only their own area: wrap it in `<TurnRegion scope tabs>` (`src/crystal/TurnRegion.tsx`) — used by project tabs, calendar views and Pages.
- Deleting anything: `useRemove()` (`src/components/useRemove.ts`) = soft delete + toast with Undo (`toast.ok(text, undo)`). Subtasks: `src/components/Subtasks.tsx`.
- Text size: every CSS font size is `calc(Npx * var(--ts, 1))`; `applyLook` sets `--ts`. New CSS font sizes must use the same form.
- Collection projects get a random artwork cover + round icon (`useCollectionArt` in `src/lib/nft.ts`, seed in `ui_prefs.cover_seed`). Profile photo history: `ui_prefs.avatar_history` + `avatar-*` files.

## Public app (everyone has their own profile)
- Public name: **SU'rreal Magical Journal** (short name / home screen: "SU'rreal"). Only the Google Drive backup folder keeps the old name (set by the deployed `backup` function).
- Public routes without sign-in: `/privacy`, `/terms` (`src/pages/Legal.tsx`, EN+TR, [BRACKETS] = owner must fill in). Password reset: Login → Forgot password → email → `/reset-password` (`ResetPassword.tsx`). Sign-up needs 8+ chars and accepting the terms.
- Delete my account: Settings → Account (`settings/Account.tsx`) → edge function `delete-account` (deployed, verify_jwt on): wipes `files/<uid>`, `backups/<uid>`, user secrets, then the auth user (all tables cascade).
- One device, many accounts: `useSession` wipes the local cache (React Query, IndexedDB, `su:` prefs) when a different account signs in or on sign-out (`clearLocalData`).
- Crash protection: `ErrorBoundary` around the app and around each screen (keyed by path).
- The built-in NFT collections are the original artist's: `useNftEnabled()` = account already has `koleksiyon-` projects or `ui_prefs.nft_builtin`; new accounts get none (menu item hidden, Home window shows an empty art invite). New users see a Welcome card on Home until `ui_prefs.welcomed`.

## Native app & phone notebook (Nov 2026, not yet published)
- Capacitor iOS shell: `capacitor.config.ts` (appId `app.surreal.journal`, name SU'rreal), project in `ios/` (Swift Package Manager, no CocoaPods). Build: `npm run ios:sync` (vite build + cap sync, drops `public/nft` from the bundle) then xcodebuild for the simulator (`-derivedDataPath ios/build`). `src/lib/platform.ts`: `isNative`, `WEB_URL` (NFT images and email links point to the website inside the app).
- Phone notebook (≤760px): chrome spine rings on the left (`NotebookRings` = the same Ring image as the computer spine), crystal index tabs on the right down to the bottom (`IndexTabs`, src/crystal/Notebook.tsx), chrome-framed profile photo in the top bar (`.cr-medal-top`, replaces the text title), page number, Contents sheet with leaders. The user rejected an eyelet strip — keep the chrome rings.
- Phone pages: Tasks always the classic list (no database table) + `QuickAdd` (src/components/QuickAdd.tsx); Calendar week = day cards, colour key folded (`LegendBox`); `useNarrow()` in src/lib/useNarrow.ts.
- Compact rules: saved box heights (`.fx-h`) are only a max-height; Home grid packs as masonry (`useMasonry`, src/lib/masonry.ts, 2px rows, `--m-span`); edit mode "Fit to content" (`fitFree`) shrinks free-layout boxes. Desktop artwork window keeps its size; quote under it is a small crystal card.
- Menu: group names are plain labels (no arrows, nothing folds; hidden in the tablet icon rail). Profile medal: 2px chrome frame, fits the rail.
- Glass: see "Crystal glass — CURRENT state"; off-screen slabs are skipped (they drew stray lines). Speed: DPR cap 1.25 touch / 1.5 desktop, no idle light drift, fewer petals/sparks.
- Project cards (`data-fx-key=pj:<id>`) take part in free placement like Home boxes.

## Crystal glass & typography — CURRENT state (v23, published)
Rules at the END of `src/styles/crystal.css` win; earlier crystal blocks are overridden layers (v16–v23 use long `html.xg.xg…` selectors: a new rule needs more `.xg` than the last block, currently > 82).
- Optics in `src/crystal/shaders.ts` (`LIQUID`, adapted from iyinchao/liquid-glass-studio, MIT): Snell lens, `crystalFrame` (double pearl-chrome rim), `crystalGlints` (corner bloom + star glints). Background blurred once per picture (`BLUR`, `bakeBlur` in `scene.ts`). `BOX` draws every page box (`BOXES` list in `scene.ts` AND crystal.css), `GLASS` draws the notebook frames.
- Owner's reference art: crystal flowers/icons cut from it are `public/crystal/*.png` (box corner backgrounds, ring flower, binding flower). Headings Great Vibes pearl chrome, body Figtree, near-black ink; pastel glass pill buttons (Task / Daily plan pink, Idea cream).
- Home hero: two-line date (`.d1`, `.d2`), weather+time capsule right of the `.d2` line (below it on phones), large art window in the right column (~33%), kept clear of the rim. The hero hugs its content in free layout (`paintFree` in `freeform.tsx`); every free box grows to its content and pushes the ones below.
- WebGL canvas inside `#root`; page-turn panes follow paper (`crystal.hold/fold`).

**User verdicts (do not undo)**
- Always a crystal notebook: cover, page, spine, chrome rings, lock, crystal glass + realistic chrome frames. Removing outer frames or painting boxes without chrome was rejected.
- Nothing may overlap, touch or be cut off (check 375px, ~1160px, ~1570px and edit mode).
- Ring flower = behind the 3rd ring's wire with its right side hidden in the binding (threaded look, loved) plus a small flower low on the binding.
- Date lettering stays modest (huge date rejected). Weather/time elegant, beside the date. Art window large, never touching the glass.
- Notification panel must stay fully on screen and readable.
- Rejected: frosted/opaque faces, thin titles, rainbow dispersion, thin dark lines, milky oval in top bar. Never CSS `backdrop-filter` inside `.main`; no looping animations on boxes.
- Goal: look as close as possible to the owner's reference image (pink flower background = owner's own upload).

**Not tested**: real iPad, popups other than notifications, project and other inner pages with v16–v23.

## Reference look (v24, not yet published)
- `<html class="ref">` + last blocks of `crystal.css`: home layout/lettering/seven slim chrome rings/flowers after the owner's reference picture; glass is live WebGL (`rosePearl`, `rimBloom`, `stackedEdges` in `shaders.ts`) and must look rosy crystal on ANY background.
- Rejected: cutting the reference picture into image assets (pixelates, ignores the background); big heavy rings. Menu icons round. Render DPR stays light (higher only when pinch-zoomed) — heavier froze the preview.
- Computer screens (≥1100px, aspect ≥1.45): last block "reference geometry" places every part at the reference coordinates (1672×941).
- **User verdict (30 Nov 2026), overrides "rosy crystal": the glass must NOT be pink** — it is real clear glass (`glassSlab`: refraction, Fresnel, thick-edge bands) that takes every colour from the background; reflections sample the background too. No tint constants in the shaders.
- Computer layout is a fixed stage: the notebook keeps the reference's 1672×941 proportions at any window (≥1000px, aspect ≥1/1), centred (`--sw/--sh/--sx/--sy` in CSS = `stage()` in `scene.ts`). Rings are their own pass above the boxes (`RINGS`); ribbon, hinge, rail, petals are drawn in `BOOK`.
- User verdicts: chrome stays the pearl pink-lilac `studio` (only the GLASS takes background colours, via `mirrored`); no opaque/milky faces or bands — scrolled pages hide the top-right buttons instead of cutting a strip.
- **Current notebook on computers = the owner's picture** `public/crystal/notebook.png` (made from their black-background render: alpha from brightness, rings/ribbon solid), `.cb-art` in Shell, laid on the fixed stage; `.cb-left/.cb-right` are zoomed (~.94) to sit inside its openings. The procedural notebook/ring shaders were removed; `BOOK` only gives the two pages faint glass. This overrides the older "no image assets" verdict (owner supplied the image and asked for it).
- User verdict (1 Dec 2026): keep the picture notebook down to phone size. All widths ≥761px use one scale: layout at 1672×941 CSS px, `zoom: var(--k)` on `.cb-book` / `.cb-art` (`fitNotebook` in `main.tsx`; `stage()` in `scene.ts`; BOX shader `uK`). Overrides the older ≥1000px/aspect notes.
- 761–1100px must match the computer layout (menu with labels): old tablet icon-rail rules are scoped to `:where(html.editing, html:not(.ref))`, and `min-width:1101px` blocks have a `:where(html.ref:not(.editing))` copy right after them (edit both).

## Current notebook & compact layouts (1 Dec 2026, not committed or published) — overrides older notes above
- `public/crystal/notebook.png` (the owner's picture) is the notebook at every width: landscape = fixed 1672×941 stage (≥761px); upright windows and phones = rebuilt on a canvas by `src/crystal/tallBook.ts`. The older CSS phone rings/cover frames are hidden.
- Upright (≥761px, aspect < 1.3, `html.tall`): design width 1000, height follows the window; glass between rings is stretched, one ring is cut out and repeated down the spine.
- Phone (≤760px, `html.pbook`): same picture without its left cover (`narrow()`: spine + rings + right page, above the bottom bar); index tabs sit outside the right edge and must be fully on screen.
- The picture must be redrawn whenever `.cb-art` appears (`onLoad={repaintBook}` in Shell), otherwise after sign-in the wide picture is squeezed over the content. Check layouts while signed in too.
- Compact home (`.tall` / `.pbook`, last blocks of crystal.css): low wide date band with small art window; "What should I do now?" (`.hg-now`) and "Today’s Plan" (`.hg-plan`) always first, side by side, near-square, content scrolls inside; tighter panels, headings and buttons on all pages.
- Page turn: copies keep the `cb-right` class and the live CSS zoom (`zoomOf` in pageTurn.ts); the leaf back stays see-through (the opaque one was rejected).
- Dev-only auto sign-in (owner's request, 7 Dec 2026): `src/lib/supabase.ts` signs in from git-ignored `.env.development.local` (`VITE_DEV_EMAIL` / `VITE_DEV_PASSWORD`, filled by the owner) only when `import.meta.env.DEV`; not in `vite build`. Never write the password yourself. Sessions persist per origin: if the preview moves to another port (5197, 5198…) it starts signed out — launch config has `autoPort: false`; when 5194 is already served from this folder, open http://localhost:5194 instead.

**Open / not verified**
- Overdue tasks do not fit the phone "Today’s Plan" box (asked: show only a "7 overdue tasks" line? no answer yet).
- Background shifting on page change: not reproduced after the page-turn fix; owner has not confirmed.
- Safari, a real phone, 320px, edit mode in the new layouts, project/calendar sub-page turns.

## v25 (1 Dec 2026, not committed or published) — overrides older notes above
- User rules: buttons and glass never touch (top buttons have their own strip above `.cb-scroll`); no needless gaps at any size; art window = full height of the hero box (quote hidden); popups near-opaque; phone tabs keep an edge margin, bottom bar slim.
- View mode packs free layouts (`packFree` in `freeform.tsx`: natural heights, no holes); edit mode shows the saved layout.
- The binding in `notebook.png` is cleaned at run time (`cleanRod`, `WIRE` in `tallBook.ts`), on every screen shape.
- Not checked: edit mode, 375px, pages other than Home / Day / Calendar month / Ideas.

## v26 (1 Dec 2026) — overrides older notes above
- No frosted pane on the right page (owner: "silly opacity"); only a soft edgeless veil behind the menu (`book()` in `shaders.ts`).
- Scrolled content fades at the page edges (CSS mask on `.cb-scroll` + `uFade` in the BOX shader); never a hard slice under the top buttons.
- Last blocks of `crystal.css`: nothing wider than its page, home boxes grow with content (no fixed heights), saved-height boxes scroll inside, phone/320px rules.
- Public repo for this folder: `busrasuhaydar/10sujournal` (remote `journal10`).

## Edit-mode fix (3 Dec 2026, not committed)
- The notebook frame engine (frame.ts, frame.png, notebook picker) was tried and REMOVED at the owner's request: the notebook is `public/crystal/notebook.png` only. Do not re-add a notebook-picture upload.
- Edit mode was broken because a reference rule forced `top:auto` on Home cards and the hero stayed `position:relative`, and `freeTop` counted the masonry grid / "add a box" card (feedback loop pushed boxes thousands of px down). Fixed: strongest `.fx-abs` rule at the end of crystal.css, `freeTop` ignores free-box wrappers, trailing items get `.fx-tail` below the last box, box growth measured from children (`contentHeight`), not scrollHeight.

## Notebook choice (3 Dec 2026, not committed) — Settings → Appearance → Notebook
- `ui_prefs.look.book`: `picture` (default, notebook.png) or `crystal`. `applyLook` toggles `html.crys` (keeps `ref`, so BOTH share the same stage, scale, compact layout, top-button strip, fades and free layout); device copy `localStorage su:book` read in `index.html` (no flash).
- Crystal: `scene.ts` `crystalBook()` draws cover + left page + spine + right page as one joined notebook around `.cb-left/.cb-right` (pages reach 30·k past their content; phone: cover = `.cb-art` box, clear of the index tabs). Only the chrome rings come from the picture (`lengthen(..., ringsOnly)` in tallBook.ts); `.cb-art[data-kind]` (p/c) hides a picture made for the other notebook.
- Both modes: menu ends ≥10px before the rings, page boxes start ≥10px after the ring tips (`.main` padding-left 22px), page tree never wider than the menu, menu scroll end fades.
- Crystal notebook is centred (`translate` on `.cb-book`/`.cb-art`, last blocks of crystal.css): even margins at every window shape.
- Both modes: task/row/file/artwork cards have ≥14px inner padding (nothing on the glass rim); phone index tabs shrink their labels on short screens (container query on `.cb-tab`).
- NFT items without a stored preview (`lt`) use the stored full copy (`lf`); query key `nft-data/local-v4`. One item has no local copy at all (remote only).

## 11su (4 Dec 2026) — overrides older notes above
- Public repo `busrasuhaydar/11su` (remote `journal11`), live https://busrasuhaydar.github.io/11su/.
- Top buttons (EN/TR, Edit, search, bell) sit in a strip ABOVE the notebook, never touching it: `BOOK_TOP` / `bookTop()` / `BOOK_FIT` (.97) in `src/crystal/tallBook.ts`, used by `fitNotebook` (main.tsx, `--tt`) and `stage()` (scene.ts). `.cb-right` uses `overflow: clip` + `overflow-clip-margin` so `.cb-top` can sit above it.
- Glass is clear: the GLASS shader no longer mixes `liquidBody` (blurred, whitened body) and the `page` slab has no frost. Rejected again: any white/blurred/opaque face.
- No glass is drawn for elements inside a closed `<details>` (`measureBoxes` in scene.ts).
- Notebook choice: its own "Notebook" panel at the top of Settings (`NotebookSettings` in Personalize.tsx).
- Edit mode = WYSIWYG: it shows exactly the view-mode (packed) layout; drags start from what is on screen. Moving a box uses `flowFree` (stack by middle line → boxes swap and make room). Free placement works on every width (phones have their own map `<route>|p`).
- Edit tools live in `.ed-dock` inside `.cb-top` (icons only, help in the ⓘ tooltip); saved Home layouts are a dialog behind "Saved layouts" (PresetBar). Nothing is inserted into the page in edit mode.
- Touch screens/phones: ONE small pink dot (14px) inside each box's bottom-right corner with a 44px invisible grip around it; other corner/edge dots hidden there. NEVER disable page scrolling (owner): only the dot and the ✥ button take the finger. Rejected: a separate resize button in the box toolbar, hold-to-drag delays.
- Buttons never on a glass rim: rows/cards padding 20×24px, panels ≥26px sides (last blocks of crystal.css); chips in rows truncate with "…".
- Email notifications need `RESEND_API_KEY` in the Supabase secrets (not set).

## 11su notebook gallery & no-cut rules (4 Dec 2026, not committed)
- Crystal notebook rings = the picture's photographic chrome ring drawn larger (`lengthen`, `k` 1.15 / phone 1.45). The `chrome.ts` rendered ring was tried there and looked like a flat bar.
- Settings → Notebook is a two-card gallery (`.nbk-*`); switching cross-fades with `startViewTransition` after `bookPainted()`.
- Nothing cut off: edit tools wrap onto more lines, compact Home Now/Plan boxes grow with content (no inner scroll), edit mode ≤1100px reserves a tool strip inside each box.

## Layout modes, name tips, 3D rings (4 Dec 2026, not committed) — overrides older notes above
- Edit mode has three modes per screen and device class (`ui_prefs.layout_mode`): `grid` (page rows; any box resizable, `boxes[route][key]` w/h, phone mw/mh), `snap` (anywhere, no overlap), `raw` = "Free" (owner asked: no rules, overlap allowed — the only exception to no-overlap). A size the user chose (`FreeItem.s`, `.fx-h`) is exact; content scrolls inside.
- The edit panel (`.ed-dock`) is the first thing inside `.cb-scroll` (labelled tiles + mode switch), no longer in the top strip. The side menu is edited only after "Edit menu". Resize handles stay inside boxes.
- Icon-only buttons show their name on hover: `src/components/Tips.tsx` (uses aria-label/title; give every icon button one, and a TR line / PREFIX in i18n.ts).
- Crystal notebook rings are real 3D chrome loops: `src/crystal/rings3d.ts` (`three`, rendered once, drawn by `tallBook.ts`). The picture notebook keeps its photo rings (owner: crystal only). Ring = physical chrome (clear coat) + studio soft boxes, hinge sleeve, rolled grommets, 2x super-sampled.
- Newest CSS overrides use `html #root#root …` (beats the long `.xg` selectors).
- Dev only: HMR can re-run `main.tsx` and hang the preview tab / hold the Supabase auth lock; close the Browser pane and reopen instead of reusing the tab.

## 13su (4 Dec 2026) — overrides older notes above
- Folder `~/Desktop/13su`, public repo `busrasuhaydar/13su` (remote `journal13`), live https://busrasuhaydar.github.io/13su/.
- Migration 0025 (applied): `tasks.planned_due`; an early "done" moves the task to today and remembers the planned day; `uncomplete_task` restores it. Completing a future task asks first (`useCompleteTask` in data.ts, window.confirm EN/TR).
- Migration 0026 (applied): `gen_auto_reminders` for tasks AND events (trigger `events_auto_reminders`): "Yarın · …" day before 09:00, "Bugün · …" 09:00 (or 30 min before an early start), "15 dakika sonra · …" for timed ones; passed-but-current ones fire at once; never twice. Labels are Turkish (live dispatcher is Turkish); EN mode translates via `EN_PATTERNS` in i18n.ts.
- E-mail setup guide: `docs/EMAIL_NOTIFICATIONS.md` (needs `RESEND_API_KEY`; live dispatcher ignores per-task `channel='email'`).

## 14su (4 Dec 2026) — copy of 13su + tests and telemetry (no repo of its own yet; remote still points at 13su — do not push)
- Tests: `npm test` (Vitest, `tests/unit/`: rrule, dateParse, telemetry privacy), `npm run test:e2e` (Playwright, `tests/e2e/`, own dev server on port 5195, desktop 1440 + phone 375). Signed-in tests need a TEST account in git-ignored `.env.e2e` (`E2E_EMAIL`, `E2E_PASSWORD`), otherwise skipped. Vitest stays on v2 (Vite 5).
- Telemetry `src/lib/telemetry.ts`: Sentry crash reports (`VITE_SENTRY_DSN`, on by default, user can switch off) + PostHog usage stats (`VITE_POSTHOG_KEY`, optional `VITE_POSTHOG_HOST`, default EU; only after "Allow" on the Home consent card `AnalyticsConsent`). Nothing is sent without the keys. Never send emails, titles or text: only account id, screen name (`screenName` strips ids/dates/slugs) and write events from `trackingFetch` (`tasks_created`, `pages_deleted`, `rpc_complete_task`…). Switches: Settings → Account (`PrivacySwitches`, `src/components/Privacy.tsx`). ErrorBoundary reports crashes.

## 14su published (6 Dec 2026) — overrides "no repo of its own yet" above
- Repo `busrasuhaydar/14su` (remote `journal14`), live https://busrasuhaydar.github.io/14su/.
- Same code also in `justssu/su-crystal-journal-en` (remote `crystalen`, gh account `justssu`: `gh auth switch -u justssu` before pushing, switch back after), live https://justssu.github.io/su-crystal-journal-en/.
- Both deploy with `.github/workflows/deploy.yml` (Pages source = GitHub Actions). Do not push to `origin`/13su remotes from here.

## Glass rim & readability (7 Dec 2026)
- The BOX shader's bending rim is the original (`fk` /62 .55–1.4, `Bg = min(24k, short side × .5)`); never thin it (owner). Content keeps off it with padding at the end of crystal.css ("NOTHING ON A GLASS RIM": panels 26×28, cards/rows 26, month grid 26): every button ≥ `need = max(min(24k, mh/2), 12.8·fk)` from its box edge.
- Text = `--ink` + 1px `--tsh` ring for both tones (`html, html.bg-dark` define `--tsh`; an older bg-dark soft shadow used to win). Inputs incl. `.qadd-in` and placeholders carry the ring.

## Clarity pass (7 Dec 2026, 15su, not committed)
- Text on clear glass = ink + ring; anything with its own solid face (chips, tags, buttons, today cell, pop-ups) = solid text, NO ring, no `-webkit-text-stroke` (purple stroke made titles blurry). Chips always have a light solid face.
- `Dialog` (src/components/ui.tsx) renders through a portal into `#root` (outside `.main`): centred over the whole notebook; its pill buttons are restyled under `.dialog .btn` at the end of crystal.css.
- Local dev for this folder: launch config `journal15-5198` (port 5198; 5194 is served from 14su).
- Folder `~/Desktop/Su17` = copy of 15su (7 Dec 2026) for a full chrome + glass, readable-everywhere redesign. Local dev: launch config `su17-5200` (port 5200). No repo of its own yet — do not push.

## Su17 chrome & clear glass look (7 Dec 2026, not committed)
- Last blocks of `crystal.css`: "CLARITY PASS 2" (copied from Su16) + "Su17 CHROME & CLEAR GLASS" (`html #root#root#root#root#root …`). Tokens `--chr-face/--chr-rim/--chr-pink/--chr-pink-rim`: every button/seg tab/top round button = pearl chrome (primary/active = pink chrome, solid text, no ring); check boxes chrome-rimmed; fields = clear glass with pearl rim (box-shadow, never a gradient behind a see-through face); chips pearl with thin edge.
- `--tsh` now = 1px ring + soft halo (4px/10px) so ink reads on any picture. Type scale: panel headings 21/650, row titles 15.5/600, meta 12.5/600.
- Calendar month cells = clear glass + pearl hairline, pills 3 lines with a coloured type edge, no icons. Empty project cover = clear band. Phone hero: quick buttons in rows. Su16's Home idea snippet + project "Show more" fold ported.
