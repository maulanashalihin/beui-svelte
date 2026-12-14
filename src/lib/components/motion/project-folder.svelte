<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';

	export type ProjectFolderPreview = {
		/** Unique key for the card, which links it between the folder and the overlay. */
		id: string;
		/** What the card shows, such as an image or file thumbnail. */
		content: Snippet;
	};

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const projectFolderMessages = {
		description: 'Updated recently',
		countOne: '{count} file',
		countOther: '{count} files',
		closeOverlay: 'Close file overlay',
		close: 'Close {title}'
	};

	export type ProjectFolderMessages = typeof projectFolderMessages;

	export interface ProjectFolderProps {
		/** Folder name shown on the front and in the overlay header. */
		title: string;
		/** Secondary text beside the count. Default: "Updated recently" */
		description?: string;
		/** Cards that fan out of the folder and fill the overlay. Only the first 5 show. */
		previews?: ProjectFolderPreview[];
		/** Number shown in the count text. Default: the number of previews */
		count?: number;
		/**
		 * Singular noun for the count, e.g. `"file"`. Pluralized the English way by
		 * appending `s` (`3 files`), so only pass it for English copy. Leave it
		 * unset to use the localizable `countOne`/`countOther` messages.
		 */
		itemLabel?: string;
		/** Whether the lid tilts and previews fan out (`bind:open` for controlled use). */
		open?: boolean;
		/** Whether the folder starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state on hover, focus, click or close. */
		onOpenChange?: (open: boolean) => void;
		/** Whether the full-screen previews overlay is shown (`bind:expanded` for controlled use). */
		expanded?: boolean;
		/** Whether the overlay starts shown when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the new state when the overlay opens or closes. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Called when the folder is clicked, after it starts opening. */
		onClick?: () => void;
		/** Blocks hover, click and the overlay, and dims the folder. Default: false */
		disabled?: boolean;
		/** Accessible name for the folder button. */
		ariaLabel?: string;
		/** Override any built-in string. `{count}` fills `countOne`/`countOther`; `{title}` fills `close`. */
		labels?: Partial<ProjectFolderMessages>;
		/** Classes merged onto the folder button. */
		class?: string;
	}

	const MAX_PREVIEWS = 5;
	// How long the retrace is given before the overlay unmounts and focus goes
	// home; the layout spring settles inside this window.
	const CLOSE_MS = 450;

	function getPreviewTransform(index: number, count: number) {
		const offset = index - (count - 1) / 2;
		const distance = Math.abs(offset);
		const centerLift = Math.max(0, 2 - distance) * 8;

		return {
			x: offset * 44,
			y: 8 - centerLift,
			rotate: offset * 6,
			scale: distance === 0 ? 1.04 : distance === 1 ? 0.95 : 0.88,
			opacity: distance === 0 ? 1 : distance === 1 ? 0.78 : 0.58,
			zIndex: 10 - distance
		};
	}

	function previewCard(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 380,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t};`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 10}px) scale(${0.92 + 0.08 * t});`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { Spring } from 'svelte/motion';
	import { X } from 'lucide-svelte';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../ease';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';

	let {
		title,
		description: descriptionProp,
		previews = [],
		count: countProp,
		itemLabel,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		onClick,
		disabled = false,
		ariaLabel,
		labels,
		class: className
	}: ProjectFolderProps = $props();

	const t = useMessages('projectFolder', projectFolderMessages, () => labels);
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();

	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const dialogTitleId = `beui-project-folder-${uid}-title`;

	let hovered = false;
	let focused = false;
	let restoringFocus = false;
	let folderButtonEl = $state<HTMLButtonElement | null>(null);
	let closeButtonEl = $state<HTMLButtonElement | null>(null);
	let dialogEl = $state<HTMLDivElement | null>(null);
	let mounted = $state(false);

	let internalOpen = $state(untrack(() => defaultOpen));
	let internalExpanded = $state(untrack(() => defaultExpanded));
	let isClosing = $state(false);

	const isExpanded = $derived(expandedProp === undefined ? internalExpanded : expandedProp);
	const isOpen = $derived((openProp === undefined ? internalOpen : openProp) || isExpanded);
	const previewItems = $derived(previews.slice(0, MAX_PREVIEWS));
	const resolvedCount = $derived(countProp ?? previews.length);
	const description = $derived(descriptionProp ?? t('description'));
	const countText = $derived(
		itemLabel !== undefined
			? `${resolvedCount} ${itemLabel}${resolvedCount === 1 ? '' : 's'}`
			: t(resolvedCount === 1 ? 'countOne' : 'countOther', { count: resolvedCount })
	);

	function setOpen(next: boolean) {
		if (disabled) return;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	function setExpanded(next: boolean) {
		if (disabled || previewItems.length === 0) return;
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	function finishClose() {
		isClosing = false;
		restoringFocus = true;
		requestAnimationFrame(() => folderButtonEl?.focus());
	}

	function closeOverlay() {
		isClosing = true;
		setOpen(false);
		setExpanded(false);
	}

	$effect(() => {
		mounted = true;
	});

	useFocusTrap(
		() => isExpanded && mounted,
		() => dialogEl,
		{ onEscape: () => closeOverlay() }
	);
	useScrollLock(() => isExpanded);

	$effect(() => {
		if (!isExpanded) return;
		const focusFrame = requestAnimationFrame(() => closeButtonEl?.focus());
		return () => cancelAnimationFrame(focusFrame);
	});

	$effect(() => {
		if (!isClosing || isExpanded) return;
		const timer = setTimeout(finishClose, reduce.current ? 0 : CLOSE_MS);
		return () => clearTimeout(timer);
	});

	const springOpts = (token: { stiffness: number; damping: number; mass: number }) => ({
		stiffness: token.stiffness / token.mass,
		damping: token.damping / token.mass
	});
	const layoutOpts = springOpts(SPRING_LAYOUT);

	const backRotate = new Spring(0, layoutOpts);
	const frontRotate = new Spring(0, layoutOpts);
	const pressScale = new Spring(1, springOpts(SPRING_PRESS));

	type PreviewMotion = {
		x: Spring<number>;
		y: Spring<number>;
		rotate: Spring<number>;
		scale: Spring<number>;
		opacity: Spring<number>;
	};
	const previewMotions = new Map<string, PreviewMotion>();

	function previewMotion(id: string, index: number, count: number): PreviewMotion {
		let motion = previewMotions.get(id);
		if (!motion) {
			const pose = getPreviewTransform(index, count);
			motion = {
				x: new Spring(pose.x, layoutOpts),
				y: new Spring(pose.y, layoutOpts),
				rotate: new Spring(pose.rotate, layoutOpts),
				scale: new Spring(pose.scale, layoutOpts),
				opacity: new Spring(pose.opacity, layoutOpts)
			};
			previewMotions.set(id, motion);
		}
		return motion;
	}

	$effect(() => {
		const currentPreviews = previewItems;
		const openNow = isOpen;
		const reducedNow = reduce.current;
		untrack(() => {
			backRotate.target = reducedNow ? 0 : openNow ? 15 : 0;
			frontRotate.target = reducedNow ? 0 : openNow ? -25 : 0;
			if (reducedNow) {
				void backRotate.set(0, { instant: true });
				void frontRotate.set(0, { instant: true });
			}
			currentPreviews.forEach((preview, index) => {
				const motion = previewMotion(preview.id, index, currentPreviews.length);
				const opened = getPreviewTransform(index, currentPreviews.length);
				const target =
					openNow && !reducedNow
						? {
								x: opened.x * 1.4,
								y: opened.y - 8,
								rotate: opened.rotate * 1.3,
								scale: opened.scale * 1.02,
								opacity: Math.min(1, opened.opacity + 0.18)
							}
						: {
								x: opened.x,
								y: opened.y,
								rotate: opened.rotate,
								scale: opened.scale,
								opacity: opened.opacity
							};
				if (reducedNow) {
					void motion.x.set(target.x, { instant: true });
					void motion.y.set(target.y, { instant: true });
					void motion.rotate.set(target.rotate, { instant: true });
					void motion.scale.set(target.scale, { instant: true });
					void motion.opacity.set(target.opacity, { instant: true });
				} else {
					motion.x.target = target.x;
					motion.y.target = target.y;
					motion.rotate.target = target.rotate;
					motion.scale.target = target.scale;
					motion.opacity.target = target.opacity;
				}
			});
		});
	});

	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current && !disabled ? 0.98 : 1;
	});

	function handleFolderClick() {
		isClosing = false;
		setExpanded(true);
		setOpen(true);
		onClick?.();
	}
