<script lang="ts" module>
	export interface PriceTargetFanNowProps {
		/** Classes merged onto the group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { cn } from '../../../utils';
	import { getPriceTargetFan } from './context.svelte';

	let { class: className }: PriceTargetFanNowProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanNow');
	const geo = $derived(ctx.geo);
	// The now dot lands as the history arrives; entrance is a mount fade/scale.
	const landed = untrack(() => ctx.reduce);
	let shown = $state(landed);
	$effect(() => {
		if (ctx.reduce) shown = true;
		else {
			const timer = setTimeout(() => (shown = true), 850);
			return () => clearTimeout(timer);
		}
	});
</script>

<g class={cn(className)}>
	<circle
		cx={geo.nowX}
		cy={geo.nowY}
		r={3.2}
		fill="var(--foreground)"
		style="opacity: {shown ? 1 : 0}; transform: scale({shown ? 1 : 0}); transform-origin: {geo.nowX}px {geo.nowY}px; transition: opacity {ctx.reduce ? 0 : 300}ms cubic-bezier(0.16, 1, 0.3, 1) {ctx.reduce ? 0 : 850}ms, transform {ctx.reduce ? 0 : 300}ms cubic-bezier(0.16, 1, 0.3, 1) {ctx.reduce ? 0 : 850}ms;"
	/>
	{#if !ctx.reduce}
		<circle
			cx={geo.nowX}
			cy={geo.nowY}
			r={3.2}
			fill="none"
			stroke="var(--foreground)"
			stroke-width={1}
			class="fan-live-ring"
			style="transform-origin: {geo.nowX}px {geo.nowY}px;"
		/>
	{/if}
</g>

<style>
	.fan-live-ring {
		transform-box: fill-box;
		transform-origin: center;
		animation: fanring 3.8s cubic-bezier(0.16, 1, 0.3, 1) 1.6s infinite;
	}
	@keyframes fanring {
		0% {
			opacity: 0.45;
			transform: scale(1);
		}
		57.9% {
			opacity: 0;
			transform: scale(2.8);
		}
		100% {
			opacity: 0;
			transform: scale(2.8);
		}
	}
</style>
