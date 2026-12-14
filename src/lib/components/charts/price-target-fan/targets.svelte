<script lang="ts" module>
	export interface PriceTargetFanTargetsProps {
		/** Classes merged onto the group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { SPRING_PANEL } from '../../../ease';
	import { easeOut } from '../../../easing';
	import { cn } from '../../../utils';
	import { getPriceTargetFan } from './context.svelte';
	import { ink } from './utils';

	let { class: className }: PriceTargetFanTargetsProps = $props();

	const ctx = getPriceTargetFan('PriceTargetFanTargets');
	const geo = $derived(ctx.geo);

	const radii = untrack(() => geo.proj.map((p) => new Spring(3.2, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	})));
	const draw = new Tween(1, { easing: easeOut });
	let lastHot: number | null = null;

	$effect(() => {
		const hot = ctx.hotT;
		geo.proj.forEach((_p, i) => {
			const spring = radii[i];
			if (!spring) return;
			const target = hot === i ? 4.5 : 3.2;
			if (ctx.reduce) void spring.set(target, { instant: true });
			else void spring.set(target, { instant: true });
		});
		if (hot !== lastHot) {
			lastHot = hot;
			if (hot !== null) {
				if (ctx.reduce) void draw.set(1, { duration: 0 });
				else {
					void draw.set(0, { duration: 0 });
					void draw.set(1, { duration: 350, easing: easeOut });
				}
			}
		}
	});
</script>

<g class={cn(className)}>
	<g clip-path="url(#{ctx.clipId})">
		{#each geo.proj as p, i (p.key)}
			{@const on = ctx.hotT === i}
			{@const dim = ctx.hotT !== null && !on}
			<g
				role="button"
				tabindex={0}
				aria-label={ctx.t('targetButton', {
					key: p.key,
					price: ctx.fmt(p.price),
					analysts: p.analysts
				})}
				class="outline-none"
				aria-pressed={on}
				aria-describedby={on ? ctx.tooltipId : undefined}
				opacity={dim ? 0.3 : 1}
				style="transition: opacity {ctx.reduce ? 0 : 250}ms cubic-bezier(0.16, 1, 0.3, 1);"
				onfocus={() => ctx.setHotT(i)}
				onblur={() => ctx.setHotT(null)}
				onpointerdown={(e) => {
					if (e.pointerType === 'touch') {
						e.preventDefault();
						ctx.setHotT(on ? null : i);
					}
				}}
				onkeydown={(e) => {
					if (e.key === 'Escape') {
						e.preventDefault();
						ctx.setActive(null);
					}
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						ctx.setHotT(on ? null : i);
					}
				}}
			>
				<path d={p.d} fill="none" stroke="transparent" stroke-width={16} />
				<path
					d={p.d}
					fill="none"
					stroke={p.color}
					stroke-width={on ? 2.2 : 1.4}
					stroke-opacity={on ? 1 : 0.75}
					stroke-dasharray="2 4"
					stroke-linecap="round"
				/>
				{#if on}
					<path
						d={p.d}
						fill="none"
						stroke={p.color}
						stroke-width={2.2}
						stroke-linecap="round"
						pathLength={100}
						stroke-dasharray="{Math.max(0, draw.current * 100)} {100 - Math.max(0, draw.current * 100)}"
					/>
				{/if}
				<circle
					cx={geo.endX}
					cy={p.ty}
					fill="var(--background)"
					stroke={p.color}
					stroke-width={1.6}
					r={radii[i]?.current ?? 3.2}
				/>
				<text
					x={geo.endX + 10}
					y={p.ty + 4}
					font-size={11}
					font-weight={600}
					fill={ink(p.color)}
					class="font-mono tabular-nums"
				>
					{p.price}
				</text>
			</g>
		{/each}
	</g>
</g>
