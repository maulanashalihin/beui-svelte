<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { EASE_IN_OUT, EASE_OUT } from '../../ease';
	import { cubicBezier, easeOut } from '../../easing';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const cardFolderMessages = {
		open: 'Open {title}, card ending in {lastFour}, expires {expiry}',
		close: 'Close {title}, card ending in {lastFour}, expires {expiry}',
		showDetails: 'Show card details',
		hideDetails: 'Hide card details',
		expiry: 'Expiry',
		cvv: 'CVV',
		actions: 'Open actions for {title}'
	};

	export type CardFolderMessages = typeof cardFolderMessages;

	export interface CardFolderProps {
		/** Card name shown on the folder front and used in labels. */
		title: string;
		/** Full card number. Non-digits are stripped; only the last 4 show until revealed. */
		cardNumber: string;
		/** Expiry date text shown on the folder, e.g. "08/29". */
		expiry: string;
		/** Security code, masked until details are revealed. */
		cvv: string;
		/** The card face that lifts out of the folder. */
		card: Snippet;
		/** Whether the card is lifted out (`bind:open` for controlled use). */
		open?: boolean;
		/** Whether the card starts lifted out when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the next state when the folder opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Whether the number and CVV are revealed (`bind:detailsVisible` for controlled use). */
		detailsVisible?: boolean;
		/** Whether the number and CVV start revealed when uncontrolled. Default: false */
		defaultDetailsVisible?: boolean;
		/** Called with the next state when the details are shown or hidden. */
		onDetailsVisibleChange?: (visible: boolean) => void;
		/** Called after the folder is pressed, alongside the open toggle. */
		onClick?: () => void;
		/** Called when the actions button is pressed. The button shows only when set. */
		onAction?: () => void;
		/** Accessible name for the folder button. Defaults to the `open` or `close` label. */
		ariaLabel?: string;
		/** Accessible name for the actions button. Defaults to the `actions` label. */
		actionLabel?: string;
		/** Disables opening, revealing details and the actions button. Default: false */
		disabled?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto the wrapper around the card face. */
		cardClassName?: string;
		/** Override any built-in string. `{title}`, `{lastFour}` and `{expiry}` fill `open`, `close` and `actions`. */
		labels?: Partial<CardFolderMessages>;
	}

	// The two purse layers collapse as one material surface after the card starts
	// moving, then reverse immediately so closing feels like the card is caught.
	const PURSE_MORPH_MS = 280;
	const PURSE_REDUCED_MS = 160;
	const purseEase = cubicBezier(...EASE_IN_OUT);
	const purseReducedEase = cubicBezier(...EASE_OUT);

	function eyeSwap(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 120 : 300,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: scale(${0.25 + 0.75 * t}); filter: blur(${4 * (1 - t)}px);`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { EllipsisVertical, Eye, EyeOff } from 'lucide-svelte';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	let {
		title,
		cardNumber,
		expiry,
		cvv,
		card,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		detailsVisible: detailsProp = $bindable(),
		defaultDetailsVisible = false,
		onDetailsVisibleChange,
		onClick,
		onAction,
		ariaLabel,
		actionLabel,
		disabled = false,
		class: className,
		cardClassName,
		labels
	}: CardFolderProps = $props();

	const t = useMessages('cardFolder', cardFolderMessages, () => labels);
	const reduce = useReducedMotion();

	let internalOpen = $state(untrack(() => defaultOpen));
	let internalDetails = $state(untrack(() => defaultDetailsVisible));
	const isOpen = $derived(openProp === undefined ? internalOpen : openProp);
	const areDetailsVisible = $derived(detailsProp === undefined ? internalDetails : detailsProp);

	function setOpen(next: boolean) {
		if (disabled) return;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	function toggleDetails() {
		if (disabled) return;
		const nextVisible = !areDetailsVisible;
		if (detailsProp === undefined) internalDetails = nextVisible;
		else detailsProp = nextVisible;
		onDetailsVisibleChange?.(nextVisible);
	}

	const normalizedCardNumber = $derived(cardNumber.replace(/\D/g, ''));
	const visibleLastFour = $derived(normalizedCardNumber.slice(-4).padStart(4, '•'));
	const revealedCardNumber = $derived(
		normalizedCardNumber.match(/.{1,4}/g)?.join(' ') ?? visibleLastFour
	);
	const maskedCvv = $derived('•'.repeat(Math.max(3, cvv.length)));
	const defaultAriaLabel = $derived(
		t(isOpen ? 'close' : 'open', { title, lastFour: visibleLastFour, expiry })
	);

	const progress = new Tween(untrack(() => ((openProp ?? internalOpen) ? 1 : 0)), {
		duration: PURSE_MORPH_MS,
		easing: purseEase
	});

	$effect(() => {
		const target = isOpen ? 1 : 0;
		void progress.set(target, {
			duration: reduce.current ? PURSE_REDUCED_MS : PURSE_MORPH_MS,
			easing: reduce.current ? purseReducedEase : purseEase
		});
	});

	const bounded = $derived(Math.min(1, Math.max(0, progress.current)));
	const lift = $derived(Math.sin(Math.PI * bounded));
	const purseOpacity = $derived(bounded <= 0.76 ? 1 : Math.max(0, 1 - (bounded - 0.76) / 0.24));
	const cardTransform = $derived(
		`translateY(${-8 * lift}%) scale(${1 + 0.01 * lift})`
	);
	const backTransform = $derived(
		`translateY(${18 * bounded}%) scaleY(${1 - 0.82 * bounded})`
	);
	const frontTransform = $derived(
		`translateY(${18 * bounded}%) rotateX(${-72 * bounded}deg)`
	);

	const springOpts = (token: { stiffness: number; damping: number; mass: number }) => ({
		stiffness: token.stiffness / token.mass,
		damping: token.damping / token.mass
	});
	const mainPress = new Spring(1, springOpts(SPRING_PRESS));
	const detailsPress = new Spring(1, springOpts(SPRING_PRESS));
	const actionPress = new Spring(1, springOpts(SPRING_PRESS));
	const actionY = new Spring(0, springOpts(SPRING_LAYOUT));

	let mainPressed = $state(false);
	let detailsPressed = $state(false);
	let actionPressed = $state(false);

	$effect(() => {
		mainPress.target = mainPressed && !reduce.current && !disabled ? 0.96 : 1;
	});
	$effect(() => {
		detailsPress.target = detailsPressed && !reduce.current && !disabled ? 0.96 : 1;
	});
	$effect(() => {
		actionPress.target = actionPressed && !reduce.current && !disabled ? 0.96 : 1;
	});
	$effect(() => {
		const target = isOpen && !reduce.current ? -14 : 0;
		if (reduce.current) void actionY.set(target, { instant: true });
		else actionY.target = target;
	});
</script>

<div
	data-open={isOpen ? 'true' : 'false'}
	data-details-visible={areDetailsVisible ? 'true' : 'false'}
	class={cn(
		'relative aspect-[1029/592] w-96 max-w-full select-none [perspective:1200px]',
		className
	)}
>
	<button
		type="button"
		disabled={disabled}
		aria-label={ariaLabel ?? defaultAriaLabel}
		aria-expanded={isOpen}
		onclick={() => {
			setOpen(!isOpen);
			onClick?.();
		}}
		onpointerdown={() => (mainPressed = true)}
		onpointerup={() => (mainPressed = false)}
		onpointerleave={() => (mainPressed = false)}
		onpointercancel={() => (mainPressed = false)}
		style="transform: scale({mainPress.current});"
		class="absolute inset-0 block rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
	>
		<span
			data-slot="card-folder-back"
			aria-hidden="true"
			style={reduce.current
				? `opacity: ${isOpen ? 0 : 1}; transition: opacity ${PURSE_REDUCED_MS}ms ${EASE_OUT_CSS};`
				: `opacity: ${purseOpacity}; transform: ${backTransform};`}
			class="absolute inset-x-0 top-[10%] bottom-0 rounded-2xl border border-foreground/10 bg-background [transform-origin:center_bottom]"
		></span>

		<span
			aria-hidden="true"
			style={reduce.current
				? 'transform: translateY(0%) scale(1);'
				: `transform: ${cardTransform};`}
			class={cn(
				'absolute top-0 right-[4.7%] left-[4.7%] z-10 aspect-[1.586/1] overflow-hidden rounded-xl border border-foreground/10 bg-background [transform-origin:center_bottom] will-change-transform',
				cardClassName
			)}
		>
			{@render card()}
		</span>
	</button>

	<span
		aria-hidden={isOpen || undefined}
		inert={isOpen}
		style={reduce.current
			? `opacity: ${isOpen ? 0 : 1}; pointer-events: none; transition: opacity ${PURSE_REDUCED_MS}ms ${EASE_OUT_CSS};`
			: `opacity: ${purseOpacity}; transform: ${frontTransform}; pointer-events: none;`}
		class="pointer-events-none absolute inset-x-0 top-1/2 bottom-0 z-20 [backface-visibility:hidden] [transform-origin:center_bottom]"
	>
		<svg
			aria-hidden="true"
			viewBox="0 0 384 110"
			preserveAspectRatio="none"
			class="absolute inset-0 size-full overflow-visible"
		>
			<path
				d="M0 17C15 7 31 4 49 4H87C110 4 126 17 144 32L158 44C176 59 206 59 225 43L240 30C257 16 271 4 295 4H335C354 4 370 8 384 18V94C384 103 377 110 368 110H16C7 110 0 103 0 94Z"
				fill="var(--background)"
				stroke="var(--foreground)"
				stroke-opacity="0.12"
				vector-effect="non-scaling-stroke"
			></path>
			<path
				d="M10 21C22 13 35 11 51 11H85C105 11 120 23 137 37L153 50C175 68 208 68 231 49L246 36C262 23 275 11 297 11H333C350 11 363 14 374 22V89C374 97 369 101 360 101H24C15 101 10 96 10 89Z"
				fill="none"
				stroke="var(--foreground)"
				stroke-dasharray="5 5"
				stroke-linecap="round"
				stroke-opacity="0.22"
				vector-effect="non-scaling-stroke"
			></path>
		</svg>

		<span class="absolute inset-x-[5%] inset-y-0 z-10 flex min-w-0 flex-col justify-between py-3">
			<span class="flex items-start justify-between pr-2">
				<button
					type="button"
					disabled={disabled}
					tabindex={isOpen ? -1 : undefined}
					aria-label={areDetailsVisible ? t('hideDetails') : t('showDetails')}
					aria-pressed={areDetailsVisible}
					onclick={toggleDetails}
					onpointerdown={() => (detailsPressed = true)}
					onpointerup={() => (detailsPressed = false)}
					onpointerleave={() => (detailsPressed = false)}
					onpointercancel={() => (detailsPressed = false)}
					style="transform: scale({detailsPress.current});"
					class={cn(
						'z-30 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
						isOpen ? 'pointer-events-none' : 'pointer-events-auto'
					)}
				>
					<span class="relative grid size-4 place-items-center">
						{#key areDetailsVisible ? 'hide' : 'show'}
							<span
								aria-hidden="true"
								in:eyeSwap={{ reduce: reduce.current }}
								out:eyeSwap={{ reduce: reduce.current }}
								class="absolute inset-0 flex items-center justify-center"
							>
								{#if areDetailsVisible}
									<EyeOff class="size-4" aria-hidden="true" />
								{:else}
									<Eye class="size-4" aria-hidden="true" />
								{/if}
							</span>
						{/key}
					</span>
				</button>

				<span class="flex shrink-0 items-end gap-3.5 pt-1">
					<span class="flex flex-col gap-0.5">
						<span
							class="text-[11px] leading-none font-medium tracking-[0.12em] text-muted-foreground/65 uppercase"
						>
							{t('expiry')}
						</span>
						<span class="text-xs font-medium text-foreground tabular-nums">{expiry}</span>
					</span>
					<span class="flex flex-col gap-0.5">
						<span
							class="text-[11px] leading-none font-medium tracking-[0.12em] text-muted-foreground/65 uppercase"
						>
							{t('cvv')}
						</span>
						<DigitSwap
							value={areDetailsVisible ? cvv : maskedCvv}
							animationKey={areDetailsVisible ? 'revealed' : 'masked'}
							direction={areDetailsVisible ? 'up' : 'down'}
							class="text-xs font-medium text-foreground tabular-nums"
						/>
					</span>
				</span>
			</span>
			<span class="flex min-w-0 items-baseline justify-between gap-4">
				<span class="truncate text-lg leading-tight font-medium text-foreground">{title}</span>
				<DigitSwap
					value={areDetailsVisible
						? revealedCardNumber
						: `•••• •••• •••• ${visibleLastFour}`}
					animationKey={areDetailsVisible ? 'revealed' : 'masked'}
					direction={areDetailsVisible ? 'up' : 'down'}
					suffixLength={4}
					glyphClass={areDetailsVisible ? 'text-foreground' : 'text-muted-foreground'}
					suffixClass="text-foreground"
					class="truncate font-mono text-xs tracking-[0.08em] tabular-nums"
				/>
			</span>
		</span>
	</span>

	{#if onAction}
		<button
			type="button"
			disabled={disabled}
			aria-label={actionLabel ?? t('actions', { title })}
			onclick={onAction}
			onpointerdown={() => (actionPressed = true)}
			onpointerup={() => (actionPressed = false)}
			onpointerleave={() => (actionPressed = false)}
			onpointercancel={() => (actionPressed = false)}
			style="transform: translateY({actionY.current}px) scale({actionPress.current});"
			class="absolute top-[10%] right-[2.6%] z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-white/65 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
		>
			<EllipsisVertical class="size-4" aria-hidden="true" />
		</button>
	{/if}
</div>
