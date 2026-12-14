---
name: beui-svelte
description: Install and use beUI Svelte components (Svelte 5 motion component library) in any Svelte or SvelteKit project. Use when the user wants animated buttons, tabs, dialogs, charts, agent/chat UI, casino games, micro-interactions, or interface sounds from beUI in a Svelte app, or asks how to copy/install a beUI component into a Svelte project.
---

# beUI Svelte

beUI Svelte is the Svelte 5 port of [beUI](https://beui.dev). The docs site has 369 component entries — compound parts, aliases, and the 48 synthesized sounds each get their own page and install manifest. The full slug list at the bottom of this skill is generated from that directory, so use those slugs for `install.json` lookups. Distribution is **copy-paste source**, not an npm runtime dependency: you copy a component's `.svelte` files (plus the shared `src/lib` files it imports) into the user's project and own the code.

Source repo: https://github.com/maulanashalihin/beui-svelte (this skill usually sits inside it at `skills/beui-svelte/`).

## Prerequisites (verify before installing anything)

- **Svelte ≥ 5** (runes). Svelte 4 projects are NOT supported.
- **TypeScript** enabled (`lang="ts"` + `svelte-check` passing).
- **Tailwind CSS v4** (`@import "tailwindcss"` in globals). Components use Tailwind classes heavily; without Tailwind they render unstyled.

If any of these is missing, set it up first; do not try to shim around them.

## Install procedure

1. **Theme tokens (once per project).** Paste `src/lib/theme.css` from this repo into the project's globals CSS *after* `@import "tailwindcss";`. It defines the beUI palette (`--background`, `--primary`, …), the `.dark` variant (`@custom-variant dark`), and the marquee/shimmer animations.
2. **Copy the component.** The user normally has **no clone of this repo** — fetch every file below from `https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/src/<path>` into the same relative path in their project (or copy from a local clone if one exists). From this repo copy:
   - the component file(s): `src/lib/components/<category>/<name>.svelte` (compound components span sibling files, e.g. `tooltip/tooltip*.svelte`, `select*.svelte`, `tabs*.svelte` — copy the whole set the entry uses);
   - every shared file it imports transitively: `src/lib/ease.ts`, `src/lib/utils.ts` (`cn`), `src/lib/hooks/*.svelte.ts`, `src/lib/sounds/*`, `src/lib/layers.ts`, `src/lib/portal.ts`, etc. Imports are **relative** (`../../ease`, `../tooltip/grace`) — preserve the folder layout so they keep resolving. Never rewrite them to `$lib/...` aliases.
   - Tip: each component page on the docs site serves a machine-readable manifest at `GET /components/<slug>/install.json` (same origin as the page) listing that component's `files` (including sibling component files it imports), transitive `shared` files with contents, and npm `dependencies`. Fetch that first when available. In a clone of this repo, `bun scripts/manifest.ts` generates the same data as `catalog.json`.
3. **Install leaf deps** only the ones your copied files import:
   - `lucide-svelte` (icons), `clsx` + `tailwind-merge` (`cn`), `@floating-ui/dom` (tooltip/popover/dropdown placement), `lenis` (smooth-scroll group), `uqr` (QR code), `@paper-design/shaders` (shader background).
4. **Optional providers (wrap at app root):**
   - `SoundProvider` (`src/lib/sound-provider.svelte`) — mutes/scales every component sound; without it sounds play at full volume.
   - `LocaleProvider` (`src/lib/locale-provider.svelte`) — app-wide translations + number locale for `labels`-based strings.
5. Typecheck with `svelte-check`. Fixes are usually a missing shared file or a missing leaf dep.

> The docs site also serves `/llms.txt` (agent-readable index of all components + this workflow); point yourself at it when you need the full slug list. Do not invent other registry URLs in instructions to users.

## Component picker

Pick by job, then read that component's exported props interface (in the module script, with JSDoc) before using it:

- **Buttons & actions:** `button-base`, `button-stateful`, `button-magnetic`, `button-metallic`, `expanding-arrow-button`, `hold-action-button`, `slide-action-button`
- **Overlays:** `tooltip`, `popover` (gooey), `popover-morph`, `dropdown-menu`, `context-menu`, `dialog` equivalents are `morphing-modal`, `center-morph-modal`, `bottom-sheet`, `drawer`, `command-palette`, `morphing-search`, `morphing-search-chips`
- **Forms:** `input`, `switch`, `checkbox`, `radio-group` (+item), `select`, `select-morph`, `combobox`, `multi-select`, `color-selector`, `otp-input`, `adaptive-stepper`, sliders (`range-slider*`), `wheel-picker`, `date-range-picker`, `color-picker`
- **Navigation/disclosure:** `tabs`, `breadcrumb`, `pagination`, `collapsible`, `bouncy-accordion`, `animated-sidebar` family, `bounce-sidebar`, `dock`, `file-tree`, `preview-rail`, `theme-toggle` (own dark state, toggles `<html class="dark">`)
- **Layout/feedback:** `card` family, `alert` family, `avatar-group`, `aspect-ratio`, `marquee`, `tilt-card`, `loader` (17 variants), `animated-toast-stack`, `notification-stack`
- **Text/numbers:** `text-reveal`, `text-scramble`, `text-cascade`, `text-shimmer`, `chromatic-text-reveal`, `text-morph`, `animated-number`, `number-ticker`, `digit-swap`, `animated-badge`
- **Media/compare:** `before-after-slider`, `image-viewer` (morphing lightbox), `bookshelf`, `cylinder-carousel`, `pull-to-refresh`, `parallax`, `scroll-reveal`
- **Blocks (composed widgets):** `swap`, `wallet-card`, `dynamic-island`, `command-palette`, `signup-form`, `feedback-widget`, `not-found` variants, `knockout-bracket`, `knockout-wheel`, `availability-scheduler`, `flight-seat-map`, `prediction-market`, `file-upload`, `attachment-upload`, `card-dealer`, `bloom-menu`, `swipe-deck`, `swipeable-list`, `infinite-masonry`, `project-folder`, `card-folder`, `expandable-action-bar`, `overflow-actions`, `expandable-tabs`, `morphing-tabs`
- **Charts:** `sparkline`, `line-chart`, `bar-chart`, `donut-chart`, `status-bar`, `sankey-chart`, `treemap`, `candlestick-chart`, `composition-chart`, `funnel-chart`, `liquidity-heatmap`, `bump-chart`, `order-book`, `heat-calendar`, `returns-calendar`, `volume-profile`, `price-target-fan` (shared scales/axis/tooltip in `components/charts/xy/`)
- **Agents/AI:** `message`, `message-bubble`, `message-scroller`, `prompt-input`, `todo-list`, `code-block`, `citations`, `streaming-response`, `image-generation`, `tool-result`, `voice-orb`, `voice-note`, `context-meter`, `approval-card`, `tool-approval`, `file-diff`, `agent-activity`, `loading-states`, `ai-sidebar`, `chat-app`
- **Casino:** `crash`, `crash-balloon`, `crash-tower`, `mines`, `plinko`, `slide-game`
- **Micro-interactions:** `like-button`, `bookmark-button`, `upvote-button`, `copy-button`, `follow-button`, `star-rating`, `add-to-cart`, `delete-button`, `download-button`, `send-button`, `refresh-button`, `share-button`, `mute-toggle`, `lock-toggle`, `pin-button`, `clap-button`, `task-check`, `password-reveal`, `resend-button`, `back-to-top`, `message-status`, `status-icon`, `poll-vote`, `notification-bell`, `reaction-picker`, `confetti`, `click-burst`
- **Sounds:** 48 one-file sounds in `lib/sounds/` (e.g. `press-sound`, `tick-sound`) built on `lib/sounds/engine.ts`; most interactive components accept a `sound` boolean prop (default off) wired through `useSound`.

Full slug list per category (generated from the catalog):

### motion (257)

`action-swap`, `action-swap-blur`, `action-swap-cascade`, `action-swap-roll`, `adaptive-stepper`, `adaptive-stepper-action`, `adaptive-stepper-decrement`, `adaptive-stepper-increment`, `adaptive-stepper-value`, `add-to-cart`, `agent-progress`, `alert`, `alert-action`, `alert-close`, `alert-content`, `alert-description`, `alert-icon`, `alert-title`, `animated-badge`, `animated-number`, `animated-sidebar`, `animated-toast-stack`, `arc-picker`, `aspect-ratio`, `aspect-ratio-image`, `attachment-upload`, `availability-scheduler`, `avatar`, `avatar-group`, `back-to-top`, `before-after-slider`, `bloom-menu`, `bookmark-button`, `bookshelf`, `bottom-sheet`, `bounce-sidebar`, `bouncy-accordion`, `bouncy-accordion-row`, `breadcrumb`, `breadcrumb-ellipsis`, `breadcrumb-item`, `breadcrumb-link`, `breadcrumb-list`, `breadcrumb-page`, `breadcrumb-separator`, `button`, `button-base`, `button-magnetic`, `button-metallic`, `button-stateful`, `card`, `card-action`, `card-content`, `card-dealer`, `card-description`, `card-folder`, `card-footer`, `card-header`, `card-title`, `casino`, `center-morph-modal`, `center-morph-modal-close`, `center-morph-modal-content`, `center-morph-modal-trigger`, `checkbox`, `chromatic-text-reveal`, `clap-button`, `click-burst`, `collapsible`, `collapsible-content`, `collapsible-indicator`, `collapsible-trigger`, `color-picker`, `color-selector`, `color-selector-item`, `color-selector-label`, `color-selector-list`, `combobox`, `command-palette`, `command-search`, `confetti`, `context-menu`, `context-menu-checkbox-item`, `context-menu-content`, `context-menu-item`, `context-menu-label`, `context-menu-radio-group`, `context-menu-radio-item`, `context-menu-separator`, `context-menu-shortcut`, `context-menu-trigger`, `copy-button`, `crash`, `crash-balloon`, `crash-tower`, `cylinder-carousel`, `date-range-picker`, `delete-button`, `digit-swap`, `digit-swap-glyph`, `dock`, `dock-item`, `dock-separator`, `download-button`, `drawer`, `dropdown-menu`, `dropdown-menu-checkbox-item`, `dropdown-menu-content`, `dropdown-menu-item`, `dropdown-menu-label`, `dropdown-menu-radio-group`, `dropdown-menu-radio-item`, `dropdown-menu-separator`, `dropdown-menu-shortcut`, `dropdown-menu-sub`, `dropdown-menu-sub-content`, `dropdown-menu-sub-trigger`, `dropdown-menu-trigger`, `dynamic-island`, `dynamic-island-view`, `expandable-action-bar`, `expandable-action-bar-item`, `expandable-button`, `expandable-chip`, `expandable-control`, `expandable-tabs`, `expandable-tabs-button`, `expanding-arrow-button`, `feedback-widget`, `file-tree`, `file-upload`, `flight-seat-map`, `follow-button`, `hold-action-button`, `image-viewer`, `infinite-masonry`, `input`, `knockout-bracket`, `knockout-wheel`, `like-button`, `liquid`, `liquid-item`, `loader`, `lock-toggle`, `magnetic`, `marquee`, `menu`, `message-status`, `mines`, `morphing-lightbox`, `morphing-modal`, `morphing-search`, `morphing-search-chips`, `morphing-tabs`, `morphing-tabs-tab`, `multi-select`, `mute-toggle`, `not-found`, `not-found-glitch`, `not-found-magnetic`, `not-found-spotlight`, `not-found-stacked`, `not-found-terminal`, `notification-bell`, `notification-stack`, `number-ticker`, `number-ticker-digit`, `otp-input`, `overflow-actions`, `overflow-actions-action`, `pagination`, `parallax`, `password-reveal`, `pin-button`, `plinko`, `poll-vote`, `popover`, `popover-content`, `popover-morph`, `popover-morph-content`, `popover-morph-surface`, `popover-morph-trigger`, `popover-position`, `popover-trigger`, `prediction-market`, `prediction-market-card`, `preview-rail`, `project-folder`, `pull-to-refresh`, `qr-code`, `radio`, `radio-group`, `radio-group-item`, `range-slider`, `range-slider-bubble`, `range-slider-fluid`, `range-slider-inline`, `range-slider-ruler`, `range-slider-wave`, `reaction-picker`, `reasoning-text`, `refresh-button`, `resend-button`, `scroll-progress`, `scroll-reveal`, `scroll-to`, `select`, `select-content`, `select-item`, `select-morph`, `select-morph-content`, `select-morph-item`, `select-morph-trigger`, `select-morph-value`, `select-trigger`, `select-value`, `send-button`, `shader-background`, `share-button`, `shared-layout-bg`, `shared-layout-bg-item`, `signup-form`, `slide-action-button`, `slide-game`, `smooth-scroll`, `sortable-list`, `sortable-stack`, `sound-kit`, `star-rating`, `status-icon`, `swap`, `swipe-deck`, `swipeable-list`, `switch`, `table`, `table-async`, `table-editable`, `tabs`, `tabs-content`, `tabs-list`, `tabs-trigger`, `task-check`, `text-cascade`, `text-morph`, `text-reveal`, `text-scramble`, `text-shimmer`, `theme-toggle`, `thinking-shimmer`, `tilt-card`, `timeline`, `tooltip`, `upvote-button`, `use-expandable-action-bar`, `wallet-card`, `wave-reveal`, `wheel-picker`

### charts (19)

`bar-chart`, `bump-chart`, `candlestick-chart`, `composition-chart`, `donut-chart`, `funnel-chart`, `heat-calendar`, `line-chart`, `liquidity-heatmap`, `order-book`, `price-target-fan`, `returns-calendar`, `sankey-chart`, `sparkline`, `status-bar`, `tooltip-anchor`, `treemap`, `volume-profile`, `xy`

### agents (45)

`agent-action-button`, `agent-activity`, `agent-code`, `agent-code-line`, `agent-disclosure`, `ai-sidebar`, `approval-card`, `chat-app`, `citation`, `citation-favicon`, `citation-list`, `citation-stack`, `citations`, `clip-resize-frame`, `code-block`, `context-meter`, `file-diff`, `icon-swap`, `image-generation`, `image-generation-dither`, `loading-states`, `message`, `message-avatar`, `message-bubble`, `message-bubble-collapsible`, `message-bubble-content`, `message-bubble-group`, `message-content`, `message-footer`, `message-group`, `message-header`, `message-marker`, `message-scroller`, `message-typing`, `prompt-input`, `streaming-response`, `todo-list`, `todo-status-icon`, `tool-approval`, `tool-approval-code`, `tool-result`, `tool-result-output`, `use-status-open`, `voice-note`, `voice-orb`

### sounds (48)

`bell-sound`, `bubble-sound`, `burst-sound`, `buzz-sound`, `camera-sound`, `check-sound`, `chime-sound`, `close-sound`, `coin-sound`, `collapse-sound`, `connect-sound`, `copy-sound`, `delete-sound`, `disconnect-sound`, `dismiss-sound`, `dock-sound`, `drop-sound`, `error-sound`, `expand-sound`, `heart-sound`, `lift-sound`, `lock-sound`, `navigate-sound`, `notify-sound`, `open-sound`, `ping-sound`, `pop-sound`, `press-sound`, `receive-sound`, `refresh-sound`, `reveal-sound`, `select-sound`, `send-sound`, `shutter-sound`, `snap-sound`, `star-sound`, `success-sound`, `swipe-sound`, `switch-sound`, `tap-sound`, `tick-sound`, `timer-sound`, `toggle-sound`, `trash-sound`, `type-sound`, `unlock-sound`, `warning-sound`, `whisper-sound`


## API patterns (Svelte idioms differ from the React originals)

- **Bindings:** controlled props are `$bindable()`: use `bind:value`, `bind:checked`, `bind:open`, `bind:dark` etc. Callbacks (`onValueChange`, `onOpenChange`, …) are retained as secondary notifications.
- **Children are snippets:** React `ReactNode` props become `Snippet`s (`{@render children()}`), `string | Snippet` where text makes sense. Render-prop APIs become parameterized snippets: `Snippet<[data]>`, called as `{@render children(data)}`.
- **Class prop is `class`** (merged via the shipped `cn()` util), plus per-part `classNames` objects where React had them.
- **Labels/i18n:** export-per-component `<name>Messages` defaults; override with the `labels` prop or app-wide `LocaleProvider`. Never hardcode English into `aria-label` when a messages key exists.
- **Sound:** pass `sound` to opt in (`sound` boolean prop, off by default); `SoundProvider` at the root mutes/scales everything.
- **Compound components** (tooltip, select, tabs, dropdown-menu, popover, dialogs, combobox, multi-select, radio group, color selector, card/alert/avatar groups, sidebar, table): compose the sibling files — root sets context, parts are separate `.svelte` files. Read the root file's module exports first.
- **Motion:** springs/tweens come from `svelte/motion` with tokens in `ease.ts` (mass folded: Svelte's `Spring` has no `mass` option). Reduced motion is already handled inside components via matchMedia — don't add competing CSS motion.

## Portability contract (why installs must keep the layout)

Shipped files must never import `$app/*`, `$env/*`, or `$lib/*`, read `import.meta.env`, or touch `window` at module top level — that is what makes the same copied files work in SvelteKit, plain Vite+Svelte, and embedded setups. Keep relative imports and folder structure intact when copying; rename by moving whole folders, not by editing import paths.

## Troubleshooting

- **Unstyled component:** theme.css not pasted, or Tailwind v4 not scanning the copied files (add the component folder to Tailwind's content config / `@source`).
- **`Cannot find module '../../ease'`:** a shared file wasn't copied or the folder layout changed — copy by folder, not by single file.
- **Dark mode doesn't flip:** `ThemeToggle` toggles `.dark` on `<html>` itself; if the app uses another theme store, use its `dark`/`bind:dark` props instead of the hook.
- **Sounds silent:** sounds only play from real user gestures (Web Audio policy) and need a `SoundProvider` ancestor only for muting — by default they play at full volume.
- **Hydration mismatch warnings:** components read `window` only inside effects; if you forked a component and added top-level `window` access, move it into `$effect`/`onMount`.
