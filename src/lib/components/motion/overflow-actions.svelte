<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type OverflowActionsSize = 'sm' | 'md';

	export type OverflowActionItem = {
		/** Unique key for the action. */
		id: string;
		/** Text on the button. A string also becomes the tooltip. */
		label: string | Snippet;
		/** Icon shown before the label. Omitted when not set. */
		icon?: string | Snippet;
		/** Called when the button is pressed, before the bar's `onAction`. */
		onClick?: () => void;
		/** Dims the button and blocks presses. */
		disabled?: boolean;
		/** Accessible name for the button, for a label that is not plain text. */
		ariaLabel?: string;
	};

	export type OverflowActionsClassNames = {
		/** Classes for the outer wrapper. */
		root?: string;
		/** Classes for the row that holds the buttons and toggle. */
		track?: string;
		/** Classes for every action button. */
		action?: string;
		/** Classes added to the always-visible action buttons. */
		primaryAction?: string;
		/** Classes added to the extra action buttons. */
		overflowAction?: string;
		/** Classes for the button that shows and hides the extra actions. */
		toggle?: string;
		/** Classes for each action's icon wrapper. */
		icon?: string;
		/** Classes for each action's label. */
		label?: string;
	};

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const overflowActionsMessages = {
		open: 'Show extra actions',
		close: 'Hide extra actions'
	};

	export type OverflowActionsMessages = typeof overflowActionsMessages;

	export interface OverflowActionsProps {
		/** Actions that always show. */
		primaryActions: OverflowActionItem[];
		/** Extra actions revealed when the toggle expands the bar. */
		overflowActions: OverflowActionItem[];
		/** Whether the extra actions show, for controlled use (`bind:expanded`). */
		expanded?: boolean;
		/** Whether the extra actions start shown when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the new state when the extra actions show or hide. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Called with the item after any action is pressed and its `onClick` runs. */
		onAction?: (item: OverflowActionItem) => void;
		/** Hides the extra actions after any action is pressed. Default: false */
		collapseOnAction?: boolean;
		/** Button and spacing size. Default: "md" */
		size?: OverflowActionsSize;
		/** Accessible name for the toggle while collapsed. Default: "Show extra actions" */
		openLabel?: string;
		/** Accessible name for the toggle while expanded. Default: "Hide extra actions" */
		closeLabel?: string;
		/** Override any built-in string. */
		labels?: Partial<OverflowActionsMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for each part: root, track, actions, toggle, icon and label. */
		classNames?: OverflowActionsClassNames;
	}

	// This needs a softer layout spring than the app defaults so the overflow
	// group stays visually attached to the toggle while entering and leaving.
	const SHELL_SPRING = { stiffness: 220, damping: 17, mass: 0.85 };

	const TRACK_SIZE_CLASS: Record<OverflowActionsSize, string> = {
		sm: 'gap-1 p-1 text-xs',
		md: 'gap-1.5 p-1.5 text-sm'
	};

	const GROUP_GAP_CLASS: Record<OverflowActionsSize, string> = {
		sm: 'gap-1',
		md: 'gap-1.5'
	};

	const GROUP_GAP_PX: Record<OverflowActionsSize, number> = {
		sm: 4,
		md: 6
	};

	const TOGGLE_SIZE_CLASS: Record<OverflowActionsSize, string> = {
		sm: 'h-8 w-8',
		md: 'h-9 w-9'
	};

	const ICON_SIZE_CLASS: Record<OverflowActionsSize, string> = {
		sm: 'h-3.5 w-3.5',
		md: 'h-4 w-4'
	};
</script>

