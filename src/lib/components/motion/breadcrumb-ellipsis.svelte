<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface BreadcrumbEllipsisProps {
		/** Hidden BreadcrumbItems, in path order. */
		children?: Snippet;
		/** Classes merged onto the wrapper around the ellipsis button. */
		class?: string;
		/** Accessible name for the ellipsis button. Default: "Show hidden paths" */
		label?: string;
	}
</script>

<script lang="ts">
	import { Ellipsis } from 'lucide-svelte';
	import { getContext, onDestroy } from 'svelte';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import {
		BREADCRUMB_KEY,
		breadcrumbMessages,
		type BreadcrumbContextValue
	} from './breadcrumb.svelte';
	import MorphPopover from './popover-morph.svelte';
	import MorphPopoverContent from './popover-morph-content.svelte';
	import MorphPopoverTrigger from './popover-morph-trigger.svelte';

	let { children, class: className, label }: BreadcrumbEllipsisProps = $props();

	const bcCtx = getContext<BreadcrumbContextValue>(BREADCRUMB_KEY);
	const fallbackT = useMessages('breadcrumb', breadcrumbMessages);
	const t: BreadcrumbContextValue['t'] = (key, values) =>
		bcCtx ? bcCtx.t(key, values) : fallbackT(key, values);

	let open = $state(false);
	let placement = $state<{ align: 'start' | 'end'; side: 'top' | 'bottom'; width: number }>({
		align: 'start',
		side: 'bottom',
		width: 224
	});
	const canHover = useHoverCapable();

	let triggerEl = $state<HTMLButtonElement | null>(null);
	let panelEl = $state<HTMLOListElement | null>(null);
	let focusOnOpen = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		if (!open) return;
		const update = () => {
			const rect = triggerEl?.getBoundingClientRect();
			if (!rect) return;
			const right = window.innerWidth - rect.left - 8;
			const leftSide = rect.right - 8;
			const align = right < 224 && leftSide > right ? 'end' : 'start';
			const below = window.innerHeight - rect.bottom;
			placement = {
				align,
				side: below < 280 && rect.top > below ? 'top' : 'bottom',
				width: Math.max(32, Math.min(224, align === 'start' ? right : leftSide))
			};
		};
		update();
		window.addEventListener('resize', update);
		return () => window.removeEventListener('resize', update);
	});

	function cancelClose() {
		if (closeTimer !== null) clearTimeout(closeTimer);
		closeTimer = null;
	}

	function leave() {
		cancelClose();
		// Allow the pointer to cross the gap between the trigger and portal.
		closeTimer = setTimeout(() => {
			if (!panelEl?.contains(document.activeElement) && document.activeElement !== triggerEl)
				open = false;
		}, 160);
	}

	onDestroy(() => {
		if (closeTimer !== null) clearTimeout(closeTimer);
	});

	$effect(() => {
		if (!open) return;
		const onFocus = (event: FocusEvent) => {
			if (
				event.target instanceof Node &&
				event.target !== triggerEl &&
				!panelEl?.contains(event.target)
			)
				open = false;
		};
		document.addEventListener('focusin', onFocus);
		return () => document.removeEventListener('focusin', onFocus);
	});

	// ArrowDown opened the disclosure: take the first hidden path once the
	// portal is visible (it becomes visible after its layout measurement).
	$effect(() => {
		if (!open || !focusOnOpen) return;
		const panel = panelEl;
		if (!panel) return;
		const focus = () => panel.querySelector<HTMLElement>('a[href],button')?.focus();
		focus();
		const frame = requestAnimationFrame(() => {
			focus();
			focusOnOpen = false;
		});
		return () => cancelAnimationFrame(frame);
	});

	// A click on a hidden path navigates, so the disclosure closes behind it.
	$effect(() => {
		const panel = panelEl;
		if (!panel) return;
		const onClick = (event: MouseEvent) => {
			if ((event.target as Element).closest('a[href]')) open = false;
		};
		panel.addEventListener('click', onClick);
		return () => panel.removeEventListener('click', onClick);
	});
</script>

<MorphPopover bind:open class={cn(className)}>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<span
		onpointerenter={(event) => {
			cancelClose();
			if (canHover.current && event.pointerType === 'mouse') {
				focusOnOpen = false;
				open = true;
			}
		}}
		onpointerleave={leave}
	>
		<MorphPopoverTrigger asChild>
			<button
				bind:this={triggerEl}
				type="button"
				aria-label={label ?? t('showHidden')}
				class="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				onkeydown={(event) => {
					// Enter and Space open through MorphPopoverTrigger, which moves
					// focus to the first path itself. ArrowDown opens without a click.
					if (event.key === 'ArrowDown') {
						event.preventDefault();
						focusOnOpen = true;
						open = true;
					}
				}}
			>
				<Ellipsis aria-hidden="true" class="size-4" />
			</button>
		</MorphPopoverTrigger>
		<MorphPopoverContent align={placement.align} side={placement.side} sideOffset={6} class="p-2">
			<ol
				bind:this={panelEl}
				style="width: {placement.width - 18}px;"
				onpointerenter={() => {
					cancelClose();
					open = true;
				}}
				onpointerleave={leave}
				class="flex max-h-64 flex-col gap-0.5 overflow-y-auto [&>li]:w-full [&_a]:w-full [&_a]:py-1 [&_a]:[overflow-wrap:anywhere] [&_[data-breadcrumb-separator]]:hidden"
			>
				{@render children?.()}
			</ol>
		</MorphPopoverContent>
	</span>
</MorphPopover>
