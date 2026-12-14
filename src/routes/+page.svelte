<script lang="ts">
	import { ArrowRight, Bot, Check, Copy, Search } from 'lucide-svelte';
	import AnimatedBadge from '$lib/components/motion/animated-badge.svelte';
	import BeforeAfterSlider from '$lib/components/motion/before-after-slider.svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import ButtonLink from '$lib/components/motion/button/button-link.svelte';
	import ColorSelector from '$lib/components/motion/color-selector.svelte';
	import ColorSelectorItem from '$lib/components/motion/color-selector-item.svelte';
	import ColorSelectorList from '$lib/components/motion/color-selector-list.svelte';
	import LikeButton from '$lib/components/motion/like-button.svelte';
	import Loader from '$lib/components/motion/loader.svelte';
	import OTPInput from '$lib/components/motion/otp-input.svelte';
	import RangeSliderWave from '$lib/components/motion/range-slider-wave.svelte';
	import Sparkline from '$lib/components/charts/sparkline.svelte';
	import StarRating from '$lib/components/motion/star-rating.svelte';
	import Switch from '$lib/components/motion/switch.svelte';
	import Tabs from '$lib/components/motion/tabs.svelte';
	import TabsList from '$lib/components/motion/tabs-list.svelte';
	import TabsTrigger from '$lib/components/motion/tabs-trigger.svelte';
	import WheelPicker from '$lib/components/motion/wheel-picker.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';
	import directory from '$lib/component-directory.json';
	import { cn } from '$lib/utils';

	type Tag = 'all' | 'hover' | 'press' | 'drag' | 'type' | 'loading' | 'sound';
	const FILTERS: Array<{ id: Tag; label: string }> = [
		{ id: 'all', label: 'All' },
		{ id: 'hover', label: 'Hover' },
		{ id: 'press', label: 'Press' },
		{ id: 'drag', label: 'Drag' },
		{ id: 'type', label: 'Type' },
		{ id: 'loading', label: 'Loading' },
		{ id: 'sound', label: 'Sound' }
	];
	let filter = $state<Tag>('all');

	type Tile = { id: string; title: string; href: string; tags: Tag[] };
	const TILES: Tile[] = [
		{ id: 'button', title: 'Button', href: '/components/button-base', tags: ['press'] },
		{ id: 'tabs', title: 'Tabs', href: '/components/tabs', tags: ['press', 'hover'] },
		{ id: 'sparkline', title: 'Sparkline', href: '/components/sparkline', tags: ['hover'] },
		{ id: 'wave', title: 'Wave slider', href: '/components/range-slider-wave', tags: ['drag', 'sound'] },
		{ id: 'wheel', title: 'Wheel picker', href: '/components/wheel-picker', tags: ['drag'] },
		{ id: 'otp', title: 'OTP input', href: '/components/otp-input', tags: ['type'] },
		{ id: 'like', title: 'Like button', href: '/components/like-button', tags: ['press', 'sound'] },
		{ id: 'stars', title: 'Star rating', href: '/components/star-rating', tags: ['hover', 'press'] },
		{ id: 'colors', title: 'Color selector', href: '/components/color-selector', tags: ['press'] },
		{ id: 'loader', title: 'Loader', href: '/components/loader', tags: ['loading'] },
		{ id: 'switch', title: 'Switch', href: '/components/switch', tags: ['press', 'sound'] },
		{ id: 'beforeafter', title: 'Before / after', href: '/components/before-after-slider', tags: ['drag'] }
	];
	const visibleTiles = $derived(
		filter === 'all' ? TILES : TILES.filter((tile) => tile.tags.includes(filter))
	);

	const collectionCount = (id: string) =>
		directory.filter((e) => (e as { collection?: string }).collection === id).length;
	const CATEGORIES = [
		{ name: 'Components', id: 'components', text: 'Buttons, tabs, overlays, pickers, sidebars and everyday primitives.', href: '/directory?col=components' },
		{ name: 'Blocks', id: 'blocks', text: 'Command palette, swap, wallet, dynamic island, swipe decks and composed widgets.', href: '/directory?col=blocks' },
		{ name: 'Charts', id: 'charts', text: 'Line, bar, sankey, treemap, calendars and financial visualizations on a shared xy foundation.', href: '/directory?col=charts' },
		{ name: 'Casino', id: 'casino', text: 'Crash (plane, balloon, tower), Mines, Plinko and Slide — with synthesized sound.', href: '/directory?col=casino' },
		{ name: 'Micro-interactions', id: 'micro', text: 'Like, clap, send, share, reactions and other small animated controls.', href: '/directory?col=micro' },
		{ name: 'AI agents', id: 'agents', text: 'Chat shells, prompt inputs, approvals, streaming activity and voice.', href: '/directory?col=agents' },
		{ name: 'Sounds', id: 'sounds', text: 'Interface sounds synthesized live with Web Audio — one file each, or the full kit.', href: '/directory?col=sounds' }
	];

	const INSTALL_SNIPPET = `# 1. Theme tokens, once (after @import "tailwindcss")
cp src/lib/theme.css src/styles/

# 2. Copy a component with the shared files it imports
cp -R src/lib/components/motion/button src/lib/
cp src/lib/ease.ts src/lib/utils.ts src/lib/hooks/use-reduced-motion.svelte.ts src/lib/

# 3. Leaf deps it imports
bun add lucide-svelte clsx tailwind-merge`;
	const AGENT_SETUP_PROMPT = `Set up beUI Svelte in this project, then install components on request.

Read the agent skill first and follow it:
https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/skills/beui-svelte/SKILL.md

In short: Svelte 5 + TypeScript + Tailwind CSS v4. Merge the theme tokens from src/lib/theme.css into my global CSS once. Components are copy-paste source fetched from https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/src/<path> — keep the relative folder layout, copy each component's shared files, and install its npm libraries. Each component page also has a ready-made install prompt and an install.json manifest.`;

	let copied = $state(false);
	async function copyInstall() {
		try {
			await navigator.clipboard.writeText(INSTALL_SNIPPET);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			copied = false;
		}
	}

	let agentCopied = $state(false);
	async function copyAgentPrompt() {
		try {
			await navigator.clipboard.writeText(AGENT_SETUP_PROMPT);
			agentCopied = true;
			setTimeout(() => (agentCopied = false), 2000);
		} catch {
			agentCopied = false;
		}
	}

	// Tile demo state
	let liked = $state(false);
	let stars = $state(3);
	let switched = $state(true);
	let wave = $state(55);
	let month = $state('June');
	let otp = $state('');
	let color = $state('#6e56cf');
	const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
	const SPARK = [3, 5, 4, 6, 5, 8, 7, 9, 8, 10, 9, 12, 11, 13, 12, 14];
	const SWATCHES = [
		{ value: '#e5484d', label: 'Red' },
		{ value: '#30a46c', label: 'Green' },
		{ value: '#0090ff', label: 'Blue' },
		{ value: '#6e56cf', label: 'Violet' },
		{ value: '#d6409f', label: 'Pink' }
	];
