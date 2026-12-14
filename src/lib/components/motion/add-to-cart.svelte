<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const addToCartMessages = {
		add: 'Add to cart',
		increase: 'Add one',
		decrease: 'Remove one',
		remove: 'Remove from cart',
		quantity: '{count} in cart'
	};

	export type AddToCartMessages = typeof addToCartMessages;

	export interface AddToCartProps {
		/** Items in the cart, for controlled use (`bind:quantity`). 0 shows the add button. */
		quantity?: number;
		/** The initial quantity when uncontrolled. Default: 0 */
		defaultQuantity?: number;
		/** Called with the new quantity when an item is added or removed. */
		onQuantityChange?: (quantity: number) => void;
		/** Most items one cart line can hold. Default: 99 */
		max?: number;
		/** Blocks adding and stepping, and dims the button. Default: false */
		disabled?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<AddToCartMessages>;
		/** Play a drop on add, a tick per step and a crumple on remove. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/**
		 * Resize the pill to fit each face (default). Turn it off and give it a
		 * width, for example `w-full`, to keep one size in both states.
		 * Default: true
		 */
		morphWidth?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The pill element itself, for `bind:this` consumers. */
		element?: HTMLDivElement;
	}

	// The controls start this far toward the centre, so the stepper unfolds out
	// of the spot the label left, and folds back into it.
	const SPREAD = 10;

	type Face = 'add' | 'stepper';
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-svelte';
	import { SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { deleteSound } from '../../sounds/delete';
	import { dropSound } from '../../sounds/drop';
	import { tickSound } from '../../sounds/tick';
	import { cn } from '../../utils';
	import DigitSwap from './digit-swap.svelte';

	type FaceLayer = {
		face: Face;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};
	type MiniLayer = {
		key: 'trash' | 'minus';
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};

	let {
		defaultQuantity = 0,
		quantity = $bindable(untrack(() => defaultQuantity)),
		onQuantityChange,
		max = 99,
		disabled = false,
		labels,
		sound = false,
		morphWidth = true,
		class: className,
		element = $bindable()
	}: AddToCartProps = $props();

	const t = useMessages('AddToCart', addToCartMessages, () => labels);
	const reduce = useReducedMotion();
	const playAdd = useSound(dropSound, { enabled: () => sound });
	const playStep = useSound(tickSound, { enabled: () => sound });
	const playRemove = useSound(deleteSound, { enabled: () => sound });

	const inCart = $derived(quantity > 0);
	let direction = $state<'up' | 'down'>('up');

	// Focus follows the face the user's own press swapped in.
	let moveFocus = false;
	$effect(() => {
		const current = inCart;
		if (!moveFocus) return;
		moveFocus = false;
		void tick().then(() => {
			const face = element?.querySelector('[data-current-face]');
			const selector = current ? '[data-increase]' : '[data-add]';
			(face?.querySelector(selector) as HTMLElement | null)?.focus();
		});
	});

	function change(next: number) {
		const clamped = Math.max(0, Math.min(max, next));
		if (clamped === quantity) return;
		if (quantity === 0) playAdd();
		else if (clamped === 0) playRemove();
		else playStep({ pitch: clamped > quantity ? 1.1 : 0.9 });
		if (clamped > 0 !== inCart) moveFocus = true;
		direction = clamped > quantity ? 'up' : 'down';
		quantity = clamped;
		onQuantityChange?.(clamped);
	}

	// The pill springs to the measured width of the face on show. Measured
	// and animated directly rather than through layout projection, which
	// can misplace children inside columns or transformed parents.
	const width = new Spring(0, swapOpts);
	let widthReady = $state(false);
	function measure() {
		if (!morphWidth) return;
		const face = element?.querySelector('[data-current-face]');
		const next = (face as HTMLElement | null)?.offsetWidth;
		if (!next) return;
		if (!widthReady) {
			width.set(next, { instant: true });
			widthReady = true;
		} else if (reduce.current) {
			width.set(next, { instant: true });
		} else {
			width.target = next;
		}
	}
	$effect(() => {
		void quantity;
		void inCart;
		void morphWidth;
		void labels;
		void tick().then(measure);
	});

	// Face layers: the arriving face springs in, the leaving one fades out
	// over 0.14s (React's `AnimatePresence mode="popLayout"`). The face on
	// show stays in flow and sets the target width; the one leaving pops out
	// of flow and fades over it.
	let layers = $state<FaceLayer[]>([]);
	let started = false;
	$effect(() => {
		const current: Face = inCart ? 'stepper' : 'add';
		untrack(() => {
			if (layers.some((l) => l.face === current && !l.exiting)) {
				started = true;
				return;
			}
			const layer: FaceLayer = {
				face: current,
				progress: new Spring(started && !reduce.current ? 0 : 1, swapOpts),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: 140, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, 165);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) layer.progress.target = 1;
			else layer.progress.set(1, { instant: true });
		});
	});
	const visibleLayers = $derived(reduce.current ? layers.filter((l) => !l.exiting) : layers);

	function faceStyle(layer: FaceLayer): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: scale(${1 - 0.08 * q}); filter: blur(${3 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: scale(${0.92 + 0.08 * p}); filter: blur(${3 * (1 - p)}px);`;
	}

	function sideStyle(layer: FaceLayer, offset: number): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: translateX(${offset * q}px); filter: blur(${3 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: translateX(${offset * (1 - p)}px); filter: blur(${3 * (1 - p)}px);`;
	}

	function countStyle(layer: FaceLayer): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; filter: blur(${3 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; filter: blur(${3 * (1 - p)}px);`;
	}

	// Minus ↔ trash inside the stepper's decrease button: the trash slides
	// up in at 1 (the next step removes), the minus slides back in above it.
	let miniLayers = $state<MiniLayer[]>([]);
	let miniStarted = false;
	$effect(() => {
		const key: 'trash' | 'minus' = quantity === 1 ? 'trash' : 'minus';
		untrack(() => {
			if (miniLayers.some((l) => l.key === key && !l.exiting)) {
				miniStarted = true;
				return;
			}
			const layer: MiniLayer = {
				key,
				progress: new Spring(miniStarted && !reduce.current ? 0 : 1, swapOpts),
				exit: null,
				exiting: false
			};
			for (const old of miniLayers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: 140, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						miniLayers = miniLayers.filter((l) => l !== old);
					}, 165);
				}
			}
			miniLayers = [...miniLayers, layer];
			miniStarted = true;
			if (!reduce.current) layer.progress.target = 1;
			else layer.progress.set(1, { instant: true });
		});
	});
	const visibleMiniLayers = $derived(
		reduce.current ? miniLayers.filter((l) => !l.exiting) : miniLayers
	);

	function miniStyle(layer: MiniLayer): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: translateY(${-6 * q}px); filter: blur(${3 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: translateY(${6 * (1 - p)}px); filter: blur(${3 * (1 - p)}px);`;
	}

	const stepButton = cn(
		'inline-flex size-8 shrink-0 items-center justify-center rounded-full transition-colors',
		// Inset rings: the pill clips anything drawn outside it.
		'hover:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground/60',
		'disabled:pointer-events-none disabled:opacity-50'
	);
</script>

<!--
	An add to cart button that morphs into a quantity stepper: the pill
	resizes, the label folds away, and minus and plus open out from the
	centre around a rolling count. Removing the last item folds it back.
-->
<div
	bind:this={element}
	class={cn(
		'relative inline-flex h-10 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-medium text-primary-foreground',
		disabled && 'opacity-50',
		className
	)}
	style={morphWidth && widthReady
		? `width: ${reduce.current ? width.target : width.current}px;`
		: undefined}
>
	{#each visibleLayers as layer (layer)}
		<span
			data-current-face={!layer.exiting || undefined}
			aria-hidden={layer.exiting || undefined}
			inert={layer.exiting || undefined}
			class={layer.exiting
				? 'pointer-events-none absolute inset-0 flex items-center justify-center'
				: 'relative flex shrink-0 items-center justify-center'}
		>
			{#if layer.face === 'stepper'}
				<div class="flex shrink-0 items-center gap-1 px-1">
					<button
						type="button"
						class={stepButton}
						{disabled}
						aria-label={quantity === 1 ? t('remove') : t('decrease')}
						onclick={() => change(quantity - 1)}
						style={sideStyle(layer, SPREAD)}
					>
						<span
							aria-hidden="true"
							class="relative inline-flex size-4 items-center justify-center"
						>
							{#each visibleMiniLayers as mini (mini)}
								<span
									class="absolute inset-0 inline-flex items-center justify-center"
									style={miniStyle(mini)}
								>
									{#if mini.key === 'trash'}
										<Trash2 class="size-4" />
									{:else}
										<Minus class="size-4" />
									{/if}
								</span>
							{/each}
						</span>
					</button>
					<span
						aria-live="polite"
						class="min-w-8 text-center tabular-nums"
						style={countStyle(layer)}
					>
						<span class="sr-only">{t('quantity', { count: quantity })}</span>
						<span aria-hidden="true">
							<DigitSwap value={quantity} direction={direction} />
						</span>
					</span>
					<button
						type="button"
						class={stepButton}
						disabled={disabled || quantity >= max}
						aria-label={t('increase')}
						data-increase
						onclick={() => change(quantity + 1)}
						style={sideStyle(layer, -SPREAD)}
					>
						<Plus aria-hidden="true" class="size-4" />
					</button>
				</div>
			{:else}
				<button
					type="button"
					data-add
					class={cn(
						'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-5 whitespace-nowrap',
						'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground/60'
					)}
					{disabled}
					onclick={() => change(1)}
					style={faceStyle(layer)}
				>
					<ShoppingBag aria-hidden="true" class="size-4" />
					{t('add')}
				</button>
			{/if}
		</span>
	{/each}
</div>
