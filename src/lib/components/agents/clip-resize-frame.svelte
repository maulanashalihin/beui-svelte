<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface ClipResizeFrameProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'style'> {
		/** Inline style string merged onto the outer frame. */
		style?: string;
		/**
		 * Which size follows the content. "y": the bottom edge glides as the height
		 * changes. "x": both ends glide in or out from the centre as the width
		 * changes, on a morph spring, for pills and chips. Default: "y"
		 */
		axis?: 'x' | 'y';
		/**
		 * With axis "y", which edge moves. "top" is for a panel anchored at its
		 * bottom, such as a list opening above an input: its top edge glides and its
		 * content stays against the bottom. Default: "bottom"
		 */
		edge?: 'top' | 'bottom';
		/** Outer corner radius in px. The surface inside uses one less. */
		radius?: number;
		/** Classes for the content box (padding goes here). */
		contentClass?: string;
		/** Classes merged onto the outer frame. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		axis = 'y',
		edge = 'bottom',
		radius = 16,
		class: className,
		contentClass,
		style,
		children,
		...rest
	}: ClipResizeFrameProps = $props();

	const reduce = useReducedMotion();
	const horizontal = $derived(axis === 'x');
	const fromTop = $derived(axis === 'y' && edge === 'top');

	let surfaceEl = $state<HTMLDivElement | null>(null);
	let contentEl = $state<HTMLDivElement | null>(null);

	// How much of the surface (px) is hidden right now: at the moving edge, or
	// split evenly between the two ends.
	const gap = new Tween(0, { duration: 300, easing: easeOut });

	function clipFor(value: number, round: number): string {
		if (Math.abs(value) <= 0.5) return 'none';
		if (horizontal)
			return `inset(0 ${value / 2}px 0 ${value / 2}px round ${Math.max(0, round)}px)`;
		if (fromTop) return `inset(${value}px 0 0 0 round ${Math.max(0, round)}px)`;
		return `inset(0 0 ${value}px 0 round ${Math.max(0, round)}px)`;
	}
	const frameClip = $derived(clipFor(gap.current, radius));
	const surfaceClip = $derived(clipFor(gap.current, radius - 1));

	$effect(() => {
		const surface = surfaceEl;
		const content = contentEl;
		void reduce.current;
		if (!surface || !content || typeof ResizeObserver === 'undefined') return;

		const isHorizontal = horizontal;
		const side = isHorizontal ? 'width' : 'height';
		const measure = () => (isHorizontal ? content.offsetWidth : content.offsetHeight);
		let last = measure();
		// While shrinking, the surface keeps its old size so the edge has
		// somewhere to glide from; null when the surface sizes to its content.
		let held: number | null = null;
		let token = 0;

		const release = () => {
			held = null;
			surface.style[side] = '';
			void gap.set(0, { duration: 0 });
		};

		// Runs after layout and before paint, so the held size lands in the
		// same frame as the content change: the edge never jumps.
		const observer = new ResizeObserver(() => {
			const next = measure();
			if (next === last) return;
			const visible = (held ?? last) - gap.current;
			const wasVisible = visible;
			last = next;
			const myToken = ++token;

			if (reduce.current) {
				release();
				return;
			}

			const from = Math.max(next, visible);
			held = from > next ? from : null;
			surface.style[side] = held === null ? '' : `${held}px`;
			void gap.set(from - visible, { duration: 0 });
			// The morph spring travels on an ease-out tween here; the edge has
			// reached the content: hand the size back to layout.
			const duration = isHorizontal ? 320 : next < wasVisible ? 240 : 300;
			void gap
				.set(from - next, { duration, easing: easeOut })
				.then(() => {
					if (token === myToken && held !== null) release();
				});
		});
		observer.observe(content);
		return () => {
			token++;
			observer.disconnect();
		};
	});
</script>

<div
	{...rest}
	class={cn('bg-border p-px', horizontal && 'w-fit', className)}
	style:border-radius="{radius}px"
	style:clip-path={frameClip}
	style={style}
>
	<div
		bind:this={surfaceEl}
		style:border-radius="{Math.max(0, radius - 1)}px"
		style:clip-path={surfaceClip}
		class={cn(
			'overflow-hidden bg-background',
			horizontal && 'flex justify-center',
			fromTop && 'flex flex-col justify-end'
		)}
	>
		<div bind:this={contentEl} class={cn(horizontal && 'w-max shrink-0', contentClass)}>
			{@render children?.()}
		</div>
	</div>
</div>
