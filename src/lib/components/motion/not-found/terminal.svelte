<script lang="ts" module>
	import {
		NOT_FOUND_DEFAULTS,
		type NotFoundProps,
		useNotFoundMessages
	} from './shared';

	export interface NotFoundTerminalProps extends NotFoundProps {}

	// Each character lands quicker than Text Reveal's slow default, so a terminal
	// line reads as typed rather than faded in.
	const TYPE_SPRING = { stiffness: 320, damping: 30, mass: 0.6 };
</script>

<script lang="ts">
	import TextReveal from '../text-reveal.svelte';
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
	}: NotFoundTerminalProps = $props();

	const t = useNotFoundMessages(() => labels);
</script>

<NotFoundStage class={className}>
	<div
		class="w-full max-w-md overflow-hidden rounded-xl border border-border bg-neutral-950 text-left shadow-lg"
	>
		<div
			class="flex items-center gap-1.5 border-b border-white/10 px-4 py-3"
		>
			<span class="h-3 w-3 rounded-full bg-[#ff5f57]"></span>
			<span class="h-3 w-3 rounded-full bg-[#febc2e]"></span>
			<span class="h-3 w-3 rounded-full bg-[#28c840]"></span>
			<span class="ml-2 text-xs text-white/40">~/beui</span>
		</div>
		<div class="space-y-1.5 p-4 font-mono text-sm leading-relaxed">
			<TextReveal
				as="p"
				split="char"
				stagger={0.018}
				blur={6}
				yOffset={0}
				spring={TYPE_SPRING}
				class="text-white/80"
				text="$ cd /page"
			/>
			<TextReveal
				as="p"
				split="char"
				stagger={0.012}
				delay={0.45}
				blur={6}
				yOffset={0}
				spring={TYPE_SPRING}
				class="text-[#ff5f57]"
				text={t('terminalError')}
			/>
			<p class="flex items-center text-white/80">
				<TextReveal
					as="span"
					split="char"
					stagger={0.018}
					delay={1.1}
					blur={6}
					yOffset={0}
					spring={TYPE_SPRING}
					text={`$ status ${code}`}
				/>
				<span
					class="ml-1 inline-block h-[1.1em] w-[0.55ch] translate-y-[0.12em] bg-white/80 motion-safe:animate-pulse"
				></span>
			</p>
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
