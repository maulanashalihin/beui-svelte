<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ActionSwapAnimation } from './types';

	export interface ActionSwapTextProps {
		/** Key for the current text; a new value plays the swap. */
		value: string;
		/**
		 * Plain-text snapshot source. When given, each layer freezes its own
		 * string (the exiting layer keeps the old text). Preferred for swaps
		 * driven by `value`; `children` is the fallback for rich nodes.
		 */
		text?: string;
		/** How the old text leaves and the new text enters. "cascade" plays as "roll" in this port. Default: "blur" */
		animation?: ActionSwapAnimation;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_SWAP } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import type { CoreAnimation } from './types';

	type Layer = {
		key: string;
		text: string | undefined;
		content: Snippet | undefined;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	let {
		value,
		text,
		animation = 'blur',
		class: className,
		children
	}: ActionSwapTextProps = $props();

	const reduce = useReducedMotion();
	const coreAnimation = $derived<CoreAnimation>(animation === 'cascade' ? 'roll' : animation);

	// The arriving layer springs in, so a second press mid-swap bends it toward
	// the new target instead of restarting. The leaving layer is a little
	// quicker, still long enough to cross the arrival so the swap reads as one
	// morph. A light blur softens the crossing without smearing small glyphs.
	const springOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};

	let layers = $state<Layer[]>([]);
	let started = false;

	$effect(() => {
		const key = `${animation}-${value}`;
		untrack(() => {
			if (layers.some((l) => l.key === key && !l.exiting)) {
				started = true;
				return;
			}
			const layer: Layer = {
				key,
				text,
				content: children,
				progress: new Spring(started && !reduce.current ? 0 : 1, springOpts),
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
					}, 160);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduce.current) layer.progress.target = 1;
		});
	});

	function layerStyle(layer: Layer): string {
		if (reduce.current) return 'opacity: 1;';
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			return coreAnimation === 'roll'
				? `opacity: ${1 - q}; transform: translateY(${-90 * q}%); filter: blur(${3 * q}px);`
				: `opacity: ${1 - q}; transform: scale(${1 - 0.04 * q}); filter: blur(${2 * q}px);`;
		}
		const p = layer.progress.current;
		return coreAnimation === 'roll'
			? `opacity: ${p}; transform: translateY(${(1 - p) * 90}%); filter: blur(${3 * (1 - p)}px);`
			: `opacity: ${p}; transform: scale(${0.9 + 0.1 * p}); filter: blur(${2 * (1 - p)}px);`;
	}
</script>

<span
	class={cn(
		'relative -my-[0.08em] inline-block max-w-full py-[0.08em] align-bottom whitespace-nowrap',
		className
	)}
	style="clip-path: inset(0 -999px); -webkit-clip-path: inset(0 -999px);"
>
	<!-- Sizer: invisible live copy keeps the container's size on the current content. -->
	<span aria-hidden="true" class="invisible inline-block whitespace-nowrap">
		{#if text !== undefined}{text}{:else}{@render children?.()}{/if}
	</span>
	{#if reduce.current}
		<span
			class="absolute top-[0.08em] left-0 inline-block max-w-full truncate"
			>{#if text !== undefined}{text}{:else}{@render children?.()}{/if}</span
		>
	{:else}
		{#each layers as layer (layer)}
			<span
				aria-hidden="true"
				class="absolute top-[0.08em] left-0 inline-block max-w-full truncate will-change-[opacity,filter,transform]"
				style={layerStyle(layer)}
			>
				{#if layer.text !== undefined}{layer.text}{:else}{@render layer.content?.()}{/if}
			</span>
		{/each}
		<span class="sr-only">{#if text !== undefined}{text}{:else}{@render children?.()}{/if}</span>
	{/if}
</span>
