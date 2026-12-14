<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface BounceSidebarItem {
		/** Unique key, used as the sidebar's active value. */
		id: string;
		/** Text shown in the row. */
		label: string | Snippet;
		/** Link address. Renders a link instead of a button when set. */
		href?: string;
		/** Icon shown before the label. Omitted when not set. */
		icon?: string | Snippet;
		/** Dims the row and blocks selection. */
		disabled?: boolean;
		/** Where the link opens. Only used with `href`. */
		target?: '_blank' | '_self' | '_parent' | '_top';
		/** Link `rel`. Default: "noreferrer noopener" when `target` is "_blank" */
		rel?: string;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const bounceSidebarMessages = {
		label: 'Sidebar navigation'
	};

	export type BounceSidebarMessages = typeof bounceSidebarMessages;

	export interface BounceSidebarProps {
		/** Links or buttons listed in the sidebar, in order. */
		items: BounceSidebarItem[];
		/** Id of the active item, for controlled use (`bind:value`). */
		value?: string;
		/** The initial active item id when uncontrolled. Defaults to the first item. */
		defaultValue?: string;
		/** Called with the item id when an item is picked. */
		onValueChange?: (value: string) => void;
		/** Accessible name for the nav. Default: "Sidebar navigation" */
		ariaLabel?: string;
		/** Override any built-in string. */
		labels?: Partial<BounceSidebarMessages>;
		/** Classes merged onto the root nav element. */
		class?: string;
		/** Classes merged onto the list element. */
		listClass?: string;
		/** Classes merged onto each item's link or button. */
		itemClass?: string;
		/** Classes merged onto the bouncing dot. */
		indicatorClass?: string;
	}

	const DOT_SIZE = 6;

	// A compact, lightly underdamped spring gives the dot a quick landing
	// without turning the sidebar into a playful toy. The sideways arc
	// carries the bounce. React: stiffness 280, damping 18, mass 0.3.
	const BOUNCE_STIFFNESS = 280;
	const BOUNCE_DAMPING = 18;
	const BOUNCE_MASS = 0.3;

	// The dot hops sideways, away from the labels. The arc bulges
	// proportionally to the distance travelled, so cap it: adjacent rows get
	// a ~5px hop and a long jump peaks near 20px instead of swinging out of
	// the sidebar.
	const ARC_MAX_BULGE = 20;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		items,
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		ariaLabel,
		labels,
		class: className,
		listClass,
		itemClass,
		indicatorClass
	}: BounceSidebarProps = $props();

	const t = useMessages('bounceSidebar', bounceSidebarMessages, () => labels);
	const reduce = useReducedMotion();

	let internalValue = $state(untrack(() => defaultValue ?? items[0]?.id ?? ''));
	const requestedValue = $derived(valueProp === undefined ? internalValue : valueProp);
	const selectedValue = $derived(
		items.some((item) => item.id === requestedValue)
			? requestedValue
			: (items[0]?.id ?? '')
	);
	const selectedIndex = $derived(items.findIndex((item) => item.id === selectedValue));

	let listEl = $state<HTMLUListElement | null>(null);

	const dotY = new Spring(0, {
		stiffness: BOUNCE_STIFFNESS / BOUNCE_MASS,
		damping: BOUNCE_DAMPING / BOUNCE_MASS
	});
	let arcStart = $state(0);
	let arcEnd = $state(0);
	let arcBulge = $state(0);
	let hasPosition = false;
	let previousIndex = -1;

	function destinationY(): number | null {
		const list = listEl;
		if (!list) return null;
		const current = untrack(() => selectedValue);
		const selectedItem = Array.from(
			list.querySelectorAll<HTMLElement>('[data-bounce-item]')
		).find((node) => node.dataset.bounceItem === current);
		if (!selectedItem) return null;
		return selectedItem.offsetTop + (selectedItem.offsetHeight - DOT_SIZE) / 2;
	}

	function placeDot(destination: number) {
		void dotY.set(destination, { instant: true });
		arcStart = destination;
		arcEnd = destination;
		arcBulge = 0;
		hasPosition = true;
	}

	function snapIndicator() {
		const destination = destinationY();
		if (destination === null) return;
		placeDot(destination);
	}

	function positionIndicator(shouldAnimate: boolean) {
		const destination = destinationY();
		if (destination === null) return;
		const currentIndex = untrack(() => selectedIndex);

		if (!hasPosition || reduce.current || !shouldAnimate) {
			placeDot(destination);
			previousIndex = currentIndex;
			return;
		}

		// The sideways arc carries the bounce: sine bulge peaking mid-jump,
		// always to the left, away from the labels, whichever way it travels.
		const start = untrack(() => dotY.current);
		const distance = destination - start;
		const travel = Math.abs(distance);
		const longJumpProgress = Math.min(1, Math.max(0, (travel - 48) / 120));
		const stiffness = BOUNCE_STIFFNESS - 60 * longJumpProgress;
		const damping = BOUNCE_DAMPING + longJumpProgress;
		const mass = BOUNCE_MASS + 0.15 * longJumpProgress;
		dotY.stiffness = stiffness / mass;
		dotY.damping = damping / mass;
		arcStart = start;
		arcEnd = destination;
		arcBulge = Math.min(ARC_MAX_BULGE, travel * 0.13);
		void dotY.set(destination);
		previousIndex = currentIndex;
	}

	$effect(() => {
		const shouldAnimate = hasPosition && previousIndex !== selectedIndex;
		positionIndicator(shouldAnimate);
	});

	$effect(() => {
		const list = listEl;
		if (!list || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(snapIndicator);
		observer.observe(list);
		return () => observer.disconnect();
	});

	const dotX = $derived.by(() => {
		const travel = arcEnd - arcStart;
		if (travel === 0 || arcBulge === 0) return 0;
		const fraction = Math.min(1, Math.max(0, (dotY.current - arcStart) / travel));
		return -arcBulge * Math.sin(Math.PI * fraction);
	});

	function selectItem(id: string) {
		if (valueProp === undefined) internalValue = id;
		else valueProp = id;
		onValueChange?.(id);
	}
</script>

{#snippet itemContent(item: BounceSidebarItem)}
	{#if item.icon}
		<span aria-hidden="true" class="shrink-0">
			{#if typeof item.icon === 'string'}
				{item.icon}
			{:else}
				{@render item.icon()}
			{/if}
		</span>
	{/if}
	<span>
		{#if typeof item.label === 'string'}
			{item.label}
		{:else}
			{@render item.label()}
		{/if}
	</span>
{/snippet}

<nav aria-label={ariaLabel ?? t('label')} class={cn('relative', className)}>
	<ul
		bind:this={listEl}
		class={cn('relative flex list-none flex-col gap-1.5 pl-6', listClass)}
	>
		{#if selectedIndex >= 0}
			<li
				aria-hidden="true"
				role="presentation"
				class="pointer-events-none absolute inset-0"
			>
				<span
					class={cn(
						'absolute top-0 left-3 h-1.5 w-1.5 rounded-full bg-primary',
						indicatorClass
					)}
					style="transform: translate({dotX}px, {dotY.current}px);"
				></span>
			</li>
		{/if}

		{#each items as item (item.id)}
			{@const active = item.id === selectedValue}
			<li data-bounce-item={item.id} class="relative">
				{#if item.href}
					<a
						href={item.href}
						target={item.target}
						rel={item.rel ??
							(item.target === '_blank' ? 'noreferrer noopener' : undefined)}
						aria-current={active ? 'page' : undefined}
						aria-disabled={item.disabled || undefined}
						data-active={active || undefined}
						tabindex={item.disabled ? -1 : undefined}
						onclick={(event) => {
							if (item.disabled) {
								event.preventDefault();
								return;
							}
							selectItem(item.id);
						}}
						class={cn(
							'flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-medium outline-none transition-colors',
							'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
							active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
							item.disabled ? 'cursor-not-allowed opacity-40' : undefined,
							itemClass
						)}
					>
						{@render itemContent(item)}
					</a>
				{:else}
					<button
						type="button"
						disabled={item.disabled}
						aria-current={active ? 'page' : undefined}
						data-active={active || undefined}
						onclick={() => selectItem(item.id)}
						class={cn(
							'flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-medium outline-none transition-colors',
							'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
							active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
							item.disabled ? 'cursor-not-allowed opacity-40' : undefined,
							itemClass
						)}
					>
						{@render itemContent(item)}
					</button>
				{/if}
			</li>
		{/each}
	</ul>
</nav>