<script lang="ts">
	import { MoreHorizontal, X } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import OverflowActionsAction from './overflow-actions-action.svelte';

	let {
		primaryActions,
		overflowActions,
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		onAction,
		collapseOnAction = false,
		size = 'md',
		openLabel,
		closeLabel,
		labels,
		class: className,
		classNames
	}: OverflowActionsProps = $props();

	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	const t = useMessages('overflowActions', overflowActionsMessages, () => labels);
	const overflowId = untrack(() => `beui-overflow-actions-${Math.random().toString(36).slice(2, 10)}`);

	let internalExpanded = $state(untrack(() => defaultExpanded));
	const isExpanded = $derived(
		expandedProp === undefined ? internalExpanded : expandedProp
	);

	function setIsExpanded(next: boolean) {
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	const toggleLabel = $derived(
		isExpanded ? (closeLabel ?? t('close')) : (openLabel ?? t('open'))
	);

	// The overflow group opens by springing its width (and the gap before it)
	// open inside the track, so the toggle glides with it. It stays mounted
	// while the width springs shut, then leaves the layout entirely.
	const groupW = new Spring(0, {
		stiffness: SHELL_SPRING.stiffness / SHELL_SPRING.mass,
		damping: SHELL_SPRING.damping / SHELL_SPRING.mass
	});
	const groupML = new Spring(0, {
		stiffness: SHELL_SPRING.stiffness / SHELL_SPRING.mass,
		damping: SHELL_SPRING.damping / SHELL_SPRING.mass
	});
	const toggleScale = new Spring(1, {
		stiffness: SHELL_SPRING.stiffness / SHELL_SPRING.mass,
		damping: SHELL_SPRING.damping / SHELL_SPRING.mass
	});

	let groupEl = $state<HTMLDivElement | null>(null);
	let overflowMounted = $state(untrack(() => isExpanded));
	let togglePressed = $state(false);
	let toggleHovered = $state(false);
	// A bar that starts expanded shows its group at full width immediately
	// rather than springing open from nothing on mount.
	const startedExpanded = untrack(() => isExpanded);
	let firstGroupMeasure = true;

	$effect(() => {
		// Re-run when the group mounts so its natural width can be measured.
		void overflowMounted;
		const exp = isExpanded;
		if (exp) {
			overflowMounted = true;
			const w = groupEl?.scrollWidth ?? 0;
			if ((startedExpanded && firstGroupMeasure) || reduce.current) {
				firstGroupMeasure = false;
				void groupW.set(w, { instant: true });
				void groupML.set(GROUP_GAP_PX[size], { instant: true });
			} else {
				groupW.target = w;
				groupML.target = GROUP_GAP_PX[size];
			}
			return;
		}
		if (reduce.current) {
			void groupW.set(0, { instant: true });
			void groupML.set(0, { instant: true });
		} else {
			groupW.target = 0;
			groupML.target = 0;
		}
		const timer = setTimeout(() => (overflowMounted = false), 220);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		if (reduce.current || !canHover.current) {
			toggleScale.target = togglePressed && !reduce.current ? 0.96 : 1;
			return;
		}
		toggleScale.target = togglePressed
			? 0.96
			: toggleHovered
				? 1.03
				: 1;
	});

	function handleAction(item: OverflowActionItem) {
		onAction?.(item);
		if (collapseOnAction) setIsExpanded(false);
	}

	function iconSwap(
		_node: HTMLElement,
		params: { reduce: boolean }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		const blur = params.reduce ? 0 : 3;
		return {
			duration: 180,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}; filter: blur(${(1 - t) * blur}px);`
		};
	}
</script>

<div class={cn('inline-flex', classNames?.root, className)}>
	<div
		class={cn(
			'relative inline-flex items-center overflow-hidden rounded-full border border-border bg-card',
			TRACK_SIZE_CLASS[size],
			classNames?.track
		)}
	>
		<div class={cn('inline-flex items-center', GROUP_GAP_CLASS[size])}>
			{#each primaryActions as item (item.id)}
				<OverflowActionsAction
					{item}
					{size}
					reduce={reduce.current}
					canHover={canHover.current}
					onAction={handleAction}
					class={cn(classNames?.action, classNames?.primaryAction)}
					iconClass={classNames?.icon}
					labelClass={classNames?.label}
				/>
			{/each}
		</div>

		{#if overflowMounted}
			<div
				style="width: {groupW.current}px; margin-left: {groupML.current}px;"
				class="overflow-hidden"
			>
				<div
					bind:this={groupEl}
					id={overflowId}
					aria-hidden={!isExpanded || undefined}
					class={cn('relative inline-flex w-max items-center', GROUP_GAP_CLASS[size])}
				>
					{#each overflowActions as item (item.id)}
						<OverflowActionsAction
							{item}
							{size}
							reduce={reduce.current}
							canHover={canHover.current}
							overflow
							visible={isExpanded}
							onAction={handleAction}
							class={cn(classNames?.action, classNames?.overflowAction)}
							iconClass={classNames?.icon}
							labelClass={classNames?.label}
						/>
					{/each}
				</div>
			</div>
		{/if}

		<button
			type="button"
			aria-expanded={isExpanded}
			aria-controls={isExpanded ? overflowId : undefined}
			aria-label={toggleLabel}
			title={toggleLabel}
			onclick={() => setIsExpanded(!isExpanded)}
			onpointerenter={() => (toggleHovered = true)}
			onpointerleave={() => (toggleHovered = false)}
			onpointerdown={() => (togglePressed = true)}
			onpointerup={() => (togglePressed = false)}
			onpointercancel={() => (togglePressed = false)}
			style="transform: scale({toggleScale.current});"
			class={cn(
				'relative inline-grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none disabled:pointer-events-none disabled:opacity-50',
				'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
				TOGGLE_SIZE_CLASS[size],
				classNames?.toggle
			)}
		>
			{#key isExpanded ? 'close' : 'open'}
				<span
					class="inline-grid place-items-center"
					in:iconSwap={{ reduce: reduce.current }}
					out:iconSwap={{ reduce: reduce.current }}
				>
					{#if isExpanded}
						<X class={ICON_SIZE_CLASS[size]} />
					{:else}
						<MoreHorizontal class={ICON_SIZE_CLASS[size]} />
					{/if}
				</span>
			{/key}
		</button>
	</div>
</div>
