<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export const shareButtonMessages = {
		share: 'Share',
		close: 'Close',
		copy: 'Copy link',
		copied: 'Copied',
		email: 'Email',
		message: 'Message'
	};

	export type ShareButtonMessages = typeof shareButtonMessages;

	export type ShareAction = {
		/** Unique key, passed to `onAction` when the bubble is pressed. */
		id: string;
		/** Bubble name, shown beside it on hover or focus and read as its label. */
		label: string;
		/** Icon in the bubble, swapped for a check once the action is done. */
		icon: Snippet;
		/** Shown on the label once the action is done, e.g. "Copied". */
		doneLabel?: string;
	};

	export interface ShareButtonProps {
		/** Replace the default copy link, email and message actions. */
		actions?: ShareAction[];
		/**
		 * Called with the action's id. The button does no sharing of its own:
		 * copy the link, open a composer or call your API here. Return a promise
		 * to show the check once it settles; if it rejects, the fan stays open.
		 */
		onAction?: (id: string) => unknown;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<ShareButtonMessages>;
		/** Play open and close swishes for the fan and a success chime when an action is done. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The root element itself, for `bind:this` consumers. */
		element?: HTMLDivElement;
	}

	// The fan: actions sit on an arc above the button, from upper left to upper right.
	const RADIUS = 62;
	const ARC_FROM = 158;
	const ARC_TO = 22;
	// Each action leaves a beat after the one before; they come home faster.
	const STAGGER_OUT_MS = 40;
	const STAGGER_IN_MS = 25;
	const DONE_MS = 1000;

	/** Where action `index` of `count` sits on the arc, from the button's centre. */
	function spot(index: number, count: number) {
		const angle = count === 1 ? 90 : ARC_FROM - ((ARC_FROM - ARC_TO) * index) / (count - 1);
		const radians = (angle * Math.PI) / 180;
		return { x: Math.cos(radians) * RADIUS, y: -Math.sin(radians) * RADIUS };
	}

	type LabelSide = {
		className: string;
		translate: string;
		fromX: number;
		fromY: number;
	};

	// A name sits on the outer side of its bubble, away from the fan, so it
	// never lands on a neighbour: left of the left bubbles, right of the right
	// ones, above the one at the top.
	const LABEL_SIDE: Record<'left' | 'right' | 'top', LabelSide> = {
		left: { className: 'top-1/2 right-full mr-2', translate: '0 -50%', fromX: 4, fromY: 0 },
		right: { className: 'top-1/2 left-full ml-2', translate: '0 -50%', fromX: -4, fromY: 0 },
		top: { className: 'bottom-full left-1/2 mb-2', translate: '-50% 0', fromX: 0, fromY: 4 }
	};

	function sideOf(x: number): LabelSide {
		if (x < -RADIUS / 3) return LABEL_SIDE.left;
		if (x > RADIUS / 3) return LABEL_SIDE.right;
		return LABEL_SIDE.top;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { Check, Link, Mail, MessageCircle, Share2, X } from 'lucide-svelte';
	import { SPRING_PRESS } from '../../ease';
	import { easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { closeSound } from '../../sounds/close';
	import { openSound } from '../../sounds/open';
	import { successSound } from '../../sounds/success';
	import { cn } from '../../utils';

	type ResolvedAction = {
		id: string;
		label: string;
		doneLabel?: string;
		icon?: Snippet;
		fallback?: 'copy' | 'email' | 'message';
	};

	type Bubble = {
		id: string;
		action: ResolvedAction;
		index: number;
		spotX: number;
		spotY: number;
		side: LabelSide;
		x: Spring<number>;
		y: Spring<number>;
		scale: Spring<number>;
		opacity: Tween<number>;
		ex: Tween<number> | null;
		ey: Tween<number> | null;
		escale: Tween<number> | null;
		eopacity: Tween<number> | null;
		exiting: boolean;
		intro: boolean;
		timer: ReturnType<typeof setTimeout> | null;
	};

	let {
		actions: actionsProp,
		onAction,
		labels,
		sound = false,
		class: className,
		element = $bindable()
	}: ShareButtonProps = $props();

	const t = useMessages('ShareButton', shareButtonMessages, () => labels);
	const playOpen = useSound(openSound, { enabled: () => sound });
	const playClose = useSound(closeSound, { enabled: () => sound });
	const playDone = useSound(successSound, { enabled: () => sound });
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();

	const actions = $derived<ResolvedAction[]>(
		actionsProp ?? [
			{ id: 'copy', label: t('copy'), doneLabel: t('copied'), fallback: 'copy' },
			{ id: 'email', label: t('email'), fallback: 'email' },
			{ id: 'message', label: t('message'), fallback: 'message' }
		]
	);

	let open = $state(false);
	let active = $state<string | null>(null);
	let done = $state<string | null>(null);
	let layers = $state<Bubble[]>([]);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let doneTimer: ReturnType<typeof setTimeout> | null = null;
	let focusOnOpen = false;

	let rootEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		element = rootEl ?? undefined;
	});

	// Looser than SPRING_SWAP on purpose, so each bubble lands with a small settle.
	const fanOpts = { stiffness: 480 / 0.6, damping: 24 / 0.6 };

	function bubbleStyle(b: Bubble): string {
		if (b.exiting && b.ex && b.ey && b.escale && b.eopacity) {
			return `transform: translate(${b.ex.current}px, ${b.ey.current}px) scale(${b.escale.current}); opacity: ${b.eopacity.current}; pointer-events: none;`;
		}
		return `transform: translate(${b.x.current}px, ${b.y.current}px) scale(${b.scale.current}); opacity: ${b.opacity.current};`;
	}

	function openFan() {
		playOpen();
		open = true;
		const current = actions;
		const fresh: Bubble[] = current.map((action, index) => {
			const s = spot(index, current.length);
			const b: Bubble = {
				id: action.id,
				action,
				index,
				spotX: s.x,
				spotY: s.y,
				side: sideOf(s.x),
				x: new Spring(0, fanOpts),
				y: new Spring(0, fanOpts),
				scale: new Spring(reduce.current ? 1 : 0.3, fanOpts),
				opacity: new Tween(0, { duration: 120, easing: easeOut }),
				ex: null,
				ey: null,
				escale: null,
				eopacity: null,
				exiting: false,
				intro: false,
				timer: null
			};
			if (reduce.current) {
				b.intro = true;
				b.x.set(s.x, { instant: true });
				b.y.set(s.y, { instant: true });
				b.scale.set(1, { instant: true });
				void b.opacity.set(1, { duration: 0 });
			} else {
				b.timer = setTimeout(
					() => {
						if (b.exiting) return;
						b.intro = true;
						// The one you are on lifts a little and grows.
						const lifted = active === b.id;
						b.x.target = b.spotX;
						b.y.target = lifted ? b.spotY - 3 : b.spotY;
						b.scale.target = lifted ? 1.1 : 1;
						void b.opacity.set(1, { duration: 120, easing: easeOut });
					},
					index * STAGGER_OUT_MS
				);
			}
			return b;
		});
		layers = [...layers.filter((l) => l.exiting), ...fresh];
		if (focusOnOpen) {
			focusOnOpen = false;
			void tick().then(() => focusBubble(0));
		}
	}

	function close() {
		if (rootEl?.contains(document.activeElement)) triggerEl?.focus();
		if (doneTimer) clearTimeout(doneTimer);
		doneTimer = null;
		open = false;
		active = null;
		done = null;
		const count = layers.filter((l) => !l.exiting).length;
		for (const b of layers) {
			if (b.exiting) continue;
			if (b.timer) clearTimeout(b.timer);
			b.exiting = true;
			const delay = reduce.current ? 0 : (count - 1 - b.index) * STAGGER_IN_MS;
			const opts = { duration: reduce.current ? 0 : 180, easing: easeOut, delay };
			b.ex = new Tween(b.x.current, opts);
			b.ey = new Tween(b.y.current, opts);
			b.escale = new Tween(b.scale.current, opts);
			b.eopacity = new Tween(b.opacity.current, opts);
			void b.ex.set(reduce.current ? b.spotX : 0, opts);
			void b.ey.set(reduce.current ? b.spotY : 0, opts);
			void b.escale.set(reduce.current ? 1 : 0.3, opts);
			void b.eopacity.set(0, opts);
			setTimeout(
				() => {
					layers = layers.filter((l) => l !== b);
				},
				(reduce.current ? 0 : 180) + delay + 30
			);
		}
	}

	// Closing by hand; the close after a finished action is quiet behind its chime.
	function dismiss() {
		playClose();
		close();
	}

	useDismiss({
		open: () => open,
		onDismiss: () => dismiss(),
		layerEl: () => rootEl ?? null
	});

	// The bubble you are on lifts a little and grows, on the hover spring.
	$effect(() => {
		const currentActive = active;
		untrack(() => {
			for (const b of layers) {
				if (b.exiting || !b.intro) continue;
				const lifted = currentActive === b.id;
				b.y.target = b.spotY - (lifted && !reduce.current ? 3 : 0);
				b.scale.target = lifted && !reduce.current ? 1.1 : 1;
			}
		});
	});

	async function run(action: ResolvedAction) {
		try {
			await onAction?.(action.id);
		} catch {
			return;
		}
		playDone();
		done = action.id;
		active = action.id;
		doneTimer = setTimeout(close, DONE_MS);
	}

	// Live bubble buttons in fan order (leaving ones are inert and drop out).
	function bubbleButtons(): HTMLButtonElement[] {
		return [
			...(rootEl?.querySelectorAll<HTMLButtonElement>('button[data-share-action]') ?? [])
		].filter((el) => !el.hasAttribute('inert'));
	}

	function focusBubble(index: number) {
		bubbleButtons()[index]?.focus();
	}

	// Arrow keys walk the fan, wrapping at either end.
	function onBubbleKeyDown(event: KeyboardEvent) {
		const buttons = bubbleButtons();
		const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step || index === -1) return;
		event.preventDefault();
		buttons[(index + step + buttons.length) % buttons.length]?.focus();
	}

	// Press feedback on the trigger.
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let triggerPressed = $state(false);
	$effect(() => {
		pressScale.target = triggerPressed && !reduce.current ? 0.92 : 1;
	});
