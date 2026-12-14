<script lang="ts" module>
	import {
		NOT_FOUND_DEFAULTS,
		type NotFoundProps,
		useNotFoundMessages
	} from './shared';

	export interface NotFoundSpotlightProps extends NotFoundProps {}
</script>

<script lang="ts">
	import { useHoverCapable } from '../../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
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
	}: NotFoundSpotlightProps = $props();

	const t = useNotFoundMessages(() => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const enabled = $derived(!reduce.current && canHover.current);

	let containerEl = $state<HTMLDivElement | null>(null);
	let mx = $state(50);
	let my = $state(50);

	const mask = $derived(
		`radial-gradient(220px circle at ${mx}% ${my}%, #000 25%, transparent 72%)`
	);

	// Pointer listeners attach imperatively: the stage is decorative until
	// hover-capable, and must not become an interactive element.
	$effect(() => {
		const el = containerEl;
		if (!el) return;
		const onMove = (event: MouseEvent) => {
			if (!enabled) return;
			const rect = el.getBoundingClientRect();
			mx = ((event.clientX - rect.left) / rect.width) * 100;
			my = ((event.clientY - rect.top) / rect.height) * 100;
		};
		el.addEventListener('mousemove', onMove);
		return () => el.removeEventListener('mousemove', onMove);
	});
</script>

<NotFoundStage class={className}>
	<div
		bind:this={containerEl}
		class="relative isolate flex aspect-[16/9] w-full max-w-xl items-center justify-center overflow-hidden rounded-3xl border border-border bg-neutral-950"
	>
		<!-- Dim base layer. -->
		<span
			aria-hidden="true"
			class="text-[clamp(5rem,16vw,10rem)] leading-none font-semibold tracking-tighter text-white/10 select-none"
		>
			{code}
		</span>
		<!-- Bright layer, revealed only under the spotlight. -->
		<h1
			aria-label={code}
			style={enabled ? `-webkit-mask-image: ${mask}; mask-image: ${mask};` : undefined}
			class={cn(
				'absolute text-[clamp(5rem,16vw,10rem)] leading-none font-semibold tracking-tighter text-white select-none',
				!enabled && 'text-white/90'
			)}
		>
			<span aria-hidden="true">{code}</span>
		</h1>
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
