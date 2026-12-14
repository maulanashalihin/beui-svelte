<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export const messageScrollerMessages = {
		label: 'Conversation',
		jumpToLatest: 'Jump to latest',
		navigationLabel: 'Message navigation',
		preview: 'Message',
		goToUser: 'Go to user message {index} of {total}',
		goToAssistant: 'Go to assistant message {index} of {total}',
		goToMessage: 'Go to conversation message {index} of {total}'
	};

	export type MessageScrollerMessages = typeof messageScrollerMessages;

	export interface MessageScrollerRailItem {
		/** Unique key for the rail entry. */
		id: string;
		/** Title of the preview card and the tick's accessible name. */
		label: string;
		/** Accessible name for the tick when it differs from `label`. */
		ariaLabel?: string;
		/** Muted text under the title in the preview card. */
		description?: string;
	}

	export interface MessageScrollerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Keep streamed output pinned while the reader remains near the end. Default: true */
		followOutput?: boolean;
		/** Distance from the end that still counts as following the output. Default: 56 */
		followThreshold?: number;
		/** Smoothly follow growing content. Default: true */
		smooth?: boolean;
		/** Reports when the reader leaves or returns to the live edge. */
		onFollowChange?: (following: boolean) => void;
		/** Accessible label for the scrollable transcript. */
		label?: string;
		/** Marks the transcript as waiting for more streamed content. */
		busy?: boolean;
		/** Adds a compact rail for navigating between rendered Message rows. */
		navigation?: 'rail';
		/** Shows a button back to the latest message once the reader scrolls up. Default: true */
		jumpButton?: boolean;
		/** Accessible label for the optional message navigation rail. */
		navigationLabel?: string;
		/** Classes merged onto the scrolling viewport. */
		viewportClass?: string;
		/** Classes merged onto the log element that wraps the messages. */
		contentClass?: string;
		/** Classes merged onto the navigation rail, used with `navigation="rail"`. */
		railClass?: string;
		/** The scrolling viewport element itself, for `bind:viewportEl` consumers. */
		viewportEl?: HTMLElement;
		/** Override any built-in string. */
		labels?: Partial<MessageScrollerMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const PREVIEW_TITLE_LENGTH = 56;
	const PREVIEW_DESCRIPTION_LENGTH = 88;

	function truncateMessageText(text: string, limit: number) {
		if (text.length <= limit) return text;
		const excerpt = text.slice(0, limit);
		const boundary = excerpt.lastIndexOf(' ');
		return `${excerpt.slice(0, boundary > limit * 0.65 ? boundary : limit).trim()}…`;
	}

	function getMessageText(message: HTMLElement) {
		const surface =
			message.querySelector<HTMLElement>('[data-slot="message-bubble-content"]') ??
			message.querySelector<HTMLElement>('[data-slot="message-content"]') ??
			message;
		return (surface.textContent ?? '').replace(/\s+/g, ' ').trim();
	}

	function getMessagePreview(message: HTMLElement, emptyLabel: string, assistantResponse?: HTMLElement) {
		const text = getMessageText(message);
		if (!text) {
			return { label: emptyLabel, description: undefined as string | undefined };
		}
		if (text.length <= PREVIEW_TITLE_LENGTH) {
			const responseText = assistantResponse ? getMessageText(assistantResponse) : '';
			return {
				label: text,
				description: responseText
					? truncateMessageText(responseText, PREVIEW_DESCRIPTION_LENGTH)
					: undefined
			};
		}
		const titleExcerpt = text.slice(0, PREVIEW_TITLE_LENGTH);
		const titleBoundary = titleExcerpt.lastIndexOf(' ');
		const titleEnd =
			titleBoundary > PREVIEW_TITLE_LENGTH * 0.65 ? titleBoundary : PREVIEW_TITLE_LENGTH;
		const label = `${text.slice(0, titleEnd).trim()}…`;
		const responseText = assistantResponse
			? getMessageText(assistantResponse)
			: text.slice(titleEnd).trim();
		return {
			label,
			description: responseText
				? truncateMessageText(responseText, PREVIEW_DESCRIPTION_LENGTH)
				: undefined
		};
	}
