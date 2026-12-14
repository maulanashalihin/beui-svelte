<script lang="ts" module>
	import {
		NOT_FOUND_DEFAULTS,
		type NotFoundProps,
		useNotFoundMessages
	} from './shared';

	export interface NotFoundActionsProps
		extends Pick<
			NotFoundProps,
			'homeHref' | 'homeLabel' | 'browseHref' | 'browseLabel' | 'labels' | 'class'
		> {}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useHoverCapable } from '../../../hooks/use-hover-capable.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		homeHref = NOT_FOUND_DEFAULTS.homeHref,
		homeLabel,
		browseHref = NOT_FOUND_DEFAULTS.browseHref,
		browseLabel,
		labels,
		class: className
	}: NotFoundActionsProps = $props();

	const t = useNotFoundMessages(() => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();

	const pressOpts = {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	};
	const homeScale = new Spring(1, pressOpts);
	const browseScale = new Spring(1, pressOpts);

	let homePressed = $state(false);
	let homeHovered = $state(false);
	let browsePressed = $state(false);
	let browseHovered = $state(false);

	$effect(() => {
		homeScale.target =
			homePressed && !reduce.current
				? 0.96
				: homeHovered && !reduce.current && canHover.current
					? 1.02
					: 1;
		browseScale.target =
			browsePressed && !reduce.current
				? 0.96
				: browseHovered && !reduce.current && canHover.current
					? 1.02
					: 1;
	});
</script>

<!-- The shared dual CTA: a primary "Back home" and a secondary "Browse". -->
<div
	class={cn('flex flex-wrap items-center justify-center gap-3', className)}
>
	<a
		href={homeHref}
		onpointerdown={() => (homePressed = true)}
		onpointerup={() => (homePressed = false)}
		onpointerleave={() => {
			homePressed = false;
			homeHovered = false;
		}}
		onpointerenter={() => (homeHovered = true)}
		style="transform: scale({homeScale.current});"
		class="inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors select-none hover:bg-primary/90"
	>
		{homeLabel ?? t('homeLabel')}
	</a>
	<a
		href={browseHref}
		onpointerdown={() => (browsePressed = true)}
		onpointerup={() => (browsePressed = false)}
		onpointerleave={() => {
			browsePressed = false;
			browseHovered = false;
		}}
		onpointerenter={() => (browseHovered = true)}
		style="transform: scale({browseScale.current});"
		class="inline-flex h-11 items-center justify-center rounded-full border border-border bg-card px-6 text-sm font-medium text-foreground transition-colors select-none hover:bg-muted/60"
	>
		{browseLabel ?? t('browseLabel')}
	</a>
</div>
