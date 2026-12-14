<script lang="ts" module>
	import {
		NOT_FOUND_DEFAULTS,
		type NotFoundProps,
		useNotFoundMessages
	} from './shared';

	export interface NotFoundGlitchProps extends NotFoundProps {}
</script>

<script lang="ts">
	import NotFoundActions from './actions.svelte';
	import Scramble from './scramble.svelte';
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
	}: NotFoundGlitchProps = $props();

	const t = useNotFoundMessages(() => labels);
</script>

<NotFoundStage class={className}>
	<div
		class="group relative font-mono text-[clamp(5rem,18vw,11rem)] leading-none font-semibold tracking-tighter text-foreground select-none"
	>
		<!-- Chromatic ghost layers, nudged apart on hover. -->
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 text-[#ff0040] opacity-0 mix-blend-screen transition-[transform,opacity] duration-150 ease-out group-hover:translate-x-[3px] group-hover:opacity-70 motion-reduce:hidden"
		>
			<Scramble text={code} />
		</span>
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-0 text-[#00e5ff] opacity-0 mix-blend-screen transition-[transform,opacity] duration-150 ease-out group-hover:-translate-x-[3px] group-hover:opacity-70 motion-reduce:hidden"
		>
			<Scramble text={code} />
		</span>
		<h1 class="relative">
			<Scramble text={code} />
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
