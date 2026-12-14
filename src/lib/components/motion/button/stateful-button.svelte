<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ButtonProps } from './button-base.svelte';

	export type ButtonState = 'idle' | 'loading' | 'success' | 'error';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const statefulButtonMessages = {
		loading: 'Loading',
		success: 'Done',
		error: 'Try again'
	};

	export type StatefulButtonMessages = typeof statefulButtonMessages;

	export interface StatefulButtonProps extends Omit<ButtonProps, 'children'> {
		/** Which state to show. Loading also disables the button. Default: "idle" */
		state?: ButtonState;
		/** Text shown while loading. Falls back to the loading message. */
		loadingText?: string | Snippet;
		/** Text shown on success. Falls back to the success message. */
		successText?: string | Snippet;
		/** Text shown on error. Falls back to the error message. */
		errorText?: string | Snippet;
		/** Trailing icon shown only while idle. */
		icon?: Snippet;
		/** Override any built-in string. */
		labels?: Partial<StatefulButtonMessages>;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Check, Loader2, X } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_SWAP } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import Button from './button-base.svelte';

	const CASCADE_STAGGER = 25; // ms per letter
	const ROLL_BLUR = 6; // px

	type TextLayer = {
		key: string;
		text: string | null;
		content: string | Snippet | undefined;
		letters: Spring<number>[];
		exit: Tween<number>[] | null;
		exiting: boolean;
		whole: Spring<number>;
		wholeExit: Tween<number> | null;
	};

	let {
		state: buttonState = 'idle',
		children,
		loadingText,
		successText,
		errorText,
		icon,
		labels,
		disabled,
		...rest
	}: StatefulButtonProps = $props();

	const t = useMessages('statefulButton', statefulButtonMessages, () => labels);
	const reduce = useReducedMotion();
	const isBusy = $derived(buttonState === 'loading');

	const stateText = $derived(
		buttonState === 'loading'
			? (loadingText ?? t('loading'))
			: buttonState === 'success'
				? (successText ?? t('success'))
				: buttonState === 'error'
					? (errorText ?? t('error'))
					: undefined
	);
	const stateTextString = $derived(typeof stateText === 'string' ? stateText : null);
	const textKey = $derived(
		stateTextString !== null ? `${buttonState}-${stateTextString}` : buttonState
	);
	const cascade = $derived(stateTextString !== null && !reduce.current);

	const springOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};

	// Icon slots: width collapses too, so the icon adds/removes its own space
	// smoothly instead of popping the row width in a single frame.
	const leftWidth = new Spring(0, springOpts);
	const rightWidth = new Spring(0, springOpts);
	const loadingP = new Spring(0, springOpts);
	const successP = new Spring(0, springOpts);
	const errorP = new Spring(0, springOpts);
	const idleP = new Spring(0, springOpts);

	$effect(() => {
		leftWidth.target = buttonState === 'loading' || buttonState === 'success' || buttonState === 'error' ? 24 : 0;
		rightWidth.target = buttonState === 'idle' && icon ? 24 : 0;
		loadingP.target = buttonState === 'loading' ? 1 : 0;
		successP.target = buttonState === 'success' ? 1 : 0;
		errorP.target = buttonState === 'error' ? 1 : 0;
		idleP.target = buttonState === 'idle' && icon ? 1 : 0;
	});

	function iconStyle(p: Spring<number>): string {
		if (reduce.current) return `opacity: ${p.current};`;
		return `opacity: ${p.current}; transform: scale(${0.7 + 0.3 * p.current}); filter: blur(${ROLL_BLUR * (1 - p.current)}px);`;
	}

	// Text slot: measured width springs to the new label; letters cascade.
	const textWidth = new Spring(0, springOpts);
	let measureEl = $state<HTMLElement | null>(null);
	let layers = $state<TextLayer[]>([]);
	let started = false;

	$effect(() => {
		const key = textKey;
		const text = stateTextString;
		untrack(() => {
			if (layers.some((l) => l.key === key && !l.exiting)) {
				started = true;
				return;
			}
			const count = text ? text.length : 1;
			const layer: TextLayer = {
				key,
				text,
				content: untrack(() => stateText),
				letters: Array.from({ length: count }, () =>
					new Spring(started && !reduce.current ? 0 : 1, springOpts)
				),
				exit: null,
				exiting: false,
				whole: new Spring(started && !reduce.current ? 0 : 1, springOpts),
				wholeExit: null
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = old.letters.map(() => new Tween(0, { duration: 160, easing: easeOut }));
					old.wholeExit = new Tween(0, { duration: 150, easing: easeOut });
					old.exit.forEach((tw, i) => {
						setTimeout(() => (tw.target = 1), i * (CASCADE_STAGGER / 2));
					});
					old.wholeExit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, 320);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) {
				layer.letters.forEach((sp, i) => {
					setTimeout(() => (sp.target = 1), i * CASCADE_STAGGER);
				});
				layer.whole.target = 1;
			}
		});
	});

	// Measure strings with the same per-letter layout as the cascade. The
	// first measure lands instantly (width starts at the natural size, like
	// React's `undefined` width); later changes glide.
	let measured = false;
	$effect(() => {
		void textKey;
		void stateTextString;
		const w = measureEl?.offsetWidth;
		if (!w) return;
		if (!measured) {
			measured = true;
			void textWidth.set(w, { instant: true });
		} else {
			textWidth.target = w;
		}
	});

	function letterStyle(layer: TextLayer, i: number): string {
		if (layer.exiting && layer.exit?.[i]) {
			const q = layer.exit[i].current;
			return `opacity: ${1 - q}; transform: translateY(${-105 * q}%); filter: blur(${ROLL_BLUR * q}px);`;
		}
		const p = layer.letters[i]?.current ?? 1;
		return `opacity: ${p}; transform: translateY(${(1 - p) * 105}%); filter: blur(${ROLL_BLUR * (1 - p)}px);`;
	}

	function wholeStyle(layer: TextLayer): string {
		if (reduce.current) return `opacity: ${layer.whole.current};`;
		if (layer.exiting && layer.wholeExit) {
			const q = layer.wholeExit.current;
			return `opacity: ${1 - q}; transform: translateY(${-14 * q}px); filter: blur(${ROLL_BLUR * q}px);`;
		}
		const p = layer.whole.current;
		return `opacity: ${p}; transform: translateY(${14 * (1 - p)}px); filter: blur(${ROLL_BLUR * (1 - p)}px);`;
	}
