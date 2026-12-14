<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const paginationMessages = {
		label: 'Pagination',
		previous: 'Previous page',
		next: 'Next page',
		back: 'Back {count} pages',
		forward: 'Forward {count} pages',
		page: 'Page {page}'
	};

	export type PaginationMessages = typeof paginationMessages;

	export type PaginationItem = number | 'ellipsis-start' | 'ellipsis-end';

	/**
	 * The pages to show: `boundaries` pages at each end, `siblings` either side
	 * of the current page, and an ellipsis for every gap of two or more pages.
	 * The result keeps one length while the current page moves, so the row
	 * never changes width as you page through.
	 */
	export function paginationRange(
		page: number,
		totalPages: number,
		siblings = 1,
		boundaries = 1
	): PaginationItem[] {
		const range = (start: number, end: number) =>
			Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
		// Boundaries, siblings, the current page and two ellipses.
		const slots = boundaries * 2 + siblings * 2 + 3;
		if (totalPages <= slots) return range(1, totalPages);

		const left = Math.max(page - siblings, boundaries);
		const right = Math.min(page + siblings, totalPages - boundaries);
		const showStart = left > boundaries + 2;
		const showEnd = right < totalPages - (boundaries + 1);

		if (!showStart && showEnd) {
			return [
				...range(1, siblings * 2 + boundaries + 2),
				'ellipsis-end',
				...range(totalPages - boundaries + 1, totalPages)
			];
		}
		if (showStart && !showEnd) {
			return [
				...range(1, boundaries),
				'ellipsis-start',
				...range(totalPages - (boundaries + 1 + siblings * 2), totalPages)
			];
		}
		return [
			...range(1, boundaries),
			'ellipsis-start',
			...range(left, right),
			'ellipsis-end',
			...range(totalPages - boundaries + 1, totalPages)
		];
	}

	export interface PaginationProps extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Number of pages, starting from 1. */
		totalPages: number;
		/** The current page, 1-based (`bind:page`). */
		page?: number;
		/** The initial page when uncontrolled. Default: 1 */
		defaultPage?: number;
		/** Called with the new page number when a control is pressed. */
		onPageChange?: (page: number) => void;
		/** Pages shown either side of the current one. */
		siblings?: number;
		/** Pages always shown at each end. */
		boundaries?: number;
		/** Pages an ellipsis jumps when pressed. Default: 5 */
		jump?: number;
		/**
		 * Render pages as links. Each control still calls `onPageChange`, so a
		 * client router can update state while the href keeps the page shareable.
		 * (`renderLink` from the React API has no Svelte equivalent and is omitted.)
		 */
		getHref?: (page: number) => string;
		/** Override any built-in string. `{count}` fills `back`/`forward`, `{page}` fills `page`. */
		labels?: Partial<PaginationMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const CONTROL =
		'relative inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm tabular-nums sm:h-9 sm:min-w-9 outline-none transition-[color,background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.94] motion-reduce:active:scale-100';

	function itemTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 120 : 160,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${0.8 + 0.2 * t});`
		};
	}
</script>

<script lang="ts">
	import { ChevronsLeft, ChevronsRight, ChevronLeft, ChevronRight } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		totalPages,
		page: pageProp = $bindable(),
		defaultPage = 1,
		onPageChange,
		siblings = 1,
		boundaries = 1,
		jump = 5,
		getHref,
		labels,
		class: className,
		'aria-label': ariaLabel,
		...rest
	}: PaginationProps = $props();

	const t = useMessages('pagination', paginationMessages, () => labels);
	const reduce = useReducedMotion();
	const total = $derived(Math.max(1, Math.floor(totalPages)));
	const clampPage = (value: number) =>
		Math.min(Math.max(1, Math.floor(totalPages)), Math.max(1, Math.round(value)));
	let internal = $state(untrack(() => clampPage(defaultPage)));
	const current = $derived(clampPage(pageProp === undefined ? internal : pageProp));

	function go(next: number) {
		const target = clampPage(next);
		if (target === current) return;
		if (pageProp === undefined) internal = target;
		else pageProp = target;
		onPageChange?.(target);
	}

	const items = $derived(paginationRange(current, total, siblings, boundaries));

	// Shared current-page pill, spring-glided between page buttons.
	let listEl = $state<HTMLUListElement | null>(null);
	const hlOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlX = new Spring(0, hlOpts);
	const hlW = new Spring(0, hlOpts);
	const hlH = new Spring(0, hlOpts);
	let hlReady = $state(false);

	$effect(() => {
		const list = listEl;
		if (!list) return;
		const measure = () => {
			const btn = list.querySelector<HTMLElement>(`[data-pagination-page="${current}"]`);
			if (!btn) return;
			const lr = list.getBoundingClientRect();
			const br = btn.getBoundingClientRect();
			const tx = br.left - lr.left + list.scrollLeft;
			if (!hlReady || reduce.current) {
				void hlX.set(tx, { instant: true });
				void hlW.set(br.width, { instant: true });
				void hlH.set(br.height, { instant: true });
			} else {
				hlX.target = tx;
				hlW.target = br.width;
				hlH.target = br.height;
			}
			hlReady = true;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(list);
		return () => observer.disconnect();
	});
</script>

{#snippet controlButton(
	target: number,
	opts: { label: string; isCurrent?: boolean; disabled?: boolean; cls?: string; content: import('svelte').Snippet }
)}
	{#if getHref && !opts.disabled}
		<a
			href={getHref(target)}
			aria-label={opts.label}
			aria-current={opts.isCurrent ? 'page' : undefined}
			onclick={(e) => {
				if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
				go(target);
			}}
			data-pagination-page={opts.isCurrent ? target : undefined}
			class={cn(CONTROL, opts.cls)}
		>
			{@render opts.content()}
		</a>
	{:else}
		<button
			type="button"
			disabled={opts.disabled}
			aria-label={opts.label}
			aria-current={opts.isCurrent ? 'page' : undefined}
			onclick={() => go(target)}
			data-pagination-page={opts.isCurrent ? current : undefined}
			class={cn(CONTROL, opts.cls)}
		>
			{@render opts.content()}
		</button>
	{/if}
{/snippet}

<nav {...rest} aria-label={ariaLabel ?? t('label')} class={cn('flex', className)}>
	<ul bind:this={listEl} class="relative flex items-center gap-0.5 sm:gap-1">
		{#if hlReady}
			<span
				aria-hidden="true"
				class="pointer-events-none absolute top-0 left-0 rounded-full bg-primary"
				style="width: {hlW.current}px; height: {hlH.current}px; transform: translateX({hlX.current}px);"
			></span>
		{/if}
		<li>
			{#snippet prevIcon()}<ChevronLeft aria-hidden="true" class="size-4" />{/snippet}
			{@render controlButton(current - 1, {
				label: t('previous'),
				disabled: current === 1,
				cls: 'text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-40',
				content: prevIcon
			})}
		</li>
		{#each items as item (item)}
			{#if typeof item !== 'number'}
				{@const back = item === 'ellipsis-start'}
				<li in:itemTransition={{ reduce: reduce.current }} out:itemTransition={{ reduce: reduce.current }}>
					{#snippet ellipsisContent()}
						<span
							aria-hidden="true"
							class="transition-[opacity,transform] duration-150 ease-out group-hover:scale-75 group-hover:opacity-0 group-focus-visible:scale-75 group-focus-visible:opacity-0 motion-reduce:transform-none"
						>
							…
						</span>
						{#if back}
							<ChevronsLeft
								aria-hidden="true"
								class="absolute size-4 scale-75 opacity-0 transition-[opacity,transform] duration-150 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 motion-reduce:transform-none"
							/>
						{:else}
							<ChevronsRight
								aria-hidden="true"
								class="absolute size-4 scale-75 opacity-0 transition-[opacity,transform] duration-150 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 motion-reduce:transform-none"
							/>
						{/if}
					{/snippet}
					{@render controlButton(current + (back ? -jump : jump), {
						label: t(back ? 'back' : 'forward', { count: jump }),
						cls: 'group text-muted-foreground hover:text-foreground',
						content: ellipsisContent
					})}
				</li>
			{:else}
				{@const isCurrent = item === current}
				<li in:itemTransition={{ reduce: reduce.current }} out:itemTransition={{ reduce: reduce.current }}>
					{#snippet pageContent()}
						<span class="relative">{item}</span>
					{/snippet}
					{@render controlButton(item, {
						label: t('page', { page: item }),
						isCurrent,
						cls: isCurrent
							? 'font-medium text-primary-foreground'
							: 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
						content: pageContent
					})}
				</li>
			{/if}
		{/each}
		<li>
			{#snippet nextIcon()}<ChevronRight aria-hidden="true" class="size-4" />{/snippet}
			{@render controlButton(current + 1, {
				label: t('next'),
				disabled: current === total,
				cls: 'text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-40',
				content: nextIcon
			})}
		</li>
	</ul>
</nav>