</script>

<script lang="ts">
	import { ArrowDown } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import { Tween } from 'svelte/motion';
	import Tooltip from '../motion/tooltip/tooltip.svelte';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		followOutput = true,
		followThreshold = 56,
		smooth = true,
		onFollowChange,
		label,
		busy,
		navigation,
		jumpButton = true,
		navigationLabel,
		viewportClass,
		contentClass,
		railClass,
		viewportEl = $bindable(),
		labels,
		class: className,
		children,
		...rest
	}: MessageScrollerProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('messageScroller', messageScrollerMessages, () => labels);

	let contentEl = $state<HTMLDivElement | null>(null);
	let following = true;
	let programmaticScroll = false;
	let scrollTimer: ReturnType<typeof setTimeout> | undefined;
	let frameId: number | undefined;
	let railFrame: number | undefined;

	const railIds = new WeakMap<HTMLElement, string>();
	let railIdCounter = 0;
	const railTargets = new Map<string, HTMLElement>();
	let railItems = $state<MessageScrollerRailItem[]>([]);
	let activeRailId = $state('');
	let railOverflowing = $state(false);
	let hoveredRailId = $state<string | null>(null);
	let focusedRailId = $state<string | null>(null);
	// Mirrors `following` for rendering: the jump button shows while false.
	let atLiveEdge = $state(true);

	// The jump button rises in from the bottom edge and drops back out, faster.
	const jumpProgress = new Tween(0, { duration: 200, easing: easeOut });
	let jumpPresent = $state(false);
	const showJump = $derived(jumpButton && followOutput && !atLiveEdge);

	$effect(() => {
		if (showJump) {
			jumpPresent = true;
			void jumpProgress.set(1, {
				duration: reduce.current ? 0 : 200,
				easing: easeOut
			});
			return;
		}
		if (!jumpPresent) return;
		void jumpProgress.set(0, { duration: 140, easing: easeOut });
		const timer = setTimeout(() => (jumpPresent = false), 140);
		return () => clearTimeout(timer);
	});

	function setFollowing(next: boolean) {
		if (following === next) return;
		following = next;
		atLiveEdge = next;
		onFollowChange?.(next);
	}

	function updateActiveRailItem() {
		if (navigation !== 'rail') return;
		const viewport = viewportEl;
		const targets = [...railTargets.entries()];
		if (!viewport || targets.length === 0) return;

		const viewportRect = viewport.getBoundingClientRect();
		if (viewport.scrollTop <= followThreshold) {
			const firstId = targets[0]?.[0] ?? '';
			if (activeRailId !== firstId) activeRailId = firstId;
			return;
		}

		const distanceFromEnd =
			viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
		if (distanceFromEnd <= followThreshold) {
			const lastId = targets.at(-1)?.[0] ?? '';
			if (activeRailId !== lastId) activeRailId = lastId;
			return;
		}

		const viewportCenter = viewportRect.top + viewportRect.height / 2;
		let nearestId = targets[0]?.[0] ?? '';
		let nearestDistance = Number.POSITIVE_INFINITY;
		for (const [id, element] of targets) {
			const rect = element.getBoundingClientRect();
			const messageCenter = rect.top + rect.height / 2;
			const distance = Math.abs(messageCenter - viewportCenter);
			if (distance < nearestDistance) {
				nearestDistance = distance;
				nearestId = id;
			}
		}
		if (activeRailId !== nearestId) activeRailId = nearestId;
	}

	function syncRailItems() {
		if (navigation !== 'rail') return;
		const content = contentEl;
		const viewport = viewportEl;
		if (!content || !viewport) return;

		const messages = Array.from(content.querySelectorAll<HTMLElement>('[data-slot="message"]'));
		const targets = new Map<string, HTMLElement>();
		const nextItems = messages.map((message, index) => {
			let id = railIds.get(message);
			if (!id) {
				railIdCounter += 1;
				id = `message-rail-${railIdCounter}`;
				railIds.set(message, id);
			}
			targets.set(id, message);
			const sender = message.dataset.from ?? 'conversation';
			const assistantResponse =
				sender === 'user'
					? messages
							.slice(index + 1)
							.find((candidate) => candidate.dataset.from === 'assistant')
					: undefined;
			const preview = getMessagePreview(message, t('preview'), assistantResponse);
			return {
				id,
				label: preview.label,
				description: preview.description,
				ariaLabel: t(
					sender === 'user'
						? 'goToUser'
						: sender === 'assistant'
							? 'goToAssistant'
							: 'goToMessage',
					{ index: index + 1, total: messages.length }
				)
			};
		});

		railTargets.clear();
		for (const [id, el] of targets) railTargets.set(id, el);
		const unchanged =
			railItems.length === nextItems.length &&
			railItems.every(
				(item, index) =>
					item.id === nextItems[index]?.id &&
					item.label === nextItems[index]?.label &&
					item.description === nextItems[index]?.description &&
					item.ariaLabel === nextItems[index]?.ariaLabel
			);
		if (!unchanged) railItems = nextItems;
		railOverflowing =
			viewport.scrollHeight > viewport.clientHeight + 1 && messages.length > 1;
	}

	function scheduleRailSync() {
		if (navigation !== 'rail') return;
		if (railFrame) cancelAnimationFrame(railFrame);
		railFrame = requestAnimationFrame(() => {
			syncRailItems();
			updateActiveRailItem();
		});
	}

	// A scroll this component started must not read as the reader scrolling
	// away. A smooth scroll can outlast any fixed guess, so the flag clears on
	// `scrollend`; the timer is the fallback where that event doesn't exist.
	function releaseAfterScroll(viewport: HTMLElement, behavior: ScrollBehavior) {
		if (scrollTimer) clearTimeout(scrollTimer);
		const release = () => {
			programmaticScroll = false;
			viewport.removeEventListener('scrollend', release);
			if (scrollTimer) clearTimeout(scrollTimer);
		};
		if (behavior !== 'smooth') {
			scrollTimer = setTimeout(release, 0);
			return;
		}
		const hasScrollEnd = 'onscrollend' in window;
		if (hasScrollEnd) viewport.addEventListener('scrollend', release);
		scrollTimer = setTimeout(release, hasScrollEnd ? 1200 : 320);
	}

	function scrollToEnd(behavior: ScrollBehavior) {
		const viewport = viewportEl;
		if (!viewport) return;
		programmaticScroll = true;
		if (typeof viewport.scrollTo === 'function') {
			viewport.scrollTo({ top: viewport.scrollHeight, behavior });
		} else {
			viewport.scrollTop = viewport.scrollHeight;
		}
		releaseAfterScroll(viewport, behavior);
	}

	function handleScroll() {
		const viewport = viewportEl;
		if (!viewport || programmaticScroll) return;
		const distance =
			viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
		setFollowing(distance <= followThreshold);
		updateActiveRailItem();
	}

	function leaveLiveEdge() {
		programmaticScroll = false;
	}

	$effect(() => {
		following = followOutput;
		atLiveEdge = followOutput;
		if (!followOutput) return;
		frameId = requestAnimationFrame(() => scrollToEnd('auto'));
		return () => {
			if (frameId) cancelAnimationFrame(frameId);
		};
	});

	$effect(() => {
		const content = contentEl;
		if (!content || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(() => {
			scheduleRailSync();
			if (!followOutput || !following) return;
			scrollToEnd(reduce.current || !smooth ? 'auto' : 'smooth');
		});
		observer.observe(content);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (navigation !== 'rail') {
			railTargets.clear();
			railItems = [];
			railOverflowing = false;
			return;
		}
		const content = contentEl;
		const viewport = viewportEl;
		if (!content || !viewport) return;

		scheduleRailSync();
		const mutationObserver =
			typeof MutationObserver === 'undefined' ? null : new MutationObserver(scheduleRailSync);
		mutationObserver?.observe(content, {
			childList: true,
			characterData: true,
			subtree: true
		});
		const resizeObserver =
			typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleRailSync);
		resizeObserver?.observe(content);
		resizeObserver?.observe(viewport);
		return () => {
			mutationObserver?.disconnect();
			resizeObserver?.disconnect();
		};
	});

	onDestroy(() => {
		if (scrollTimer) clearTimeout(scrollTimer);
		if (frameId) cancelAnimationFrame(frameId);
		if (railFrame) cancelAnimationFrame(railFrame);
	});

	function scrollToRailItem(item: MessageScrollerRailItem) {
		const viewport = viewportEl;
		const target = railTargets.get(item.id);
		if (!viewport || !target) return;

		const lastItem = railItems.at(-1)?.id === item.id;
		activeRailId = item.id;
		if (lastItem) {
			setFollowing(true);
			scrollToEnd(reduce.current || !smooth ? 'auto' : 'smooth');
			return;
		}

		setFollowing(false);
		programmaticScroll = true;
		const viewportRect = viewport.getBoundingClientRect();
		const targetRect = target.getBoundingClientRect();
		const top =
			viewport.scrollTop +
			targetRect.top -
			viewportRect.top -
			(viewport.clientHeight - targetRect.height) / 2;
		const behavior: ScrollBehavior = reduce.current || !smooth ? 'auto' : 'smooth';
		if (typeof viewport.scrollTo === 'function') {
			viewport.scrollTo({ top, behavior });
		} else {
			viewport.scrollTop = top;
		}
		releaseAfterScroll(viewport, behavior);
	}

	function jumpToLatest() {
		setFollowing(true);
		scrollToEnd(reduce.current || !smooth ? 'auto' : 'smooth');
	}

	const displayedRailId = $derived(hoveredRailId ?? focusedRailId ?? '');
	const railwayItems = $derived(railOverflowing ? railItems : []);
	const tickScale = (index: number) => {
		const displayedIndex = railwayItems.findIndex((item) => item.id === displayedRailId);
		if (displayedIndex < 0) return index === railwayItems.findIndex((i) => i.id === activeRailId) ? 1 : 0.25;
		const distance = Math.abs(index - displayedIndex);
		return distance === 0 ? 1 : distance === 1 ? 0.68 : distance === 2 ? 0.44 : 0.25;
	};
