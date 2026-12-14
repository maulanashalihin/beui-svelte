<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';

	export type ImageGenerationStatus =
		| 'queued'
		| 'generating'
		| 'refining'
		| 'complete'
		| 'error';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const imageGenerationMessages = {
		queued: 'Waiting to generate',
		generating: 'Generating image',
		refining: 'Refining details',
		complete: 'Image ready',
		error: 'Generation failed',
		labelWithPrompt: '{status}: {prompt}',
		quotedPrompt: '“{prompt}”',
		retry: 'Try again'
	};

	export type ImageGenerationMessages = typeof imageGenerationMessages;

	export interface ImageGenerationProps {
		/** The completed media. Pass an img, canvas, video, or custom preview. */
		children?: Snippet;
		/** Generation stage. Sets the dither overlay, media blur and status line. Default: "generating" */
		status?: ImageGenerationStatus;
		/** Accessible description. Defaults to a description derived from prompt. */
		label?: string;
		/** The prompt, shown in quotes under the status line. */
		prompt?: string;
		/** Badge in the top right corner. Default: "1024 × 1024" */
		resolution?: string;
		/** CSS aspect ratio reserved before generated media is available. Default: "1 / 1" */
		aspectRatio?: string | number;
		/** "compact" caps the width at 208px, "fluid" fills the container. Default: "compact" */
		size?: 'compact' | 'fluid';
		/** Lets the active dither cluster follow fine-pointer movement. Default: true */
		interactive?: boolean;
		/** Replaces the built-in status line text for the current status. */
		statusText?: string;
		/** Shows the status line under the media. Default: true */
		showStatus?: boolean;
		/** Called from the retry button, which shows only when status is "error". */
		onRetry?: () => void;
		/** Override any built-in string. `{status}` and `{prompt}` fill `labelWithPrompt`; `{prompt}` fills `quotedPrompt`. */
		labels?: Partial<ImageGenerationMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto the layer that holds the media. */
		mediaClass?: string;
		/** Classes merged onto the status line. */
		statusClass?: string;
	}

	const MEDIA_STATE: Record<
		ImageGenerationStatus,
		{ blur: number; saturate: number; opacity: number; scale: number }
	> = {
		queued: { blur: 4, saturate: 0.75, opacity: 0, scale: 1.02 },
		generating: { blur: 3, saturate: 0.85, opacity: 0, scale: 1.015 },
		refining: { blur: 1.5, saturate: 0.95, opacity: 0.62, scale: 1.005 },
		complete: { blur: 0, saturate: 1, opacity: 1, scale: 1 },
		error: { blur: 2, saturate: 0.5, opacity: 0.28, scale: 1 }
	};

	const OVERLAY_OPACITY: Record<ImageGenerationStatus, number> = {
		queued: 1,
		generating: 1,
		refining: 0.48,
		complete: 0,
		error: 0
	};

	function fadeInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 250,
			easing: easeOut,
			css: (t: number) => `opacity: ${t};`
		};
	}

	function statusIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 150,
			easing: easeOut,
			css: (t: number) =>
				`opacity: ${t}; transform: translateY(${params.reduce ? 0 : (1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { Check, CircleAlert, RotateCcw } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import ImageGenerationDither from './image-generation-dither.svelte';
	import IconSwap from './icon-swap.svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		status = 'generating',
		label,
		prompt,
		resolution = '1024 × 1024',
		aspectRatio = '1 / 1',
		size = 'compact',
		interactive = true,
		statusText,
		showStatus = true,
		onRetry,
		labels,
		class: className,
		mediaClass,
		statusClass
	}: ImageGenerationProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('imageGeneration', imageGenerationMessages, () => labels);

	const active = $derived(status === 'queued' || status === 'generating' || status === 'refining');
	const mediaState = $derived(MEDIA_STATE[status]);
	const resolvedStatusText = $derived(statusText ?? t(status));
	const resolvedLabel = $derived(
		label ??
			(prompt
				? t('labelWithPrompt', { status: resolvedStatusText, prompt })
				: resolvedStatusText)
	);
	const aspectStyle = $derived(
		typeof aspectRatio === 'number' ? `${aspectRatio}` : aspectRatio
	);

	// Media blur/opacity/scale settle over 400ms as the stage changes.
	const blurTween = new Tween(untrack(() => MEDIA_STATE[status].blur), {
		duration: 400,
		easing: easeOut
	});
	const saturateTween = new Tween(untrack(() => MEDIA_STATE[status].saturate), {
		duration: 400,
		easing: easeOut
	});
	const mediaOpacity = new Tween(untrack(() => MEDIA_STATE[status].opacity), {
		duration: 400,
		easing: easeOut
	});
	const mediaScale = new Tween(untrack(() => MEDIA_STATE[status].scale), {
		duration: 400,
		easing: easeOut
	});
	const overlayOpacity = new Tween(untrack(() => OVERLAY_OPACITY[status]), {
		duration: 400,
		easing: easeOut
	});

	$effect(() => {
		const stage = mediaState;
		const duration = reduce.current ? 0 : 400;
		void blurTween.set(stage.blur, { duration, easing: easeOut });
		void saturateTween.set(stage.saturate, { duration, easing: easeOut });
		void mediaOpacity.set(stage.opacity, { duration, easing: easeOut });
		void mediaScale.set(stage.scale, { duration, easing: easeOut });
		void overlayOpacity.set(OVERLAY_OPACITY[status], {
			duration: reduce.current ? 0 : 400,
			easing: easeOut
		});
	});

	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.96 : 1;
	});
</script>

{#snippet checkMark()}
	<Check aria-hidden="true" class="size-3.5" />
{/snippet}

{#snippet errorMark()}
	<CircleAlert aria-hidden="true" class="size-3.5" />
{/snippet}

{#snippet dotsMark()}
	<span
		aria-hidden="true"
		class="image-generation-dots grid size-3.5 grid-cols-2 place-items-center gap-0.5"
		style={reduce.current ? 'animation: none;' : undefined}
	>
		<span class="size-1 rounded-[1px] bg-current"></span>
		<span class="size-1 rounded-[1px] bg-current opacity-55"></span>
		<span class="size-1 rounded-[1px] bg-current opacity-55"></span>
		<span class="size-1 rounded-[1px] bg-current"></span>
	</span>
{/snippet}

<div
	data-slot="image-generation"
	data-state={status}
	aria-busy={active}
	class={cn('w-full', className)}
>
	<div class={cn('w-full', size === 'compact' && 'mx-auto max-w-52')}>
		<div
			role="img"
			aria-label={resolvedLabel}
			style="aspect-ratio: {aspectStyle};"
			class="relative isolate w-full overflow-hidden rounded-2xl bg-muted"
		>
			<div
				aria-hidden={children ? undefined : true}
				class={cn(
					'absolute inset-0 [&>*]:size-full [&>*]:object-cover [&_img]:size-full [&_img]:object-cover',
					mediaClass
				)}
				style="opacity: {mediaOpacity.current}; transform: scale({reduce.current
					? 1
					: mediaScale.current}); filter: blur({reduce.current
					? 0
					: blurTween.current}px) saturate({reduce.current ? 1 : saturateTween.current});"
			>
				{@render children?.()}
			</div>

			{#if active}
				<div
					class="absolute inset-0"
					in:fadeInOut={{ reduce: reduce.current }}
					out:fadeInOut={{ reduce: reduce.current }}
				>
					<div
						aria-hidden="true"
						class="absolute inset-0 overflow-hidden bg-muted"
						style="opacity: {overlayOpacity.current};"
					>
						<ImageGenerationDither {interactive} reduce={reduce.current} {status} />
					</div>
				</div>
			{/if}

			{#if resolution}
				<span
					class="absolute top-2 right-2 z-10 rounded-full bg-background/75 px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground"
				>
					{resolution}
				</span>
			{/if}
		</div>

		{#if showStatus || prompt}
			<div class="mt-3 text-left">
				{#if showStatus}
					<div
						aria-live="polite"
						class={cn(
							'flex min-h-5 items-center gap-2 text-sm font-medium text-foreground',
							status === 'error' && 'text-destructive',
							statusClass
						)}
					>
						<IconSwap
							id={active ? 'active' : status}
							icon={status === 'complete'
								? checkMark
								: status === 'error'
									? errorMark
									: dotsMark}
						/>
						{#key resolvedStatusText}
							<span in:statusIn={{ reduce: reduce.current }}>
								{resolvedStatusText}
							</span>
						{/key}
					</div>
				{/if}
				{#if prompt}
					<p class="mt-0.5 truncate text-xs text-muted-foreground">
						{t('quotedPrompt', { prompt })}
					</p>
				{/if}
			</div>
		{/if}

		{#if status === 'error' && onRetry}
			<button
				type="button"
				onclick={() => onRetry?.()}
				onpointerdown={() => (pressed = true)}
				onpointerup={() => (pressed = false)}
				onpointerleave={() => (pressed = false)}
				onpointercancel={() => (pressed = false)}
				class="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-medium text-foreground outline-none transition-colors hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring"
				style="transform: scale({pressScale.current});"
			>
				<RotateCcw aria-hidden="true" class="size-4" />
				{t('retry')}
			</button>
		{/if}
	</div>
</div>

<style>
	.image-generation-dots {
		animation: beui-image-generation-dots 2.4s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
	@keyframes beui-image-generation-dots {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.image-generation-dots {
			animation: none;
		}
	}
</style>
