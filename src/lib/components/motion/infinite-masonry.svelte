<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const infiniteMasonryMessages = {
		label: 'Infinite masonry feed',
		emptyTitle: 'No items yet',
		emptyDescription: 'New items will appear here when they become available.',
		loadError: "Couldn't load more",
		retry: 'Try again',
		loadingMore: 'Loading more items'
	};

	export type InfiniteMasonryMessages = typeof infiniteMasonryMessages;

	export type InfiniteMasonryKey = string | number | bigint;

	export interface InfiniteMasonryProps<T> {
		/** The items loaded so far, in feed order. */
		items: readonly T[];
		/** Returns a stable unique key for an item. */
		getItemKey: (item: T, index: number) => InfiniteMasonryKey;
		/** Renders one item's card. */
		renderItem: Snippet<[T, number]>;
		/** Called when the scroll nears the end and more items should load. */
		onLoadMore: () => void | Promise<void>;
		/** Whether more items can load. False shows `endState` after the last item. */
		hasMore: boolean;
		/** Shows loading placeholders at the end while more items load. Default: false */
		loading?: boolean;
		/** Error shown in a card at the end. Pauses loading while set. */
		error?: string | Snippet;
		/** Called from the error card's retry button. The button shows only when set. */
		onRetry?: () => void;
		/** Estimated item height in px before it is measured. Default: 240 */
		estimateSize?: (item: T, index: number) => number;
		/** Renders a loading placeholder card while more items load. */
		renderLoadingItem?: Snippet<[number]>;
		/** Shown when there are no items and nothing more to load. */
		emptyState?: Snippet;
		/** Shown below the last item once `hasMore` is false. */
		endState?: Snippet;
		/** Smallest column width in px before a column is dropped. Default: 208 */
		minColumnWidth?: number;
		/** Most columns to show. Default: 4 */
		maxColumns?: number;
		/** Space between items in px. Default: 12 */
		gap?: number;
		/** Rows to render past the viewport, per column. Default: 4 */
		overscan?: number;
		/** Starts loading when this many items from the end are visible. Default: 3 */
		prefetch?: number;
		/** Fades and slides in items added after the first render. Default: true */
		animateItems?: boolean;
		/** Accessible name for the feed. Default: "Infinite masonry feed" */
		ariaLabel?: string;
		/** Classes merged onto the scroll container. */
		class?: string;
		/** Classes merged onto the inner content element that holds the items. */
		contentClassName?: string;
		/** Classes merged onto each item wrapper, not loading or error cards. */
		itemClassName?: string;
		/** Override any built-in string. */
		labels?: Partial<InfiniteMasonryMessages>;
	}

	type VirtualEntry = {
		index: number;
		key: InfiniteMasonryKey;
		lane: number;
		start: number;
		size: number;
		isTail: boolean;
	};
</script>