</script>

{#snippet viewport()}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<section
		bind:this={viewportEl}
		aria-label={label ?? t('label')}
		onscroll={handleScroll}
		onwheel={leaveLiveEdge}
		ontouchstart={leaveLiveEdge}
		onkeydown={(event) => {
			if (['ArrowUp', 'PageUp', 'Home'].includes(event.key)) leaveLiveEdge();
		}}
		class={cn(
			'h-full overflow-y-auto overscroll-contain outline-none [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
			navigation === 'rail'
				? '[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
				: '[scrollbar-gutter:stable]',
			viewportClass,
			navigation === 'rail' && railOverflowing && 'pr-10'
		)}
	>
		<div
			bind:this={contentEl}
			role="log"
			aria-live="polite"
			aria-relevant="additions text"
			aria-busy={busy}
			class={contentClass}
		>
			{@render children?.()}
		</div>
	</section>
{/snippet}

{#snippet jumpTip()}
	{t('jumpToLatest')}
{/snippet}

<div data-slot="message-scroller" {...rest} class={cn('relative min-h-0', className)}>
	{#if navigation === 'rail'}
		<div class="isolate relative flex h-full min-h-0 w-full overflow-visible">
			<div class="min-h-0 min-w-0 flex-1">
				{@render viewport()}
			</div>
			<nav
				aria-label={navigationLabel ?? t('navigationLabel')}
				onpointerleave={() => (hoveredRailId = null)}
				style="grid-template-rows: repeat({railwayItems.length}, 14px);"
				class={cn(
					'absolute inset-y-3 right-1 z-10 grid w-7 content-center py-1 [&_[data-slot=preview-rail-item]]:w-7 [&_[data-slot=preview-rail-item]]:justify-end [&_[data-slot=preview-rail-tick]]:h-px [&_[data-slot=preview-rail-tick]]:w-4 [&_[data-slot=preview-rail-tick]]:origin-right',
					railOverflowing
						? 'pointer-events-auto opacity-100'
						: 'pointer-events-none opacity-0',
					railClass
				)}
			>
				{#each railwayItems as item, index (item.id)}
					<button
						type="button"
						data-slot="preview-rail-item"
						aria-label={item.ariaLabel ?? item.label}
						aria-current={item.id === activeRailId ? 'location' : undefined}
						style="height: 14px;"
						class="relative flex items-center text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
						onpointerenter={(event) => {
							if (event.pointerType !== 'touch') hoveredRailId = item.id;
						}}
						onfocus={(event) => {
							if (event.currentTarget.matches(':focus-visible')) focusedRailId = item.id;
						}}
						onblur={() => (focusedRailId = null)}
						onclick={() => scrollToRailItem(item)}
					>
						<span
							data-slot="preview-rail-tick"
							aria-hidden="true"
							class="block h-px w-4 origin-right bg-current {displayedRailId === item.id ||
							(!displayedRailId && item.id === activeRailId)
								? 'text-foreground'
								: ''}"
							style="transform: scaleX({reduce.current ? 1 : tickScale(index)}); transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);"
						></span>
					</button>
				{/each}
			</nav>
			{#if displayedRailId}
				{@const displayedItem = railwayItems.find((item) => item.id === displayedRailId)}
				{@const displayedIndex = railwayItems.findIndex((item) => item.id === displayedRailId)}
				{#if displayedItem}
					<div
						aria-hidden="true"
						style="top: {railwayItems.length
							? ((displayedIndex + 0.5) / railwayItems.length) * 100
							: 50}%; transform: translateY(-50%);"
						class="pointer-events-none absolute right-8 left-3 z-50"
					>
						<div class="mr-1 ml-auto w-64 max-w-full">
							<div
								data-slot="preview-rail-card"
								class="h-20 overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-sm"
							>
								<p
									data-slot="preview-rail-title"
									class="line-clamp-1 text-xs leading-4 font-medium text-card-foreground"
								>
									{displayedItem.label}
								</p>
								{#if displayedItem.description}
									<div
										data-slot="preview-rail-description"
										class="mt-1 line-clamp-2 text-xs leading-4 text-muted-foreground"
									>
										{displayedItem.description}
									</div>
								{/if}
							</div>
						</div>
					</div>
				{/if}
			{/if}
		</div>
	{:else}
		{@render viewport()}
	{/if}
	<!-- Back to the live edge, once the reader has scrolled away from it. -->
	{#if jumpPresent}
		<div
			class="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center"
			style="opacity: {jumpProgress.current}; transform: translateY({reduce.current
				? 0
				: 8 * (1 - jumpProgress.current)}px) scale({reduce.current
				? 1
				: 0.95 + 0.05 * jumpProgress.current});"
		>
			<Tooltip content={jumpTip} side="top">
				<button
					type="button"
					onclick={jumpToLatest}
					aria-label={t('jumpToLatest')}
					class="pointer-events-auto inline-flex size-8 items-center justify-center rounded-full border border-(--color-border-strong) bg-card text-muted-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)] outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
				>
					<ArrowDown aria-hidden="true" class="size-4" />
				</button>
			</Tooltip>
		</div>
	{/if}
</div>