</script>

<div bind:this={rootEl} class={cn('relative inline-flex', className)}>
	{#each layers as layer (layer)}
		<button
			type="button"
			data-share-action
			inert={layer.exiting || undefined}
			aria-label={done === layer.id && layer.action.doneLabel
				? layer.action.doneLabel
				: layer.action.label}
			onclick={() => void run(layer.action)}
			onkeydown={onBubbleKeyDown}
			onpointerenter={() => {
				if (canHover.current) active = layer.id;
			}}
			onpointerleave={() => {
				if (!done) active = null;
			}}
			onfocus={() => (active = layer.id)}
			onblur={() => {
				if (!done && active === layer.id) active = null;
			}}
			class={cn(
				'absolute top-1/2 left-1/2 -mt-5 -ml-5 inline-flex size-10 items-center justify-center rounded-full border transition-colors duration-200',
				// The bubble you are on, and its name, sit above its neighbours.
				active === layer.id ? 'z-30' : 'z-10',
				'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
				done === layer.id
					? 'border-primary/30 bg-primary text-primary-foreground'
					: 'border-border bg-background text-foreground hover:bg-muted'
			)}
			style={bubbleStyle(layer)}
		>
			{#key done === layer.id ? 'done' : 'icon'}
				<span
					aria-hidden="true"
					class="inline-flex {reduce.current ? '' : 'share-icon-in'}"
				>
					{#if done === layer.id}
						<Check class="size-4" strokeWidth={2.5} />
					{:else if layer.action.icon}
						{@render layer.action.icon()}
					{:else if layer.action.fallback === 'copy'}
						<Link class="size-4" />
					{:else if layer.action.fallback === 'email'}
						<Mail class="size-4" />
					{:else}
						<MessageCircle class="size-4" />
					{/if}
				</span>
			{/key}
			<!-- The name, on the outer side of the bubble you are on. -->
			{#if active === layer.id}
				<span
					aria-hidden="true"
					class={cn(
						'pointer-events-none absolute rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-foreground',
						layer.side.className,
						reduce.current ? '' : 'share-label-in'
					)}
					style="translate: {layer.side.translate}; --share-lx: {layer.side.fromX}px; --share-ly: {layer.side.fromY}px;"
				>
					{done === layer.id && layer.action.doneLabel
						? layer.action.doneLabel
						: layer.action.label}
				</span>
			{/if}
		</button>
	{/each}

	<button
		bind:this={triggerEl}
		type="button"
		aria-expanded={open}
		aria-label={open ? t('close') : t('share')}
		onpointerdown={() => (triggerPressed = true)}
		onpointerup={() => (triggerPressed = false)}
		onpointerleave={() => (triggerPressed = false)}
		onpointercancel={() => (triggerPressed = false)}
		onclick={() => {
			if (open) return dismiss();
			openFan();
		}}
		onkeydown={(event) => {
			if (event.key === 'Enter' || event.key === ' ') focusOnOpen = !open;
		}}
		class={cn(
			'relative z-20 inline-flex size-10 items-center justify-center rounded-full border transition-colors duration-200',
			'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
			open
				? 'border-border bg-muted text-foreground'
				: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
		)}
		style="transform: scale({pressScale.current});"
	>
		<!-- The share mark turns a quarter as it gives way to the close mark. -->
		{#key open ? 'close' : 'share'}
			<span
				aria-hidden="true"
				class="inline-flex {reduce.current ? '' : 'share-trigger-in'}"
				style="--share-rot: {open && !reduce.current ? -90 : reduce.current ? 0 : 90}deg;"
			>
				{#if open}
					<X class="size-4" />
				{:else}
					<Share2 class="size-4" />
				{/if}
			</span>
		{/key}
	</button>
</div>

<style>
	.share-icon-in {
		animation: beui-share-icon-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
	@keyframes beui-share-icon-in {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-30deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}
	.share-label-in {
		animation: beui-share-label-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
	@keyframes beui-share-label-in {
		from {
			opacity: 0;
			transform: translate(var(--share-lx), var(--share-ly));
		}
		to {
			opacity: 1;
			transform: translate(0, 0);
		}
	}
	.share-trigger-in {
		animation: beui-share-trigger-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) both;
	}
	@keyframes beui-share-trigger-in {
		from {
			opacity: 0;
			transform: rotate(var(--share-rot)) scale(0.6);
		}
		to {
			opacity: 1;
			transform: rotate(0deg) scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.share-icon-in,
		.share-label-in,
		.share-trigger-in {
			animation: none;
		}
	}
</style>
