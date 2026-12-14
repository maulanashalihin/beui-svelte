<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AspectRatioProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Width divided by height, for example 16 / 9. Must be finite and positive. */
		ratio?: number;
		/** Morph layout changes. Reduced motion always skips movement. Default: true */
		animated?: boolean;
		/** Classes for the content layer, such as alignment or padding. */
		contentClass?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	export interface AspectRatioContextValue {
		ratio: number;
		animated: boolean;
	}

	export const ASPECT_RATIO_KEY = 'beui-aspect-ratio';
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { setContext, untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		ratio = 1,
		animated = true,
		children,
		class: className,
		contentClass,
		style,
		...rest
	}: AspectRatioProps = $props();

	const reduce = useReducedMotion();
	const enabled = $derived(animated && !reduce.current);

	untrack(() => {
		if (!Number.isFinite(ratio) || ratio <= 0) {
			throw new RangeError('AspectRatio: ratio must be a finite, positive number.');
		}
	});

	const ctx = $state<AspectRatioContextValue>(untrack(() => ({ ratio, animated: enabled })));
	$effect(() => {
		ctx.ratio = ratio;
		ctx.animated = enabled;
	});
	setContext(ASPECT_RATIO_KEY, ctx);

	// Morph: tween the box height toward width/ratio when `ratio` changes.
	let rootEl = $state<HTMLDivElement | null>(null);
	let width = $state(0);
	const heightTween = new Tween(0, { duration: 420, easing: easeOut });

	$effect(() => {
		const el = rootEl;
		if (!el) return;
		const measure = () => (width = el.clientWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!enabled || width === 0) return;
		heightTween.target = width / ratio;
	});
</script>

<div
	bind:this={rootEl}
	class={cn('relative w-full min-w-0 overflow-hidden', className)}
	style="{style ? `${style};` : ''} aspect-ratio: {ratio};{enabled && width > 0
		? ` height: ${heightTween.current}px;`
		: ''}"
	{...rest}
>
	<div class={cn('absolute inset-0', contentClass)}>
		{@render children?.()}
	</div>
</div>
