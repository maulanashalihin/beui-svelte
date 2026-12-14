<script lang="ts" module>
	import {
		NOT_FOUND_DEFAULTS,
		type NotFoundProps,
		useNotFoundMessages
	} from './shared';

	export interface NotFoundMagneticProps extends NotFoundProps {}
</script>

<script lang="ts">
	import Magnetic from '../magnetic.svelte';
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
	}: NotFoundMagneticProps = $props();

	const t = useNotFoundMessages(() => labels);
	const chars = $derived(code.split(''));
</script>

<NotFoundStage class={className}>
	<h1
		aria-label={code}
		class="flex items-center justify-center text-[clamp(5rem,18vw,12rem)] leading-none font-semibold tracking-tighter text-foreground select-none"
	>
		{#each chars as ch, i (i)}
			<Magnetic strength={0.6} class={cn(i > 0 && '-ml-2')}>
				<span aria-hidden="true" class="inline-block px-1 tabular-nums">
					{ch}
				</span>
			</Magnetic>
		{/each}
	</h1>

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
