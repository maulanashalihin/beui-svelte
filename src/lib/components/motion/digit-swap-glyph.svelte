<script lang="ts" module>
	export type DigitSwapDirection = 'up' | 'down';

	export interface DigitSwapGlyphProps {
		/** The glyph this slot currently shows. */
		character: string;
		/** Full layer key; changing it (with `character`) replays the roll. */
		glyphKey: string;
		/** Direction the next glyph enters from. Default: "up" */
		direction?: DigitSwapDirection;
		/** Per-glyph transition duration in seconds. Default: 0.18 */
		duration?: number;
		/** Delay in seconds before this glyph rolls. Default: 0 */
		delay?: number;
		/** Whether reduced motion is active (fade only). */
		reduceMotion?: boolean;
		/** Classes merged onto the animated glyph layer. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { cn } from '../../utils';

	type Layer = {
		key: string;
		char: string;
		enter: Tween<number>;
		exit: Tween<number> | null;
		exiting: boolean;
	};

	let {
		character,
		glyphKey,
		direction = 'up',
		duration = 0.18,
		delay = 0,
		reduceMotion = false,
		class: className
	}: DigitSwapGlyphProps = $props();

	let layers = $state<Layer[]>([]);
	let started = false;

	$effect(() => {
		const key = glyphKey;
		const ch = character;
		untrack(() => {
			if (layers.some((l) => l.key === key && !l.exiting)) {
				started = true;
				return;
			}
			const dur = (reduceMotion ? Math.min(duration, 0.12) : duration) * 1000;
			const layer: Layer = {
				key,
				char: ch,
				enter: new Tween(started && !reduceMotion ? 0 : 1, { duration: dur, easing: easeOut }),
				exit: null,
				exiting: false
			};
			for (const old of layers) {
				if (!old.exiting) {
					old.exiting = true;
					old.exit = new Tween(0, { duration: dur, easing: easeOut });
					old.exit.target = 1;
					setTimeout(() => {
						layers = layers.filter((l) => l !== old);
					}, dur + 20);
				}
			}
			layers = [...layers, layer];
			started = true;
			if (!reduceMotion) {
				if (delay > 0) setTimeout(() => (layer.enter.target = 1), delay * 1000);
				else layer.enter.target = 1;
			}
		});
	});

	function layerStyle(layer: Layer): string {
		if (reduceMotion) {
			const p = layer.exiting && layer.exit ? 1 - layer.exit.current : layer.enter.current;
			return `opacity: ${p};`;
		}
		if (layer.exiting && layer.exit) {
			const q = layer.exit.current;
			const dir = direction === 'up' ? -45 : 45;
			return `opacity: ${1 - q}; transform: translateY(${dir * q}%);`;
		}
		const p = layer.enter.current;
		const dir = direction === 'up' ? 45 : -45;
		return `opacity: ${p}; transform: translateY(${dir * (1 - p)}%);`;
	}
</script>

<span class="invisible">{character}</span>
{#each layers as layer (layer)}
	<span
		aria-hidden="true"
		class={cn(
			'absolute inset-0 flex items-center justify-center leading-none',
			className
		)}
		style={layerStyle(layer)}
	>
		{layer.char}
	</span>
{/each}