<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { AlertCircle, Inbox } from 'lucide-svelte';
	import { easeOut } from '../../easing';
	import { SPRING_PANEL } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		items,
		getItemKey,
		renderItem,
		onLoadMore,
		hasMore,
		loading = false,
		error,
		onRetry,
		estimateSize = () => 240,
		renderLoadingItem,
		emptyState,
		endState,
		minColumnWidth = 208,
		maxColumns = 4,
		gap = 12,
		overscan = 4,
		prefetch = 3,
		animateItems = true,
		ariaLabel,
		class: className,
		contentClassName,
		itemClassName,
		labels
	}: InfiniteMasonryProps<T> = $props();

	const t = useMessages('infiniteMasonry', infiniteMasonryMessages, () => labels);
	const label = $derived(ariaLabel ?? t('label'));
	const reduceMotion = useReducedMotion();

	let scrollEl = $state<HTMLElement | null>(null);
	let contentEl = $state<HTMLDivElement | null>(null);
	let contentWidth = $state(0);
	let columns = $state(1);
	let scrollTop = $state(0);
	let viewportHeight = $state(0);
	let sizesVersion = $state(0);
	const sizes = new Map<InfiniteMasonryKey, number>();
	let loadPending = false;
	const initialItemCount = untrack(() => items.length);

	$effect(() => {
		const element = contentEl;
		if (!element) return;
		const update = () => {
			const width = element.getBoundingClientRect().width;
			const nextColumns = Math.min(
				maxColumns,
				Math.max(1, Math.floor((width + gap) / (minColumnWidth + gap)))
			);
			if (contentWidth !== width) contentWidth = width;
			if (columns !== nextColumns) columns = nextColumns;
		};
		update();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(update);
		observer.observe(element);
		return () => observer.disconnect();
	});

	$effect(() => {
		const element = scrollEl;
		if (!element) return;
		const update = () => {
			viewportHeight = element.clientHeight;
			scrollTop = element.scrollTop;
		};
		update();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(update);
		observer.observe(element);
		return () => observer.disconnect();
	});

	const hasError = $derived(error !== undefined && error !== null);
	const tailCount = $derived(hasError ? 1 : loading ? columns : 0);

	// Masonry lanes: each item joins the shortest lane, with its measured
	// height once known and the estimate before that. This is the lane
	// assignment the React virtualizer performed, computed locally.
	const layout = $derived.by(() => {
		void sizesVersion;
		const count = items.length + tailCount;
		const laneEnds = Array.from({ length: Math.max(1, columns) }, () => 0);
		const entries: VirtualEntry[] = [];
		for (let index = 0; index < count; index++) {
			const isTail = index >= items.length;
			const key: InfiniteMasonryKey = isTail
				? `masonry-tail-${index - items.length}`
				: getItemKey(items[index], index);
			const measured = sizes.get(key);
			const size = Math.max(
				0,
				measured ??
					(isTail
						? 144 + ((index - items.length) % 3) * 36
						: estimateSize(items[index], index))
			);
			let lane = 0;
			for (let candidate = 1; candidate < laneEnds.length; candidate++) {
				if ((laneEnds[candidate] ?? 0) < (laneEnds[lane] ?? 0)) lane = candidate;
			}
			const start = laneEnds[lane] ?? 0;
			entries.push({ index, key, lane, start, size, isTail });
			laneEnds[lane] = start + size + gap;
		}
		const total = entries.length > 0 ? Math.max(...laneEnds) - gap : 0;
		return { entries, total: Math.max(0, total) };
	});

	const viewportEnd = $derived(scrollTop + viewportHeight);
	const lastVisibleIndex = $derived(
		layout.entries.reduce(
			(lastIndex, entry) => (entry.start < viewportEnd ? Math.max(lastIndex, entry.index) : lastIndex),
			-1
		)
	);

	const renderEntries = $derived.by(() => {
		const entries = layout.entries;
		if (entries.length === 0) return entries;
		let minIndex = -1;
		let maxIndex = -1;
		for (const entry of entries) {
			if (entry.start < viewportEnd && entry.start + entry.size > scrollTop) {
				if (minIndex === -1) minIndex = entry.index;
				maxIndex = entry.index;
			}
		}
		if (minIndex === -1) {
			// Nothing intersects yet (before the first measure): show the head of
			// the feed so the first frame is not blank.
			const head = Math.max(1, overscan * columns);
			return entries.slice(0, Math.min(entries.length, head * 2));
		}
		const extra = overscan * columns;
		return entries.slice(
			Math.max(0, minIndex - extra),
			Math.min(entries.length, maxIndex + extra + 1)
		);
	});

	$effect(() => {
		const ready =
			!hasError &&
			!loading &&
			hasMore &&
			!loadPending &&
			lastVisibleIndex >= Math.max(0, items.length - prefetch);
		if (!ready) return;
		untrack(() => {
			loadPending = true;
			void Promise.resolve(onLoadMore()).finally(() => {
				loadPending = false;
			});
		});
	});

	function measureItem(node: HTMLElement, entryParam: VirtualEntry) {
		let entry = entryParam;
		const update = () => {
			const height = node.offsetHeight;
			if (height <= 0) return;
			const previous = sizes.get(entry.key);
			if (previous === undefined || Math.abs(previous - height) > 0.5) {
				sizes.set(entry.key, height);
				sizesVersion++;
			}
		};
		update();
		const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
		observer?.observe(node);
		return {
			update(newEntry: VirtualEntry) {
				entry = newEntry;
				update();
			},
			destroy() {
				observer?.disconnect();
			}
		};
	}

	type RevealMotion = {
		y: Spring<number>;
		opacity: Tween<number>;
		started: boolean;
		shouldReveal: boolean;
		delay: number;
	};
	const revealMotions = new Map<InfiniteMasonryKey, RevealMotion>();
	const revealedKeys = new Set<InfiniteMasonryKey>();
	const panelOpts = {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	};

	function revealMotion(entry: VirtualEntry): RevealMotion {
		let motion = revealMotions.get(entry.key);
		if (!motion) {
			const shouldReveal =
				animateItems &&
				!untrack(() => reduceMotion.current) &&
				entry.index >= initialItemCount &&
				!revealedKeys.has(entry.key);
			revealedKeys.add(entry.key);
			motion = {
				y: new Spring(shouldReveal ? 12 : 0, panelOpts),
				opacity: new Tween(shouldReveal ? 0 : 1, { duration: 200, easing: easeOut }),
				started: false,
				shouldReveal,
				delay: Math.min(entry.lane, 3) * 40
			};
			revealMotions.set(entry.key, motion);
		}
		return motion;
	}

	$effect(() => {
		const entries = renderEntries;
		untrack(() => {
			for (const entry of entries) {
				if (entry.isTail) continue;
				const motion = revealMotion(entry);
				if (motion.started) continue;
				motion.started = true;
				if (!motion.shouldReveal) continue;
				motion.y.target = 0;
				void motion.opacity.set(1, { duration: 200, delay: motion.delay, easing: easeOut });
			}
		});
	});

	const showEmpty = $derived(items.length === 0 && !hasMore && !loading && !hasError);
	const columnWidth = $derived(
		columns > 0 ? Math.max(0, (contentWidth - gap * (columns - 1)) / columns) : 0
	);
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

