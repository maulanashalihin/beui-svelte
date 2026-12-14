<script lang="ts" module>
	export interface PriceTargetFanCursorProps {
		/** Classes merged onto the group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_GLIDE } from '../../../ease';
	import { cn } from '../../../utils';
	import { getPriceTargetFan } from './context.svelte';
	import { H, PAD } from './utils';

	let { class: className }: PriceTargetFanCursorProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanCursor');
	const opts = {
		stiffness: SPRING_GLIDE.stiffness / SPRING_GLIDE.mass,
		damping: SPRING_GLIDE.damping / SPRING_GLIDE.mass
	};
	const lineX = new Spring(0, opts);
	const dotX = new Spring(0, opts);
	const dotY = new Spring(0, opts);
	let init = false;

	$effect(() => {
		const scrub = ctx.scrub;
		if (scrub === null) return;
		const x = ctx.geo.hx(scrub);
		const y = ctx.y(ctx.hist[scrub]);
		if (!init) {
			init = true;
			void lineX.set(x, { instant: true });
			void dotX.set(x, { instant: true });
			void dotY.set(y, { instant: true });
		} else if (ctx.reduce) {
			void lineX.set(x, { instant: true });
			void dotX.set(x, { instant: true });
			void dotY.set(y, { instant: true });
		} else {
			void lineX.set(x, { instant: true });
			void dotX.set(x, { instant: true });
			void dotY.set(y, { instant: true });
		}
	});
</script>

<g class={cn(className)}>
	{#if ctx.scrub !== null}
		<g pointer-events="none">
			<line
				x1={lineX.current}
				x2={lineX.current}
				y1={PAD.t}
				y2={H - PAD.b}
				stroke="url(#{ctx.fadeId})"
				stroke-width={1}
			/>
			<circle
				cx={dotX.current}
				cy={dotY.current}
				r={3.2}
				fill="var(--foreground)"
				stroke="var(--background)"
				stroke-width={1.5}
			/>
		</g>
	{/if}
</g>
