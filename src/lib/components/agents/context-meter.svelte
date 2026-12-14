<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const contextMeterMessages = {
		trigger: 'Context window: {percent}% used, {used} of {limit} tokens',
		collapse: 'Hide context breakdown',
		tokens: '/ {limit} tokens',
		free: 'Free',
		warning: 'Nearing the limit. Compact to free up space.',
		danger: 'Almost full. Older messages may be dropped.',
		compact: 'Compact',
		compacting: 'Compacting',
		warningReached: 'Context window {percent}% full'
	};

	export type ContextMeterMessages = typeof contextMeterMessages;

	export interface ContextSegment {
		/** Stable id for the segment, used as its key. */
		key: string;
		/** Name shown in the breakdown, e.g. "System prompt" or "Messages". */
		label: string;
		/** Tokens this segment takes up. */
		tokens: number;
	}

	export interface ContextMeterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** What fills the context window, in display order. The meter shows their sum. */
		segments: ContextSegment[];
		/** Size of the context window in tokens. */
		limit: number;
		/** Share of the window (0 to 1) where the meter turns to the warning color. Default: 0.8 */
		warnAt?: number;
		/** Share of the window (0 to 1) where the meter turns to the danger color. Default: 0.95 */
		dangerAt?: number;
		/** Shows a Compact button in the panel and calls this when it is pressed. Shrink the segments yourself. */
		onCompact?: () => void;
		/** Shows the Compact button as busy and disables it while your compaction runs. Default: false */
		compacting?: boolean;
		/** Formats a token count for display. Default: compact notation, e.g. 42.1k */
		formatTokens?: (tokens: number) => string;
		/** Which way the pill grows into the panel. Default: "top" */
		side?: 'top' | 'bottom';
		/** The pill's edge the panel stays lined up with as it grows. Default: "start" */
		align?: 'start' | 'end';
		/** Inline styles for the root element. */
		style?: string;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<ContextMeterMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	type Level = 'normal' | 'warning' | 'danger';

	// The pill is fully round (half its h-8); the panel is rounded-2xl. Both 16.
	const RADIUS = 16;
	// The pill and the panel's header share this row, so the morph is seamless.
	const ROW = 'flex h-8 items-center gap-1.5 pr-3 pl-2 text-xs font-medium';

	// Ring geometry, in px: a 16px icon with a 2px stroke.
	const RING = 16;
	const STROKE = 2;
	const R = (RING - STROKE) / 2;

	// Ring fill as a duration-based spring (0.55s, bounce 0.18) translated to
	// svelte/motion's per-frame model: k = (2π/(dur·60))², c = 2ζ·√k with the
	// damping ratio ζ from the overshoot (same conversion as popover-morph).
	const FILL_DURATION = 0.55;
	const FILL_BOUNCE = 0.18;
	const fillK = Math.pow((2 * Math.PI) / (FILL_DURATION * 60), 2);
	const fillLn = Math.log(FILL_BOUNCE);
	const fillZeta = -fillLn / Math.sqrt(Math.PI * Math.PI + fillLn * fillLn);
	const FILL = { stiffness: fillK, damping: 2 * fillZeta * Math.sqrt(fillK) };
	// On open the bar's segments spring out from zero one after another.
	const BAR_DELAY = 120;
	const BAR_STAGGER = 50;
	const BAR_MS = 550;

	// Segment shades, darkest first: one hue, so the meter matches any theme.
	const SHADES = ['bg-primary', 'bg-primary/65', 'bg-primary/40', 'bg-primary/25'];

	const LEVEL_TEXT: Record<Level, string> = {
		normal: 'text-primary',
		warning: 'text-warning',
		danger: 'text-destructive'
	};

	const compactFormat = new Intl.NumberFormat('en', {
		notation: 'compact',
		maximumFractionDigits: 1
	});

	function defaultFormat(tokens: number) {
		return compactFormat.format(tokens).toLowerCase();
	}

	function shade(index: number) {
		return SHADES[Math.min(index, SHADES.length - 1)];
	}
