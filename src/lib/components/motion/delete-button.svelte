<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const deleteButtonMessages = {
		delete: 'Delete',
		confirm: 'Confirm delete',
		cancel: 'Cancel',
		deleting: 'Deleting',
		deleted: 'Deleted'
	};

	export type DeleteButtonMessages = typeof deleteButtonMessages;

	type Phase = 'idle' | 'confirm' | 'deleting' | 'deleted';

	export interface DeleteButtonProps {
		/**
		 * Runs when the delete is confirmed. Return a promise to keep the spinner
		 * up until it settles; if it rejects, the button goes back to the bin.
		 */
		onDelete?: () => unknown;
		/** Disable the bin button and dim the control. Default: false */
		disabled?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<DeleteButtonMessages>;
		/** Play a tap to arm, a close on cancel and a crumple once deleted. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The pill element itself, for `bind:this` consumers. */
		element?: HTMLDivElement;
	}

	// Without a promise, the spinner still shows long enough to read.
	const DELETING_MS = 900;
	// Deleted holds before the bin comes back.
	const DELETED_MS = 1500;
	// The pair opens out from the centre, where the bin was.
	const SPREAD = 10;
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { Check, Trash2, X } from 'lucide-svelte';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { closeSound } from '../../sounds/close';
	import { deleteSound } from '../../sounds/delete';
	import { tapSound } from '../../sounds/tap';
	import { cn } from '../../utils';

	type Layer = {
		phase: Phase;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	let {
		onDelete,
		disabled = false,
		labels,
		sound = false,
		class: className,
		element = $bindable()
	}: DeleteButtonProps = $props();

	const t = useMessages('DeleteButton', deleteButtonMessages, () => labels);
	const playArm = useSound(tapSound, { enabled: () => sound });
	const playCancel = useSound(closeSound, { enabled: () => sound });
	const playDeleted = useSound(deleteSound, { enabled: () => sound });
	const reduce = useReducedMotion();

	let phase = $state<Phase>('idle');
	let pillEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		element = pillEl ?? undefined;
	});

	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	// The pill springs to the width of the step on show, measured from it.
	const width = new Spring(36, swapOpts);
	$effect(() => {
		void phase;
		void tick().then(measure);
	});
	$effect(() => {
		const onResize = () => measure();
		window.addEventListener('resize', onResize);
		return () => window.removeEventListener('resize', onResize);
	});
	function measure() {
		const face = pillEl?.querySelector('[data-current-face]');
		const next = (face as HTMLElement | null)?.offsetWidth;
		if (next) width.target = next;
	}

	// Face layers: the arriving face springs in, the leaving one fades back
	// out over 120ms (React's `AnimatePresence mode="popLayout"`).
	let layers = $state<Layer[]>([]);
	let started = false;
	$effect(() => {
		const current = phase;
		untrack(() => {
			if (layers.some((l) => l.phase === current && !l.exiting)) {
				started = true;
				return;
			}
			const layer: Layer = {
				phase: current,
				progress: new Spring(started && !reduce.current ? 0 : 1, swapOpts),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: 120, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, 145);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) layer.progress.target = 1;
			else layer.progress.set(1, { instant: true });
		});
	});
	function faceStyle(layer: Layer): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: scale(${1 - 0.2 * q}); filter: blur(${3 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: scale(${0.8 + 0.2 * p}); filter: blur(${3 * (1 - p)}px);`;
	}

	function sideStyle(layer: Layer, offset: number): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: translateX(${offset * q}px) scale(${1 - 0.4 * q}); filter: blur(${2 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: translateX(${offset * (1 - p)}px) scale(${0.6 + 0.4 * p}); filter: blur(${2 * (1 - p)}px);`;
	}

	// Focus follows the step a press swapped in, so keyboard users never lose
	// their place: the cross (the safe choice) when asked, the bin after.
	let moveFocus = false;
	$effect(() => {
		const current = phase;
		if (!moveFocus || (current !== 'confirm' && current !== 'idle')) return;
		moveFocus = false;
		void tick().then(() => {
			const face = pillEl?.querySelector('[data-current-face]');
			const selector = current === 'confirm' ? '[data-cancel]' : '[data-bin]';
			(face?.querySelector(selector) as HTMLElement | null)?.focus();
		});
	});

	// Deleted holds a beat, then the bin comes back.
	$effect(() => {
		if (phase !== 'deleted') return;
		const id = setTimeout(() => (phase = 'idle'), DELETED_MS);
		return () => clearTimeout(id);
	});

	function go(next: Phase) {
		// Only carry focus along when it is already in the pill, so a click from
		// code (an autoplaying demo, say) never pulls focus across the page.
		moveFocus = Boolean(pillEl?.contains(document.activeElement));
		phase = next;
	}

	async function confirm() {
		// Keep focus in the pill while the spinner and check show.
		if (pillEl?.contains(document.activeElement)) pillEl.focus();
		phase = 'deleting';
		const startedAt = Date.now();
		try {
			await onDelete?.();
		} catch {
			go('idle');
			return;
		}
		const wait = Math.max(0, DELETING_MS - (Date.now() - startedAt));
		setTimeout(() => {
			playDeleted();
			phase = 'deleted';
		}, wait);
	}

	// The bin presses in a little while tapped.
	const binScale = new Spring(1, pressOpts);
	let binPressed = $state(false);
	$effect(() => {
		binScale.target = binPressed && !reduce.current ? 0.9 : 1;
	});

	const round = cn(
		'inline-flex size-7 shrink-0 items-center justify-center rounded-full transition-colors',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50'
	);
</script>

<!-- Focus can rest on the pill itself while the spinner shows. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	bind:this={pillEl}
	role="group"
	tabindex="-1"
	class={cn(
		'relative inline-flex h-9 items-center justify-center overflow-hidden rounded-full border border-border bg-background text-sm font-medium outline-none',
		disabled && 'pointer-events-none opacity-50',
		className
	)}
	style="width: {reduce.current ? width.target : width.current}px;"
	onkeydown={(event) => {
		if (event.key === 'Escape' && phase === 'confirm') {
			playCancel();
			go('idle');
		}
	}}
	onfocusout={(event) => {
		// Cancel when focus leaves the pill while it is asking.
		const related = event.relatedTarget as Node | null;
		if (phase === 'confirm' && !(related && pillEl?.contains(related))) {
			phase = 'idle';
		}
	}}
>
	{#each layers as layer (layer)}
		<span
			data-current-face={!layer.exiting || undefined}
			aria-hidden={layer.exiting || undefined}
			inert={layer.exiting || undefined}
			class={layer.exiting
				? 'pointer-events-none absolute inset-0 flex items-center justify-center'
				: 'relative flex shrink-0 items-center justify-center'}
		>
			{#if layer.phase === 'idle'}
				<button
					type="button"
					disabled={disabled}
					aria-label={t('delete')}
					data-bin
					onclick={() => {
						playArm();
						go('confirm');
					}}
					onpointerdown={() => (binPressed = true)}
					onpointerup={() => (binPressed = false)}
					onpointerleave={() => (binPressed = false)}
					onpointercancel={() => (binPressed = false)}
					class={cn(
						'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors',
						'hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50'
					)}
					style="{faceStyle(layer)}"
				>
					<span
						class="inline-flex"
						style="transform: scale({binScale.current}); transition: none;"
					>
						<Trash2 aria-hidden="true" class="size-4" />
					</span>
				</button>
			{:else if layer.phase === 'confirm'}
				<!-- Pressing either button keeps focus where it is, so the blur
					that cancels never fires between the press and the click. -->
				<div
					role="group"
					class="flex shrink-0 items-center gap-1 px-1"
					onpointerdown={(event) => event.preventDefault()}
				>
					<button
						type="button"
						aria-label={t('cancel')}
						data-cancel
						onclick={() => {
							playCancel();
							go('idle');
						}}
						class={cn(round, 'text-muted-foreground hover:bg-muted hover:text-foreground')}
						style={sideStyle(layer, SPREAD)}
					>
						<X aria-hidden="true" class="size-4" />
					</button>
					<button
						type="button"
						aria-label={t('confirm')}
						onclick={() => void confirm()}
						class={cn(round, 'bg-destructive text-white hover:bg-destructive/90')}
						style={sideStyle(layer, -SPREAD)}
					>
						<Check aria-hidden="true" class="size-4" strokeWidth={2.5} />
					</button>
				</div>
			{:else if layer.phase === 'deleting'}
				<span
					role="status"
					aria-label={t('deleting')}
					class="inline-flex size-9 shrink-0 items-center justify-center text-destructive"
					style={faceStyle(layer)}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
						stroke-linecap="round"
						aria-hidden="true"
						class="size-4 {reduce.current ? '' : 'delete-spin'}"
					>
						<circle cx="12" cy="12" r="8" class="opacity-25" />
						<path d="M12 4a8 8 0 0 1 8 8" />
					</svg>
				</span>
			{:else}
				<span
					role="status"
					class="inline-flex h-9 shrink-0 items-center gap-1.5 pr-3.5 pl-3 whitespace-nowrap text-muted-foreground"
					style={faceStyle(layer)}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
						class="size-4 text-foreground"
					>
						<path
							d="M4.5 12.5l5 5L19.5 7"
							pathLength="1"
							class={reduce.current ? undefined : 'delete-draw'}
						/>
					</svg>
					{t('deleted')}
				</span>
			{/if}
		</span>
	{/each}
</div>

<style>
	.delete-spin {
		animation: beui-delete-spin 0.8s linear infinite;
	}
	@keyframes beui-delete-spin {
		to {
			transform: rotate(360deg);
		}
	}
	.delete-draw {
		stroke-dasharray: 1;
		animation: beui-delete-draw 0.3s
			cubic-bezier(0.16, 1, 0.3, 1) 0.08s both;
	}
	@keyframes beui-delete-draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.delete-spin,
		.delete-draw {
			animation: none;
		}
	}
</style>