</script>

<button
	bind:this={folderButtonEl}
	type="button"
	disabled={disabled}
	aria-label={ariaLabel}
	aria-haspopup="dialog"
	aria-expanded={isExpanded}
	data-open={isOpen ? 'true' : 'false'}
	data-expanded={isExpanded ? 'true' : 'false'}
	tabindex={isExpanded ? -1 : undefined}
	onpointerenter={() => {
		if (!canHover.current) return;
		hovered = true;
		setOpen(true);
	}}
	onpointerleave={() => {
		if (!canHover.current) return;
		hovered = false;
		if (!isExpanded && !isClosing) setOpen(focused);
	}}
	onfocus={() => {
		if (restoringFocus) {
			restoringFocus = false;
			focused = false;
			return;
		}
		focused = true;
		setOpen(true);
	}}
	onblur={() => {
		focused = false;
		if (!isExpanded && !isClosing) setOpen(hovered);
	}}
	onclick={handleFolderClick}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
	style="transform: scale({pressScale.current});"
	class={cn(
		'relative block h-56 w-72 select-none rounded-2xl text-left outline-none [perspective:1200px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
		className
	)}
>
	<span
		aria-hidden="true"
		style="transform: rotateX({backRotate.current}deg);"
		class="absolute inset-0 rounded-2xl border border-foreground/10 bg-background/25 backdrop-blur-xl [transform-origin:center_bottom]"
	></span>

	<span aria-hidden="true" class="pointer-events-none absolute inset-0">
		<span class="absolute top-0 left-1/2 block h-0 w-0">
			{#if !isExpanded}
				{#each previewItems as preview, index (preview.id)}
					{@const motion = previewMotion(preview.id, index, previewItems.length)}
					{@const pose = getPreviewTransform(index, previewItems.length)}
					<span
						style="z-index: {pose.zIndex}; opacity: {motion.opacity.current}; transform: translate({motion.x.current}px, {motion.y.current}px) rotate({motion.rotate.current}deg) scale({motion.scale.current});"
						class="absolute top-0 left-0 -ml-12 block h-40 w-24 overflow-hidden rounded-lg border border-foreground/10 bg-background/45 backdrop-blur-lg"
					>
						{@render preview.content()}
					</span>
				{/each}
			{/if}
		</span>
	</span>

	<span
		style="transform: rotateX({frontRotate.current}deg);"
		class="absolute inset-x-0 bottom-0 z-20 overflow-hidden rounded-2xl border border-foreground/10 bg-background/60 backdrop-blur-2xl [backface-visibility:hidden] [transform-origin:center_bottom]"
	>
		<span class="flex h-16 items-center px-4">
			<span class="line-clamp-2 text-xl leading-tight font-medium text-foreground">{title}</span>
		</span>
		<span class="flex h-12 items-center justify-between gap-3 border-t border-foreground/10 px-4">
			<span class="shrink-0 text-sm font-medium text-foreground/70">{countText}</span>
			<span class="truncate text-sm text-muted-foreground">{description}</span>
		</span>
	</span>
</button>

{#if isExpanded || isClosing}
	<!-- The chrome is two siblings: a backdrop spanning the viewport edges that
		paints the scrim, and a transparent dialog inset off every edge that lays
		out and scrolls the panel. The backdrop cannot nest inside that scroll box -
		WebKit resolves a `position: fixed` descendant of an accelerated overflow
		scroller against the scroller, not the viewport, so the insets would go
		unscrimmed on a phone. The scroll box takes no pointer events and the panel
		takes them back, so gutter presses still close the overlay. -->
	<div use:portal class="contents">
		{#if isExpanded}
			<button
				type="button"
				tabindex={-1}
				aria-label={t('closeOverlay')}
				onclick={closeOverlay}
				in:fade={{ duration: reduce.current ? 0 : 180 }}
				out:fade={{ duration: reduce.current ? 0 : 180 }}
				class={cn(
					'fixed inset-0 z-50 cursor-default bg-background/80 backdrop-blur-xl',
					isClosing && 'pointer-events-none'
				)}
			></button>
		{/if}

		<div
			bind:this={dialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby={dialogTitleId}
			aria-hidden={isExpanded ? undefined : 'true'}
			inert={!isExpanded}
			class="pointer-events-none fixed inset-x-6 inset-y-8 z-50 flex items-start justify-center overflow-y-auto sm:items-center"
		>
			<!-- 61rem, not `max-w-5xl`: the cap is on a padding-free box, so it has to
				be the 64rem border box less the 3rem the gutters take. -->
			<div class={cn('pointer-events-auto relative z-10 w-full max-w-[61rem]', isClosing && 'pointer-events-none')}>
				{#if isExpanded}
					<div
						in:fly={{ y: reduce.current ? 0 : 8, duration: reduce.current ? 0 : 180 }}
						out:fly={{ y: reduce.current ? 0 : -8, duration: reduce.current ? 0 : 180 }}
						class="mb-6 flex items-center justify-between gap-4"
					>
						<div>
							<h2 id={dialogTitleId} class="text-xl font-medium text-foreground">{title}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{countText}</p>
						</div>
						<button
							bind:this={closeButtonEl}
							type="button"
							onclick={closeOverlay}
							aria-label={t('close', { title })}
							class="flex size-10 items-center justify-center rounded-full border border-foreground/10 bg-background/50 text-muted-foreground backdrop-blur-xl transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						>
							<X class="size-4" aria-hidden="true" />
						</button>
					</div>
				{/if}

				<div class="grid grid-cols-2 place-items-center gap-3 sm:grid-cols-3 lg:grid-cols-5">
					{#if isExpanded}
						{#each previewItems as preview (preview.id)}
							<div
								in:previewCard={{ reduce: reduce.current }}
								out:previewCard={{ reduce: reduce.current }}
								class="aspect-[3/4] w-full max-w-40 overflow-hidden rounded-xl border border-foreground/10 bg-background/50 backdrop-blur-xl"
							>
								{@render preview.content()}
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