</script>

<script lang="ts">
	import { ChevronDown, LoaderCircle, Shrink, TriangleAlert } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { cubicBezier, easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import AnimatedNumber from '../motion/animated-number.svelte';
	import Tooltip from '../motion/tooltip/tooltip.svelte';

	let {
		segments,
		limit,
		warnAt = 0.8,
		dangerAt = 0.95,
		onCompact,
		compacting = false,
		formatTokens = defaultFormat,
		side = 'top',
		align = 'start',
		labels,
		class: className,
		style,
		...rest
	}: ContextMeterProps = $props();

	const t = useMessages('contextMeter', contextMeterMessages, () => labels);
	const reduce = useReducedMotion();

	const baseId = untrack(() => `beui-context-meter-${Math.random().toString(36).slice(2, 10)}`);
	const panelId = `${baseId}-panel`;

	let rootEl = $state<HTMLDivElement | null>(null);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let headerEl = $state<HTMLButtonElement | null>(null);
	let reserveEl = $state<HTMLDivElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);

	let openTarget = $state(false);
	let surfaceShown = $state(false);
	// Opened or closed from the keyboard: skip the morph and move focus.
	let openedInstant = $state(false);
	let announcement = $state('');
	let pillW = $state(0);
	let panelW = $state(0);
	let panelH = $state(0);
	let barEntered = $state(false);
	let barTweens = $state<Tween<number>[]>([]);
	let restoreFocus = false;
	let morphGen = 0;
	let lastLevel: Level | undefined;

	const used = $derived(segments.reduce((sum, segment) => sum + Math.max(0, segment.tokens), 0));
	const share = $derived(limit > 0 ? Math.min(1, used / limit) : 0);
	const percent = $derived(Math.round(share * 100));
	// From the rounded percent, so the color always agrees with the number shown.
	const level: Level = $derived(
		percent >= dangerAt * 100 ? 'danger' : percent >= warnAt * 100 ? 'warning' : 'normal'
	);
	const usedText = $derived(formatTokens(used));
	const limitText = $derived(formatTokens(limit));

	// Where each segment ends along the bar, 0 to 1.
	const ends = $derived.by(() => {
		let running = 0;
		return segments.map((segment) => {
			running += Math.max(0, segment.tokens);
			return limit > 0 ? Math.min(1, running / limit) : 0;
		});
	});
	const reversedSegs = $derived(
		segments.map((segment, index) => ({ segment, index })).reverse()
	);

	const anchor = $derived(
		cn(
			'absolute',
			side === 'top' ? 'bottom-0' : 'top-0',
			align === 'start' ? 'left-0' : 'right-0'
		)
	);

	// The ring's arc follows the share on one spring; reduced motion jumps.
	const progress = new Spring(
		untrack(() => {
			const initialUsed = segments.reduce(
				(sum, segment) => sum + Math.max(0, segment.tokens),
				0
			);
			return limit > 0 ? Math.min(1, initialUsed / limit) : 0;
		}),
		FILL
	);
	$effect(() => {
		const nextShare = share;
		if (reduce.current) void progress.set(nextShare, { instant: true });
		else progress.target = nextShare;
	});

	// Announce crossing into warning or danger, not every change in between.
	$effect(() => {
		const currentLevel = level;
		const currentPercent = percent;
		if (lastLevel === undefined) {
			lastLevel = currentLevel;
			return;
		}
		if (currentLevel === lastLevel) return;
		const rising =
			currentLevel !== 'normal' && (lastLevel === 'normal' || currentLevel === 'danger');
		lastLevel = currentLevel;
		announcement = rising ? t('warningReached', { percent: currentPercent }) : '';
	});

	// The pill's width, so the panel can clip back to exactly the pill's rect.
	$effect(() => {
		const el = reserveEl;
		if (!el) return;
		const measure = () => (pillW = el.offsetWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!surfaceShown) return;
		const el = panelEl;
		if (!el) return;
		const measure = () => {
			panelW = el.offsetWidth;
			panelH = el.offsetHeight;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});

	// One progress value drives the clip: 0 is the pill rect, 1 the full panel.
	// The panel keeps its final size throughout, so nothing squashes (React
	// holds content at its own size with layout="position" instead).
	const morphTween = new Tween(0);
	const contentFade = new Tween(0);
	const openEase = cubicBezier(0.34, 1.3, 0.64, 1);
	const closeEase = cubicBezier(0.34, 1.15, 0.64, 1);

	const clipStyle = $derived.by(() => {
		const p = morphTween.current;
		const pw = panelW || 288;
		const ph = panelH || 32;
		const pill = pillW || 120;
		const insetY = (1 - p) * Math.max(0, ph - 32);
		const insetX = (1 - p) * Math.max(0, pw - pill);
		const top = side === 'top' ? insetY : 0;
		const bottom = side === 'top' ? 0 : insetY;
		const left = align === 'start' ? 0 : insetX;
		const right = align === 'start' ? insetX : 0;
		return `clip-path: inset(${top}px ${right}px ${bottom}px ${left}px round ${RADIUS}px);`;
	});

	async function openSurface(now: boolean) {
		openedInstant = now;
		const gen = ++morphGen;
		barEntered = false;
		untrack(() => {
			for (const tween of barTweens) void tween.set(0, { duration: 0 });
		});
		surfaceShown = true;
		void contentFade.set(0, { duration: 0 });
		await tick();
		if (gen !== morphGen) return;
		if (panelEl) {
			panelW = panelEl.offsetWidth;
			panelH = panelEl.offsetHeight;
		}
		const instant = now || reduce.current;
		void morphTween.set(1, {
			duration: instant ? 0 : 500,
			easing: openEase
		});
		void contentFade.set(1, {
			duration: instant ? 0 : 200,
			delay: instant ? 0 : 60,
			easing: easeOut
		});
		if (now) headerEl?.focus({ preventScroll: true });
	}

	async function closeSurface(now: boolean) {
		const gen = ++morphGen;
		const instant = now || reduce.current;
		void contentFade.set(0, { duration: instant ? 0 : 120, easing: easeOut });
		await morphTween.set(0, {
			duration: instant ? 0 : 400,
			easing: closeEase
		});
		if (gen !== morphGen) return;
		surfaceShown = false;
		if (restoreFocus) {
			restoreFocus = false;
			triggerEl?.focus({ preventScroll: true });
		}
	}

	function setOpen(next: boolean, now: boolean) {
		if (!next && rootEl?.contains(document.activeElement)) restoreFocus = true;
		openTarget = next;
		if (next) void openSurface(now);
		else void closeSurface(now);
	}

	useDismiss({
		open: () => openTarget,
		onDismiss: (reason) => setOpen(false, reason === 'escape'),
		isInside: (target) => Boolean(rootEl?.contains(target)),
		layerEl: () => rootEl
	});

	// Bar segments: spring out from zero one after another on mount, then plain
	// follow. Each segment gets its own tween (scaleX layer + divider share it).
	$effect(() => {
		if (!surfaceShown) return;
		const endsNow = ends;
		const springInNow = !openedInstant && !reduce.current && !barEntered;
		let timer: ReturnType<typeof setTimeout> | undefined;
		untrack(() => {
			if (barTweens.length !== endsNow.length) {
				const next: Tween<number>[] = [];
				for (let i = 0; i < endsNow.length; i++)
					next.push(barTweens[i] ?? new Tween(0));
				barTweens = next;
			}
			const instantBar = reduce.current || openedInstant;
			endsNow.forEach((end, index) => {
				const tween = barTweens[index];
				if (!tween) return;
				void tween.set(end, {
					duration: instantBar ? 0 : BAR_MS,
					easing: easeOut,
					delay: springInNow ? BAR_DELAY + index * BAR_STAGGER : 0
				});
			});
			if (!springInNow) barEntered = true;
			else {
				const done =
					BAR_DELAY + Math.max(0, endsNow.length - 1) * BAR_STAGGER + BAR_MS + 50;
				timer = setTimeout(() => (barEntered = true), done);
			}
		});
		return () => {
			if (timer) clearTimeout(timer);
		};
	});

	const itemAnim = (delayMs: number) =>
		!openedInstant && !reduce.current
			? `animation-delay: ${delayMs}ms;`
			: 'animation: none;';
</script>

{#snippet pillContent()}
	<svg
		width={RING}
		height={RING}
		viewBox={`0 0 ${RING} ${RING}`}
		aria-hidden="true"
		class={cn('shrink-0 -rotate-90 transition-colors duration-200', LEVEL_TEXT[level])}
	>
		<circle
			cx={RING / 2}
			cy={RING / 2}
			r={R}
			fill="none"
			stroke="currentColor"
			stroke-width={STROKE}
			class="opacity-20"
		></circle>
		<circle
			cx={RING / 2}
			cy={RING / 2}
			r={R}
			fill="none"
			stroke="currentColor"
			stroke-width={STROKE}
			stroke-linecap="round"
			pathLength={1}
			stroke-dasharray="1"
			stroke-dashoffset={1 - progress.current}
			opacity={progress.current > 0.001 ? 1 : 0}
		></circle>
	</svg>
	<!-- Fixed width so 9% and 100% take the same room and nothing shifts. -->
	<span class="w-[4ch] text-right tabular-nums">{percent}%</span>
{/snippet}

{#snippet chevron()}
	<ChevronDown
		aria-hidden="true"
		class={cn('size-4 text-muted-foreground', side === 'bottom' && 'rotate-180')}
	/>
{/snippet}

{#snippet compactTip()}
	{compacting ? t('compacting') : t('compact')}
{/snippet}

<div bind:this={rootEl} class={cn('relative inline-flex', className)} {style} {...rest}>
	<!-- Reserves the pill's room: both surfaces are absolute, so the page
	     around the meter never moves while it opens. -->
	<div aria-hidden={true} inert class={cn(ROW, 'invisible rounded-full border border-transparent')}>
		{@render pillContent()}
	</div>

	{#if !surfaceShown}
		<button
			bind:this={triggerEl}
			type="button"
			aria-expanded={false}
			aria-controls={panelId}
			aria-label={t('trigger', { percent, used: usedText, limit: limitText })}
			onclick={(event) => setOpen(true, event.detail === 0)}
			style="border-radius: {RADIUS}px;"
			class={cn(
				ROW,
				anchor,
				'z-10 border border-border bg-background text-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring'
			)}
		>
			<span class="flex items-center gap-1.5">
				{@render pillContent()}
			</span>
		</button>
	{:else}
		<div
			bind:this={panelEl}
			style="{clipStyle} pointer-events: {openTarget ? 'auto' : 'none'};"
			class={cn(
				anchor,
				'z-30 w-72 max-w-[calc(100vw-2rem)] overflow-hidden border border-border bg-background text-foreground'
			)}
		>
			<!-- The panel covers the returning pill for the whole fold, so its
			     contents stop taking clicks and focus as soon as it leaves. -->
			<div
				id={panelId}
				inert={!openTarget}
				class={cn('flex', side === 'top' ? 'flex-col-reverse' : 'flex-col')}
			>
				<!-- Mirrors the pill on the edge it grew from, so the morph
				     reads as one surface; pressing it folds the panel back. -->
				<button
					bind:this={headerEl}
					type="button"
					aria-expanded={true}
					aria-controls={panelId}
					aria-label={t('collapse')}
					onclick={(event) => setOpen(false, event.detail === 0)}
					class={cn(ROW, 'w-full outline-none focus-visible:bg-muted/60')}
				>
					{#if align === 'end'}
						{@render chevron()}
						<span class="flex-1"></span>
					{/if}
					{@render pillContent()}
					{#if align === 'start'}
						<span class="flex-1"></span>
						{@render chevron()}
					{/if}
				</button>

				<div style="opacity: {contentFade.current};">
					<div class="px-3 pt-1 pb-3">
						<div class={cn('cm-item flex items-center gap-2')} style={itemAnim(60)}>
							<p class="flex min-w-0 flex-1 items-baseline gap-1.5 tabular-nums">
								<AnimatedNumber
									value={used}
									format={(tokens) => formatTokens(Math.round(tokens))}
									duration={openedInstant || reduce.current ? 0 : 0.6}
									startOnView={false}
									class="text-xl font-semibold tracking-tight"
								/>
								<span class="text-xs text-muted-foreground">
									{t('tokens', { limit: limitText })}
								</span>
							</p>
							{#if onCompact}
								<Tooltip content={compactTip} side="top">
									<button
										type="button"
										disabled={compacting}
										aria-busy={compacting}
										aria-label={compacting ? t('compacting') : t('compact')}
										onclick={onCompact}
										class={cn(
											'inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
											level !== 'normal' && LEVEL_TEXT[level]
										)}
									>
										{#if compacting}
											<LoaderCircle
												aria-hidden="true"
												class={cn('size-4', !reduce.current && 'animate-spin')}
											/>
										{:else}
											<Shrink aria-hidden="true" class="size-4" />
										{/if}
									</button>
								</Tooltip>
							{/if}
						</div>

						<div class={cn('cm-item mt-2')} style={itemAnim(90)}>
							<div aria-hidden="true" class="relative h-2 overflow-hidden rounded-full bg-muted">
								{#each reversedSegs as entry (entry.segment.key)}
									<div
										class={cn('absolute inset-0 origin-left', shade(entry.index))}
										style="transform: scaleX({barTweens[entry.index]?.current ?? 0});"
									></div>
								{/each}
								{#each segments as segment, index (segment.key)}
									<div
										class="absolute inset-0"
										style="transform: translateX({(barTweens[index]?.current ?? 0) * 100}%);"
									>
										<span class="absolute inset-y-0 -left-px w-0.5 bg-background"></span>
									</div>
								{/each}
							</div>
						</div>

						<ul class="mt-3 space-y-1.5 text-xs">
							{#each segments as segment, index (segment.key)}
								{@const tokens = Math.max(0, segment.tokens)}
								<li class={cn('cm-item flex items-center gap-2')} style={itemAnim(120 + index * 30)}>
									<span aria-hidden="true" class={cn('size-2 shrink-0 rounded-full', shade(index))}></span>
									<span class="min-w-0 flex-1 truncate">{segment.label}</span>
									<span class="text-muted-foreground tabular-nums">{formatTokens(tokens)}</span>
									<span class="w-[4ch] text-right text-muted-foreground tabular-nums">
										{limit > 0 ? Math.round((tokens / limit) * 100) : 0}%
									</span>
								</li>
							{/each}
							<li
								class={cn('cm-item flex items-center gap-2 text-muted-foreground')}
								style={itemAnim(120 + segments.length * 30)}
							>
								<span aria-hidden="true" class="size-2 shrink-0 rounded-full border border-border"></span>
								<span class="min-w-0 flex-1 truncate">{t('free')}</span>
								<span class="tabular-nums">{formatTokens(Math.max(0, limit - used))}</span>
								<span class="w-[4ch] text-right tabular-nums">{100 - percent}%</span>
							</li>
						</ul>

						{#if level !== 'normal'}
							<p
								class={cn('cm-item mt-3 flex items-start gap-1.5 text-xs', LEVEL_TEXT[level])}
								style={itemAnim(120 + (segments.length + 1) * 30)}
							>
								<TriangleAlert aria-hidden="true" class="mt-px size-3.5 shrink-0" />
								{level === 'danger' ? t('danger') : t('warning')}
							</p>
						{/if}
					</div>
				</div>
			</div>
		</div>
	{/if}

	<span class="sr-only" aria-live="polite">
		{announcement}
	</span>
</div>

<style>
	.cm-item {
		animation: beui-cm-item 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-cm-item {
		from {
			opacity: 0;
			transform: translateY(4px);
			filter: blur(2px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
			filter: blur(0px);
		}
	}
</style>
