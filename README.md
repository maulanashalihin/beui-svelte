<h1 align="center">beUI Svelte</h1>

<p align="center">
  The complete beUI motion component library, ported to Svelte 5. Copy the source, own the code.
</p>

<p align="center">
  <a href="https://github.com/maulanashalihin/beui-svelte/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/maulanashalihin/beui-svelte?color=000000&style=flat-square" /></a>
  <a href="https://beui-svelte.pages.dev"><img alt="Live site: beui-svelte.pages.dev" src="https://img.shields.io/badge/beui--svelte.pages.dev-Svelte%205%20live-000000?style=flat-square" /></a>
</p>

<p align="center">
  <a href="https://beui-svelte.pages.dev">Live site</a>
  ·
  <a href="https://beui.dev">beUI (React)</a>
  ·
  <a href="https://github.com/starc007/ui-components">React source</a>
  ·
  <a href="https://github.com/starc007/beui-native">React Native source</a>
</p>

Every component from [beUI](https://beui.dev) — 205 pages / 243 installable components across motion primitives, blocks, charts, casino games, micro-interactions, AI/agent interfaces, and synthesized interface sounds — reimplemented for **Svelte 5 (runes) + TypeScript + Tailwind CSS 4**, with the same springs, timings, keyboard models, and reduced-motion behavior as the React originals.

Components are **plain Svelte source, not a runtime dependency**: they import only `svelte` itself plus small leaf libraries where noted, use relative imports between shipped files (no SvelteKit `$app`/`$lib` assumptions), and run unchanged in SvelteKit apps, Vite + Svelte SPAs, and any other Svelte 5 setup. This repo's SvelteKit app is the docs and playground site, deployed at [beui-svelte.pages.dev](https://beui-svelte.pages.dev) (statically prerendered on Cloudflare Pages).

## Requirements

- **Svelte ≥ 5** (runes API; Svelte 4 is not supported)
- **TypeScript** enabled
- **Tailwind CSS v4** in your project

Optional, only for the components that use them: `lucide-svelte` (icons), `clsx` + `tailwind-merge` (the `cn` util), `@floating-ui/dom` (tooltip/popover positioning), `lenis` (smooth scroll), `uqr` (QR code), `@paper-design/shaders` (shader background).

## Install

Components ship as copy-paste source, not an npm runtime — but you don't copy anything by hand. Point your coding agent (Claude Code, Cursor, Copilot, …) at the skill and describe what you're building — it picks the components it needs:

> Set up beUI Svelte prerequisites/theme in this project, then build a pricing section with a monthly/yearly toggle. Read https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/skills/beui-svelte/SKILL.md and follow it — choose the beUI components you need yourself.

The agent fetches only the exact files of the components it selected (plus the shared dependencies they actually import — e.g. `ease.ts`, `utils.ts`, specific hooks or the sound engine) from GitHub raw URLs into your `src/lib/` layout — never the whole library — merges the theme tokens from [`src/lib/theme.css`](./src/lib/theme.css) into your globals CSS once, installs only the npm deps those components import, and typechecks the result. You just review the diff like a pull request. Every component page on the docs site also has a one-click **"Copy prompt for AI agent"** button with the same instructions pre-filled for that component.

### Examples

```svelte
<script lang="ts">
	import Button from './components/motion/button/button-base.svelte';
	import { ArrowRight } from 'lucide-svelte';
</script>

<Button variant="primary" size="md" ripple onclick={() => save()}>
	Continue
	<ArrowRight class="h-4 w-4" />
</Button>
```

```svelte
<script lang="ts">
	import Tooltip from './components/motion/tooltip/tooltip.svelte';
</script>

<Tooltip content="More context" side="top" arrow>
	<button type="button">Hover me</button>
</Tooltip>
```

```svelte
<script lang="ts">
	import SoundProvider from './sound-provider.svelte';
	import Switch from './components/motion/switch.svelte';

	let notifications = $state(true);
</script>

<SoundProvider>
	<Switch bind:checked={notifications} label="Enable notifications" sound />
</SoundProvider>
```

## Develop here

```bash
bun install
bun run dev        # playground at http://localhost:5173
bun run check      # svelte-check (typecheck)
bun run check:portable  # gate: shipped files must not import SvelteKit-only modules and must compile standalone
```

The playground (`src/routes/playground/`) has a live demo per component group. Only `src/lib/components/**` plus the shared files in `src/lib/` (ease tokens, hooks, sounds, theme) are shipped to user projects — routes and playground code never are.

## Motion & a11y conventions

- All animation physics live in `src/lib/ease.ts`, byte-identical to the React tokens (Svelte `Spring` has no `mass`, so components fold it in: `stiffness / mass`, `damping / mass`). Only `transform`/`opacity` animate; blur stays ≤ 10px.
- Movement is gated behind reduced-motion (`useReducedMotion`) and decorative hover effects behind hover capability — matching the React library.
- Keyboard models, roving tabindex, focus traps, layer stack (only the innermost overlay answers Escape), and live-region announcements are ported from the React originals.
- User-facing strings go through `labels` props with English defaults exported per component (`<name>Messages`), or a `LocaleProvider` for app-wide translations.

## Repository layout

```
src/lib/
  components/motion/    primitives, blocks, casino, micro-interactions
  components/charts/    xy/ foundation + 17 charts
  components/agents/    AI/agent interface components
  sounds/               48 synthesized interface sounds + engine
  hooks/                rune hooks (dismiss, focus trap, slider, …)
  ease.ts · theme.css · utils.ts · i18n.ts …
src/routes/playground/  per-group demos (dev only)
skills/beui-svelte/     agent skill for installing/using components
docs/PLAN.md            original porting plan & decisions
```

## License

MIT — see [LICENSE](./LICENSE). beUI is by [Saurabh Chauhan](https://github.com/starc007); this Svelte port lives at [github.com/maulanashalihin/beui-svelte](https://github.com/maulanashalihin/beui-svelte). Docs site and registry integration: [beui.dev](https://beui.dev).
