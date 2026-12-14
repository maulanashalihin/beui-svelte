<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const copyButtonMessages = {
		copy: 'Copy',
		copied: 'Copied'
	};

	export type CopyButtonMessages = typeof copyButtonMessages;

	export interface CopyButtonProps extends Omit<HTMLButtonAttributes, 'class' | 'value'> {
		/** Text to copy, or a function that returns it at click time. */
		value: string | (() => string);
		/** Called with the copied text after it reaches the clipboard. */
		onCopy?: (value: string) => void;
		/** How long the copied state holds, in milliseconds. Default: 1600 */
		timeout?: number;
		/** Show "Copy" / "Copied" next to the icon. Default: false */
		showLabel?: boolean;
		/** Override any built-in string, e.g. for translation. */
		labels?: Partial<CopyButtonMessages>;
		/** Play two quick ticks once the text is copied. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { Copy } from 'lucide-svelte';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { easeOut } from '../../easing';
	import { useCopy } from '../../hooks/use-copy.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { copySound } from '../../sounds/copy';
	import { cn } from '../../utils';
	import TextMorph from './text-morph.svelte';

	type IconLayer = {
		key: 'copy' | 'check';
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};

	let {
		value,
		onCopy,
		timeout = 1600,
		showLabel = false,
		labels,
		sound = false,
		class: className,
		element = $bindable(),
		disabled = false,
		onclick,
		onpointerdown,
		onpointerup,
		onpointerleave,
		onpointercancel,
		...rest
	}: CopyButtonProps = $props();

	const t = useMessages('CopyButton', copyButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const play = useSound(copySound, { enabled: () => sound });

	// The clipboard write runs through useCopy; the visible copied state is
	// held here so the `timeout` prop can stretch or cut it short.
	let pendingText = '';
	const copyState = useCopy(() => ({ text: pendingText }));
	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => {
		if (copiedTimer) clearTimeout(copiedTimer);
	});

	// Press feedback while tapped.
	const scale = new Spring(1, pressOpts);
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !disabled && !reduce.current ? 0.95 : 1;
	});

	// Icon faces: swap in and out of the same 16px slot, in from a little
	// smaller and blurred, out the same way (0.12s), so the change reads as
	// one gesture in both directions.
	const iconKey = $derived<'copy' | 'check'>(copied ? 'check' : 'copy');
	let layers = $state<IconLayer[]>([]);
	let started = false;
	$effect(() => {
		const key = iconKey;
		untrack(() => {
			if (layers.some((l) => l.key === key && !l.exiting)) {
				started = true;
				return;
			}
			const layer: IconLayer = {
				key,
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
					}, 140);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) layer.progress.target = 1;
			else layer.progress.set(1, { instant: true });
		});
	});
	const visibleLayers = $derived(
		reduce.current ? layers.filter((l) => !l.exiting) : layers
	);

	function iconStyle(layer: IconLayer): string {
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return `opacity: ${1 - q}; transform: scale(${1 - 0.5 * q}); filter: blur(${4 * q}px);`;
		}
		const p = layer.progress.current;
		return `opacity: ${p}; transform: scale(${0.5 + 0.5 * p}); filter: blur(${4 * (1 - p)}px);`;
	}

	async function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		const text = typeof value === 'function' ? value() : value;
		pendingText = text;
		await copyState.copy();
		if (!copyState.copied) return;
		play();
		copied = true;
		onCopy?.(text);
		if (copiedTimer) clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = false), timeout);
	}
</script>

{#snippet iconFace(kind: 'copy' | 'check')}
	{#if kind === 'check'}
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			class="size-4"
		>
			{#if reduce.current}
				<path d="M4.5 12.5l5 5L19.5 7" pathLength={1} style="stroke-dasharray: 1;" />
			{:else}
				<!-- The check's stroke draws a beat after it starts to appear. -->
				<path
					d="M4.5 12.5l5 5L19.5 7"
					pathLength={1}
					style="stroke-dasharray: 1; animation: beui-copy-check 280ms {EASE_OUT_CSS} 60ms both;"
				/>
			{/if}
		</svg>
	{:else}
		<Copy class="size-4" />
	{/if}
{/snippet}

<!--
	Copies text and confirms it: the button tints, the copy icon blurs away
	as a check scales in and draws its stroke, and with a label the word
	rolls to Copied while the pill resizes. It settles back after `timeout`.
-->
<button
	bind:this={element}
	type="button"
	aria-label={showLabel ? undefined : t('copy')}
	{disabled}
	onclick={handleClick}
	onpointerdown={(event) => {
		pressed = true;
		onpointerdown?.(event);
	}}
	onpointerup={(event) => {
		pressed = false;
		onpointerup?.(event);
	}}
	onpointerleave={(event) => {
		pressed = false;
		onpointerleave?.(event);
	}}
	onpointercancel={(event) => {
		pressed = false;
		onpointercancel?.(event);
	}}
	class={cn(
		'inline-flex h-8 items-center rounded-full border px-2 text-sm font-medium transition-colors duration-200',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:opacity-50',
		copied
			? 'border-primary/30 bg-primary/10 text-primary'
			: 'border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	<span
		aria-hidden="true"
		class="relative inline-flex size-4 shrink-0 items-center justify-center"
	>
		{#if reduce.current}
			<span class="absolute inset-0 inline-flex items-center justify-center">
				{@render iconFace(iconKey)}
			</span>
		{:else}
			{#each visibleLayers as layer (layer)}
				<span
					class="absolute inset-0 inline-flex items-center justify-center"
					style={iconStyle(layer)}
				>
					{@render iconFace(layer.key)}
				</span>
			{/each}
		{/if}
	</span>
	{#if showLabel}
		<!-- Copy → Copied keeps "Cop" and springs the rest in letter by letter. -->
		<span class="px-1.5">
			<TextMorph text={copied ? t('copied') : t('copy')} />
		</span>
	{/if}
</button>
<!-- Outside the button, so the announcement never joins its name. -->
<span aria-live="polite" class="sr-only">
	{copied ? t('copied') : ''}
</span>

<style>
	@keyframes beui-copy-check {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
</style>