{#snippet defaultLoadingItem(index: number)}
	<div
		aria-hidden="true"
		class="animate-pulse rounded-2xl border border-border bg-card p-3"
		style="min-height: {144 + (index % 3) * 36}px;"
	>
		<div class="h-3 w-2/3 rounded-full bg-muted"></div>
		<div class="mt-3 h-2 w-full rounded-full bg-muted"></div>
		<div class="mt-2 h-2 w-4/5 rounded-full bg-muted"></div>
	</div>
{/snippet}

{#snippet defaultEmptyState()}
	<div class="flex h-full min-h-64 flex-col items-center justify-center px-6 text-center">
		<Inbox class="size-8 text-muted-foreground" aria-hidden="true" />
		<p class="mt-3 text-sm font-medium text-foreground">{t('emptyTitle')}</p>
		<p class="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
			{t('emptyDescription')}
		</p>
	</div>
{/snippet}

{#if showEmpty}
	<section
		aria-label={label}
		class={cn('w-full overflow-hidden rounded-3xl border border-border bg-background', className)}
	>
		{#if emptyState}
			{@render emptyState()}
		{:else}
			{@render defaultEmptyState()}
		{/if}
	</section>
{:else}
	<section
		bind:this={scrollEl}
		aria-label={label}
		aria-busy={loading}
		onscroll={(event) => {
			scrollTop = event.currentTarget.scrollTop;
			viewportHeight = event.currentTarget.clientHeight;
		}}
		class={cn(
			'contain-[layout_paint] w-full overflow-y-auto overscroll-none rounded-3xl border border-border bg-background p-3 [overflow-anchor:none] [scrollbar-gutter:stable]',
			className
		)}
	>
		<div
			bind:this={contentEl}
			class={cn('relative w-full', contentClassName)}
			style="height: {layout.total}px;"
		>
			{#each renderEntries as entry (entry.key)}
				<div
					use:measureItem={entry}
					data-index={entry.index}
					class={cn('absolute top-0 left-0 will-change-transform', !entry.isTail && itemClassName)}
					style="width: {columnWidth}px; transform: translate3d({entry.lane *
						(columnWidth + gap)}px, {entry.start}px, 0);"
				>
					{#if entry.isTail}
						{#if hasError}
							<div
								class="flex min-h-36 flex-col items-start justify-center rounded-2xl border border-destructive/20 bg-destructive/5 p-4"
							>
								<div class="flex items-center gap-2 text-destructive">
									<AlertCircle class="size-4" aria-hidden="true" />
									<p class="text-sm font-medium">{t('loadError')}</p>
								</div>
								<div class="mt-2 text-xs leading-5 text-muted-foreground">
									{@render nodeOrText(error)}
								</div>
								{#if onRetry}
									<button
										type="button"
										onclick={onRetry}
										class="mt-3 min-h-10 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
									>
										{t('retry')}
									</button>
								{/if}
							</div>
						{:else if renderLoadingItem}
							{@render renderLoadingItem(entry.index - items.length)}
						{:else}
							{@render defaultLoadingItem(entry.index - items.length)}
						{/if}
					{:else}
						{@const item = items[entry.index]}
						{@const reveal = revealMotion(entry)}
						<div style="opacity: {reveal.opacity.current}; transform: translateY({reveal.y.current}px);">
							{@render renderItem(item, entry.index)}
						</div>
					{/if}
				</div>
			{/each}
		</div>

		{#if !hasMore && items.length > 0 && endState}
			<div class="py-4 text-center text-xs text-muted-foreground">{@render endState()}</div>
		{/if}
		<span class="sr-only" aria-live="polite">
			{loading ? t('loadingMore') : ''}
		</span>
	</section>
{/if}