</script>

{#snippet beforePanel()}
	<div class="h-full w-full bg-[repeating-linear-gradient(45deg,#d4d4d8_0_14px,#e4e4e7_14px_28px)]"></div>
{/snippet}
{#snippet afterPanel()}
	<div class="h-full w-full bg-[repeating-linear-gradient(45deg,#6366f1_0_14px,#a5b4fc_14px_28px)]"></div>
{/snippet}

<SoundProvider>
	<!-- Hero -->
	<section class="flex flex-col items-center pt-6 pb-10 text-center sm:pt-10">
		<AnimatedBadge status="success" size="sm">369 components · Svelte 5</AnimatedBadge>
		<h1 class="mt-6 max-w-2xl text-5xl leading-[1.05] font-semibold tracking-[-0.03em] text-foreground sm:text-6xl">
			Animated components for Svelte
		</h1>
		<p class="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
			Animated components your AI agent installs for you — or copy the source yourself. Built with
			springs and Tailwind CSS; the code is yours either way.
		</p>
		<div class="mt-8 flex flex-wrap items-center justify-center gap-3">
			<Button variant="primary" size="lg" onclick={copyAgentPrompt}>
				{#if agentCopied}<Check class="size-4" /> Prompt copied — paste it to your agent{:else}<Bot class="size-4" /> Copy setup prompt for your agent{/if}
			</Button>
			<ButtonLink href="/directory" variant="outline" size="lg">
				Browse components
				<ArrowRight class="size-4" />
			</ButtonLink>
		</div>
		<p class="mt-3 text-sm text-muted-foreground">
			One-time setup for Claude Code, Cursor, Copilot, or any agent that can fetch a URL.
		</p>
		<form
			action="/directory"
			method="get"
			class="relative mt-8 w-full max-w-md"
			role="search"
		>
			<Search
				class="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<input
				type="search"
				name="q"
				placeholder="Search components — try “input” or “dropdown”…"
				aria-label="Search components"
				class="h-12 w-full rounded-full border border-border bg-card pr-24 pl-11 text-base text-foreground shadow-sm outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
			/>
			<button
				type="submit"
				class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				Search
			</button>
		</form>
		<p class="mt-6 text-sm text-muted-foreground">
			Works in SvelteKit, Vite + Svelte, and any Svelte 5 project
		</p>
	</section>

	<!-- How it works -->
	<section aria-label="How it works" class="mt-4">
		<h2 class="text-lg font-semibold tracking-tight text-foreground">How it works — vibecoder edition</h2>
		<div class="mt-4 grid gap-4 md:grid-cols-3">
			<article class="rounded-3xl border border-border bg-card p-5">
				<p class="font-mono text-xs text-muted-foreground">STEP 1 · ONCE</p>
				<h3 class="mt-2 font-medium text-foreground">Copy the setup prompt</h3>
				<p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
					Paste it into your coding agent inside your project. The agent reads the skill, checks
					Svelte 5 + TypeScript + Tailwind v4, and sets up the theme tokens.
				</p>
			</article>
			<article class="rounded-3xl border border-border bg-card p-5">
				<p class="font-mono text-xs text-muted-foreground">STEP 2 · PER COMPONENT</p>
				<h3 class="mt-2 font-medium text-foreground">Pick a component here</h3>
				<p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
					Search or play with the live previews below. On a component page, copy its install
					prompt — or just tell your agent the component's name.
				</p>
			</article>
			<article class="rounded-3xl border border-border bg-card p-5">
				<p class="font-mono text-xs text-muted-foreground">STEP 3 · REVIEW</p>
				<h3 class="mt-2 font-medium text-foreground">Review the diff</h3>
				<p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
					Your agent fetches the exact files, shared deps, and npm packages, wires it up, and
					runs check/build. You approve the changes like any pull request.
				</p>
			</article>
		</div>
	</section>

	<!-- Live wall -->
	<section id="wall" class="mt-14 scroll-mt-10">
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h2 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
					Play with it. Every tile is the real component, running live.
				</h2>
			</div>
			<a href="/directory" class="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:underline">
				Open the directory
				<ArrowRight class="size-3.5" />
			</a>
		</div>

		<div class="mt-6 flex flex-wrap gap-1.5" role="group" aria-label="Filter tiles by interaction">
			{#each FILTERS as f (f.id)}
				<button
					type="button"
					aria-pressed={filter === f.id}
					onclick={() => (filter = f.id)}
					class={cn(
						'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
						filter === f.id
							? 'bg-primary text-primary-foreground'
							: 'bg-muted text-muted-foreground hover:text-foreground'
					)}
				>
					{f.label}
				</button>
			{/each}
		</div>

		<div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each visibleTiles as tile (tile.id)}
				<article
					class="group flex min-h-44 flex-col overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-border-strong"
				>
					<div class="flex items-center justify-between px-5 pt-4">
						<a href={tile.href} class="text-sm font-medium text-foreground outline-none focus-visible:underline">
							{tile.title}
						</a>
						<ArrowRight class="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
					</div>
					<div class="grid flex-1 place-items-center px-5 py-5">
						{#if tile.id === 'button'}
							<div class="flex gap-2">
								<Button variant="primary" size="sm">Continue <ArrowRight class="size-3.5" /></Button>
								<Button variant="secondary" size="sm">Cancel</Button>
							</div>
						{:else if tile.id === 'tabs'}
							<Tabs defaultValue="overview" variant="pill">
								<TabsList>
									<TabsTrigger value="overview">Overview</TabsTrigger>
									<TabsTrigger value="activity">Activity</TabsTrigger>
									<TabsTrigger value="settings">Settings</TabsTrigger>
								</TabsList>
							</Tabs>
						{:else if tile.id === 'sparkline'}
							<div class="w-full max-w-56">
								<Sparkline data={SPARK} label="Revenue, last 16 days" variant="area" interactive height={56} />
							</div>
						{:else if tile.id === 'wave'}
							<div class="w-full max-w-56">
								<RangeSliderWave bind:value={wave} sound aria-label="Wave volume" bars={24} />
							</div>
						{:else if tile.id === 'wheel'}
							<WheelPicker options={MONTHS} bind:value={month} aria-label="Month" class="w-36" />
						{:else if tile.id === 'otp'}
							<OTPInput length={4} bind:value={otp} aria-label="Demo passcode" />
						{:else if tile.id === 'like'}
							<LikeButton bind:liked count={128} sound />
						{:else if tile.id === 'stars'}
							<StarRating bind:value={stars} size={28} />
						{:else if tile.id === 'colors'}
							<ColorSelector bind:value={color} name="wall-color">
								<ColorSelectorList>
									{#each SWATCHES as s (s.value)}
										<ColorSelectorItem value={s.value} color={s.value} label={s.label} />
									{/each}
								</ColorSelectorList>
							</ColorSelector>
						{:else if tile.id === 'loader'}
							<Loader variant="morph" size={44} />
						{:else if tile.id === 'switch'}
							<Switch bind:checked={switched} label="Notifications" sound />
						{:else if tile.id === 'beforeafter'}
							<div class="w-full max-w-64">
								<BeforeAfterSlider before={beforePanel} after={afterPanel} showLabels={false} hint={false} />
							</div>
						{/if}
					</div>
				</article>
			{/each}
		</div>
	</section>

	<!-- Categories -->
	<section class="mt-20">
		<h2 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">The whole library</h2>
		<p class="mt-3 max-w-xl text-muted-foreground">
			Seven collections, one motion language. Every page on beui.dev has a Svelte twin here.
			<a href="/directory" class="font-medium text-foreground hover:underline">Browse the full directory</a>.
		</p>
		<div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each CATEGORIES as cat (cat.name)}
				<a
					href={cat.href}
					class="group rounded-3xl border border-border bg-card p-6 transition-colors hover:border-border-strong outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<div class="flex items-center justify-between">
						<span class="font-medium text-foreground">{cat.name}</span>
						<span class="text-sm text-muted-foreground">{collectionCount(cat.id)} components</span>
					</div>
					<p class="mt-2 text-sm leading-relaxed text-muted-foreground">{cat.text}</p>
					<span class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-foreground">
						Browse components
						<ArrowRight class="size-3.5 transition-transform group-hover:translate-x-0.5" />
					</span>
				</a>
			{/each}
		</div>
	</section>

	<!-- Install -->
	<section id="install" class="mt-20 scroll-mt-10">
		<h2 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Copy the source. Own the code.</h2>
		<p class="mt-3 max-w-xl text-muted-foreground">
			No runtime package to learn or fight — the source is yours to change. In 2026 you don't copy
			it by hand: give your coding agent the setup prompt once, then ask for any component by name.
			Every component page also has its own one-click install prompt.
		</p>
		<button
			type="button"
			onclick={copyAgentPrompt}
			class="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring"
		>
			{#if agentCopied}<Check class="size-4" /> Prompt copied — paste it to your agent{:else}<Bot class="size-4" /> Copy setup prompt for your agent{/if}
		</button>
		<details class="mt-3 max-w-xl">
			<summary class="text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:underline">Preview the setup prompt (agents: read this verbatim)</summary>
			<pre class="mt-2 max-h-72 overflow-auto rounded-2xl border border-border bg-card p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-muted-foreground">{AGENT_SETUP_PROMPT}</pre>
		</details>
		<div class="mt-8 overflow-hidden rounded-3xl bg-neutral-950 text-neutral-100">
			<div class="flex items-center justify-between border-b border-white/10 px-5 py-3">
				<span class="font-mono text-xs text-neutral-400">Terminal — manual, inside a clone of this repo</span>
				<button
					type="button"
					onclick={copyInstall}
					class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors hover:bg-white/10 hover:text-white outline-none focus-visible:ring-2 focus-visible:ring-white/40"
				>
					{#if copied}<Check class="size-3.5" /> Copied{:else}<Copy class="size-3.5" /> Copy{/if}
				</button>
			</div>
			<pre class="overflow-x-auto px-5 py-5 font-mono text-[13px] leading-relaxed">{INSTALL_SNIPPET}</pre>
		</div>
		<p class="mt-4 text-sm text-muted-foreground">
			Requirements: Svelte 5 with TypeScript, and Tailwind CSS v4. Components import each other by
			relative path, so keep the copied folder layout intact.
		</p>
	</section>

	<!-- Agents -->
	<section id="agents" class="mt-20 scroll-mt-10">
		<h2 class="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Built for agents.</h2>
		<p class="mt-3 max-w-xl text-muted-foreground">
			Your coding agent can find, read and install any beUI Svelte component itself.
		</p>
		<div class="mt-8 grid gap-4 md:grid-cols-3">
			<article class="rounded-3xl border border-border bg-card p-6">
				<h3 class="font-medium text-foreground">Agent skill</h3>
				<p class="mt-2 text-sm leading-relaxed text-muted-foreground">
					Teach your agent the install steps, theme setup, and Svelte API patterns with one command:
				</p>
				<pre class="mt-4 overflow-x-auto rounded-2xl bg-neutral-950 px-4 py-3 font-mono text-xs whitespace-nowrap text-neutral-100">npx skills add maulanashalihin/beui-svelte --skill beui-svelte</pre>
				<p class="mt-3 text-sm leading-relaxed text-muted-foreground">
					No skills CLI? Point your agent at the raw skill file:
					<a href="https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/skills/beui-svelte/SKILL.md" target="_blank" rel="noreferrer" class="font-mono text-xs break-all underline underline-offset-2 outline-none hover:text-foreground focus-visible:text-foreground">raw.githubusercontent.com/…/SKILL.md</a>
				</p>
			</article>
			<article class="rounded-3xl border border-border bg-card p-6">
				<h3 class="font-medium text-foreground">One-fetch install manifest</h3>
				<p class="mt-2 text-sm leading-relaxed text-muted-foreground">
					Every component page serves its complete file list, shared dependencies, and npm
					packages as JSON — one fetch for your agent, no scraping:
				</p>
				<pre class="mt-4 overflow-x-auto rounded-2xl bg-neutral-950 px-4 py-3 font-mono text-xs whitespace-nowrap text-neutral-100"><a href="/components/crash/install.json" class="outline-none hover:underline focus-visible:underline">GET /components/crash/install.json</a></pre>
			</article>
			<article class="rounded-3xl border border-border bg-card p-6">
				<h3 class="font-medium text-foreground">llms.txt</h3>
				<p class="mt-2 text-sm leading-relaxed text-muted-foreground">
					This site ships an agent-readable index: the install workflow, key URLs, and every
					component slug grouped by collection. Point any agent at it:
				</p>
				<pre class="mt-4 overflow-x-auto rounded-2xl bg-neutral-950 px-4 py-3 font-mono text-xs whitespace-nowrap text-neutral-100"><a href="/llms.txt" class="outline-none hover:underline focus-visible:underline">/llms.txt</a></pre>
			</article>
		</div>
	</section>

	<!-- Footer -->
	<footer class="mt-24 border-t border-border pt-10 pb-4">
		<div class="flex flex-wrap items-start justify-between gap-8">
			<div class="max-w-xs">
				<p class="text-base font-semibold tracking-tight text-foreground">beUI Svelte</p>
				<p class="mt-2 text-sm leading-relaxed text-muted-foreground">
					Animated components for Svelte. Copy the source or install with the skill.
				</p>
			</div>
			<nav class="flex gap-12 text-sm">
				<div class="flex flex-col gap-2">
					<span class="font-medium text-foreground">Library</span>
					<a href="/directory" class="text-muted-foreground transition-colors hover:text-foreground">Components</a>
					<a href="/#install" class="text-muted-foreground transition-colors hover:text-foreground">Install</a>
					<a href="/#agents" class="text-muted-foreground transition-colors hover:text-foreground">For agents</a>
					<a href="/llms.txt" class="text-muted-foreground transition-colors hover:text-foreground">llms.txt</a>
				</div>
				<div class="flex flex-col gap-2">
					<span class="font-medium text-foreground">beUI elsewhere</span>
					<a href="https://beui.dev" target="_blank" rel="noreferrer" class="text-muted-foreground transition-colors hover:text-foreground">React library</a>
					<a href="https://github.com/starc007/beui-native" target="_blank" rel="noreferrer" class="text-muted-foreground transition-colors hover:text-foreground">React Native</a>
					<a href="https://github.com/maulanashalihin/beui-svelte" target="_blank" rel="noreferrer" class="text-muted-foreground transition-colors hover:text-foreground">GitHub</a>
				</div>
			</nav>
		</div>
		<p class="mt-10 text-xs text-muted-foreground">MIT · beUI Svelte contributors</p>
	</footer>
</SoundProvider>
