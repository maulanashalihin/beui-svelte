<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ActionSwapAnimation } from './types';

	export interface ActionSwapIconProps {
		/** Key for the current icon; a new value plays the swap. */
		value: string;
		/**
		 * Icon snippet for the `value` key, captured per layer so the exiting
		 * layer keeps the old icon. Takes precedence over `children` when set.
		 */
		icon?: Snippet;
		/** How the old icon leaves and the new one enters. "cascade" plays as "roll". Default: "blur" */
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
		content: Snippet | undefined;
		progress: Spring<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	let {
		value,
		icon,
		animation = 'blur',
		class: className,
		children
	}: ActionSwapIconProps = $props();

	const reduce = useReducedMotion();
	// Icons are single elements — cascade maps to its closest motion, roll.
	const coreAnimation = $derived<CoreAnimation>(animation === 'cascade' ? 'roll' : animation);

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
				content: icon ?? children,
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
				? `opacity: ${1 - q}; transform: translateY(${-12 * q}px); filter: blur(${3 * q}px);`
				: `opacity: ${1 - q}; transform: scale(${1 - 0.75 * q}); filter: blur(${2 * q}px);`;
		}
		const p = layer.progress.current;
		return coreAnimation === 'roll'
			? `opacity: ${p}; transform: translateY(${12 * (1 - p)}px); filter: blur(${3 * (1 - p)}px);`
			: `opacity: ${p}; transform: scale(${0.25 + 0.75 * p}); filter: blur(${2 * (1 - p)}px);`;
	}
</script>

<span class={cn('relative inline-grid shrink-0 place-items-center overflow-hidden', className)}>
	{#if reduce.current}
		<span class="col-start-1 row-start-1 inline-flex items-center justify-center">
			{@render children?.()}
		</span>
	{:else}
		{#each layers as layer (layer)}
			<span
				aria-hidden="true"
				class="col-start-1 row-start-1 inline-flex items-center justify-center will-change-[opacity,filter,transform]"
				style={layerStyle(layer)}
			>
				{@render layer.content?.()}
			</span>
		{/each}
	{/if}
</span>
