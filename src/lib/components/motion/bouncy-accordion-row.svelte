<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { BouncyAccordionClassNames, BouncyAccordionItem } from './bouncy-accordion.svelte';

	export interface BouncyAccordionRowProps {
		/** Row data (id, title, description, icon, disabled). */
		item: BouncyAccordionItem;
		/** Whether this row is open. */
		open: boolean;
		/** Whether the latest change closed an item at or above this row. */
		closing: boolean;
		/** Whether this row starts a connected group (28px top radius). */
		startsGroup: boolean;
		/** Whether this row ends a connected group (28px bottom radius). */
		endsGroup: boolean;
		/** Whether a 12px gap separates this row from the previous. */
		separatedFromPrevious: boolean;
		/** Id of the panel this row controls. */
		contentId: string;
		/** Id of this row's trigger button. */
		triggerId: string;
		/** Whether reduced motion is active. */
		reduce: boolean;
		/** Per-part class overrides. */
		classNames?: BouncyAccordionClassNames;
		/** Called when the trigger is pressed. */
		onToggle: () => void;
	}
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { cn } from '../../utils';

	let {
		item,
		open,
		closing,
		startsGroup,
		endsGroup,
		separatedFromPrevious,
		contentId,
		triggerId,
		reduce,
		classNames,
		onToggle
	}: BouncyAccordionRowProps = $props();

	let contentEl = $state<HTMLDivElement | null>(null);
	let contentHeight = $state(0);

	$effect(() => {
		const node = contentEl;
		if (!node) return;
		const updateHeight = () => (contentHeight = node.offsetHeight);
		updateHeight();
		const observer = new ResizeObserver(updateHeight);
		observer.observe(node);
		return () => observer.disconnect();
	});

	// Local springs keep the accordion's connected groups moving together.
	// Height spring approximates the duration/bounce springs (580ms open,
	// 550ms close) with a folded-mass Spring.
	const heightSpring = new Spring(1, { stiffness: 90, damping: 20 });
	$effect(() => {
		const target = item.description ? (open ? Math.max(1, contentHeight) : 1) : 0;
		heightSpring.target = target;
		if (reduce) void heightSpring.set(target, { instant: true });
	});

	const rotate = new Spring(0, { stiffness: 140, damping: 18 });
	$effect(() => {
		rotate.target = open ? 180 : 0;
		if (reduce) void rotate.set(open ? 180 : 0, { instant: true });
	});

	const topRadius = $derived(startsGroup ? 28 : 0);
	const bottomRadius = $derived(endsGroup ? 28 : 0);
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

<div style="margin-top: {separatedFromPrevious ? 12 : 0}px; transition: margin-top 300ms cubic-bezier(0.34, 1.4, 0.64, 1);">
	<div
		data-state={open ? 'open' : 'closed'}
		class={cn('overflow-hidden bg-card text-card-foreground', item.disabled && 'opacity-50', classNames?.item)}
		style="border-top-left-radius: {topRadius}px; border-top-right-radius: {topRadius}px; border-bottom-left-radius: {bottomRadius}px; border-bottom-right-radius: {bottomRadius}px; transition: border-radius 300ms cubic-bezier(0.34, 1.4, 0.64, 1);"
	>
		<button
			id={triggerId}
			type="button"
			disabled={item.disabled}
			aria-expanded={open}
			aria-controls={contentId}
			onclick={onToggle}
			class={cn(
				'flex min-h-[54px] w-full items-center gap-4 px-5 text-left outline-none transition-colors',
				// An outline rather than a fill: the theme's muted colour is the
				// card colour, so a muted fill would not show on the card. Its
				// radius is the card's 16px less the 2px inset, so it stays
				// concentric with the card corners.
				'rounded-[14px] focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-muted-foreground',
				'disabled:pointer-events-none',
				classNames?.trigger
			)}
		>
			{#if item.icon}
				<span
					class={cn(
						'grid h-7 w-7 shrink-0 place-items-center text-muted-foreground',
						classNames?.icon
					)}
				>
					{@render nodeOrText(item.icon)}
				</span>
			{/if}
			<span
				class={cn(
					'min-w-0 flex-1 truncate text-base font-medium text-foreground',
					classNames?.title
				)}
			>
				{@render nodeOrText(item.title)}
			</span>
			<span
				aria-hidden="true"
				class={cn(
					'grid h-6 w-6 shrink-0 place-items-center text-muted-foreground',
					classNames?.chevron
				)}
				style="transform: rotate({rotate.current}deg);"
			>
				<ChevronDown class="h-4 w-4" />
			</span>
		</button>

		<section
			id={contentId}
			aria-labelledby={triggerId}
			aria-hidden={!open || undefined}
			inert={!open}
			class={cn('overflow-hidden', classNames?.content)}
			style="height: {heightSpring.current}px; transform-origin: 0 0;"
		>
			<div
				bind:this={contentEl}
				class="px-5 pb-5"
				style="opacity: {open ? 1 : 0}; transition: opacity {open ? 180 : 120}ms cubic-bezier(0.16, 1, 0.3, 1);"
			>
				<div class={cn('text-sm leading-6 text-muted-foreground', classNames?.description)}>
					{@render nodeOrText(item.description)}
				</div>
			</div>
		</section>
	</div>
</div>
