<script lang="ts" module>
	import {
		NOT_FOUND_DEFAULTS,
		type NotFoundProps,
		useNotFoundMessages
	} from './shared';

	export interface NotFoundStackedProps extends NotFoundProps {}

	const CARD =
		'absolute inset-0 rounded-3xl border border-border bg-card shadow-sm';
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PANEL } from '../../../ease';
	import { useHoverCapable } from '../../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import NotFoundActions from './actions.svelte';
	import NotFoundStage from './stage.svelte';

	let {
		class: className,
		code = NOT_FOUND_DEFAULTS.code,
		title,
		description,
		homeHref,
		homeLabel,
		browseHref,
		browseLabel,
		labels
	}: NotFoundStackedProps = $props();

	const t = useNotFoundMessages(() => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const interactive = $derived(!reduce.current && canHover.current);

	let stackEl = $state<HTMLDivElement | null>(null);
	let hovering = $state(false);

	// Pointer listeners attach imperatively: the stack is decorative hover
	// theatre, not an interactive element.
	$effect(() => {
		const el = stackEl;
		if (!el) return;
		const onEnter = () => (hovering = true);
		const onLeave = () => (hovering = false);
		el.addEventListener('mouseenter', onEnter);
		el.addEventListener('mouseleave', onLeave);
		return () => {
			el.removeEventListener('mouseenter', onEnter);
			el.removeEventListener('mouseleave', onLeave);
		};
	});

	const hoverProg = new Spring(0, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});

	$effect(() => {
		hoverProg.target = hovering && interactive ? 1 : 0;
	});

	const p = $derived(hoverProg.current);
</script>

<NotFoundStage class={className}>
	<div bind:this={stackEl} class="relative h-44 w-64">
		<div
			aria-hidden="true"
			style="transform: rotate({-9 * p}deg) translate({-28 * p}px, {8 * p}px);"
			class={CARD}
		></div>
		<div
			aria-hidden="true"
			style="transform: rotate({9 * p}deg) translate({28 * p}px, {8 * p}px);"
			class={CARD}
		></div>
		<div
			style="transform: translateY({-6 * p}px);"
			class="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-3xl border border-border bg-card shadow-md"
		>
			<h1
				class="text-[clamp(3.5rem,9vw,5rem)] leading-none font-semibold tracking-tighter text-foreground select-none"
			>
				{code}
			</h1>
			<span
				class="text-xs font-medium tracking-wide text-muted-foreground uppercase"
			>
				{t('stackedCaption')}
			</span>
		</div>
	</div>

	<div class="flex flex-col items-center gap-2">
		<p class="text-lg font-medium text-foreground">{title ?? t('title')}</p>
		<p class="max-w-sm text-sm text-muted-foreground">
			{description ?? t('description')}
		</p>
	</div>

	<NotFoundActions
		{homeHref}
		{homeLabel}
		{browseHref}
		{browseLabel}
		{labels}
	/>
</NotFoundStage>