</script>

{#snippet iconSlot(width: Spring<number>, p: Spring<number>, content: Snippet)}
	<span
		class="relative inline-grid shrink-0 place-items-center overflow-hidden"
		style="width: {width.current}px;"
	>
		<span
			class="col-start-1 row-start-1 inline-grid place-items-center"
			style={iconStyle(p)}
		>
			{@render content()}
		</span>
	</span>
{/snippet}

{#snippet loaderIcon()}<Loader2 class="h-4 w-4 animate-spin" />{/snippet}
{#snippet checkIcon()}<Check class="h-4 w-4" />{/snippet}
{#snippet xIcon()}<X class="h-4 w-4" />{/snippet}

<Button disabled={disabled || isBusy} aria-busy={isBusy} {...rest}>
	<span
		aria-live="polite"
		class="relative inline-flex items-center justify-center overflow-hidden"
	>
		<span
			class="relative inline-grid shrink-0 place-items-center overflow-hidden"
			style="width: {leftWidth.current}px;"
			aria-hidden="true"
		>
			<span class="col-start-1 row-start-1 inline-grid place-items-center" style={iconStyle(loadingP)}>
				{@render loaderIcon()}
			</span>
			<span class="col-start-1 row-start-1 inline-grid place-items-center" style={iconStyle(successP)}>
				{@render checkIcon()}
			</span>
			<span class="col-start-1 row-start-1 inline-grid place-items-center" style={iconStyle(errorP)}>
				{@render xIcon()}
			</span>
		</span>

		<span
			class="relative inline-block overflow-hidden whitespace-nowrap align-bottom"
			style="width: {textWidth.current}px;"
		>
			<span
				bind:this={measureEl}
				aria-hidden="true"
				class="invisible inline-block whitespace-nowrap"
			>
				{#if cascade && stateTextString}
					{#each [...stateTextString] as char (char)}
						<span class="inline-block whitespace-pre">{char}</span>
					{/each}
				{:else if stateTextString !== null}
					{stateTextString}
				{:else if typeof stateText === 'function'}
					{@render stateText()}
				{:else}
					{@render children?.()}
				{/if}
			</span>

			{#if cascade && stateTextString}
				<span class="sr-only">{stateTextString}</span>
				{#each layers as layer (layer)}
					{#if layer.text}
						<span
							aria-hidden="true"
							class="absolute top-0 left-0 inline-block whitespace-pre"
						>
							{#each [...layer.text] as char, i (i)}
								<span
									class="inline-block whitespace-pre will-change-[opacity,filter,transform]"
									style={letterStyle(layer, i)}>{char}</span
								>
							{/each}
						</span>
					{/if}
				{/each}
			{:else}
				{#each layers as layer (layer)}
					<span
						aria-hidden="true"
						class="absolute top-0 left-0 inline-block will-change-[opacity,filter,transform]"
						style={wholeStyle(layer)}
					>
						{#if layer.text !== null}
							{layer.text}
						{:else if typeof layer.content === 'function'}
							{@render layer.content()}
						{:else if layer.content !== undefined}
							{layer.content}
						{:else}
							{@render children?.()}
						{/if}
					</span>
				{/each}
			{/if}
		</span>

		{#if icon}
			{@render iconSlot(rightWidth, idleP, icon)}
		{/if}
	</span>
</Button>
