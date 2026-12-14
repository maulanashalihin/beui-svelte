<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type TableMenuItem = {
		/** Visible label of the menu item. */
		label: string;
		/** Leading icon, rendered at 16px. */
		icon?: Snippet;
		/** Called when the item is picked. */
		onSelect: () => void;
		/** Paints the item in the destructive (rose) colour. */
		destructive?: boolean;
	};

	export interface TableMenuProps {
		/** The menu items, in order. */
		items: TableMenuItem[];
		/** Accessible name for the trigger button. */
		ariaLabel: string;
		/** The trigger's content (usually just an icon). */
		trigger: Snippet;
		/** Classes merged onto the trigger button. */
		triggerClass?: string;
	}

	const MENU_WIDTH = 188;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PANEL } from '../../../ease';
	import { useDismiss } from '../../../hooks/use-dismiss.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { portal } from '../../../portal';
	import { cn } from '../../../utils';

	let { items, ariaLabel, trigger, triggerClass }: TableMenuProps = $props();

	const reduce = useReducedMotion();
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let menuEl = $state<HTMLDivElement | null>(null);
	let coords = $state<{ top: number; left: number } | null>(null);
	const open = $derived(coords !== null);

	// An outside press only closes (it would otherwise land on a row control
	// under the menu); the trigger toggles on its own click.
	useDismiss({
		open: () => open,
		onDismiss: () => (coords = null),
		isInside: (target) =>
			Boolean(triggerEl?.contains(target)) || Boolean(menuEl?.contains(target)),
		layerEl: () => menuEl,
		behavior: 'consume'
	});

	// Close on any scroll (the trigger moves) or resize; fixed coords go stale.
	$effect(() => {
		if (!open) return;
		const close = () => (coords = null);
		window.addEventListener('scroll', close, true);
		window.addEventListener('resize', close);
		return () => {
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
		};
	});

	// SPRING_PANEL entrance (folded mass, per ease.ts).
	const panelSpring = new Spring(0, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});
	$effect(() => {
		if (open) {
			if (reduce.current) void panelSpring.set(1, { instant: true });
			else panelSpring.target = 1;
		} else {
			void panelSpring.set(0, { instant: true });
		}
	});

	function toggle(event: MouseEvent) {
		event.stopPropagation();
		if (open) {
			coords = null;
			return;
		}
		if (!triggerEl) return;
		const r = triggerEl.getBoundingClientRect();
		coords = {
			top: r.bottom + 4,
			left: Math.max(8, r.right - MENU_WIDTH)
		};
		// Restart the entrance from 0 on every open.
		void panelSpring.set(0, { instant: true });
	}
</script>

<button
	bind:this={triggerEl}
	type="button"
	aria-label={ariaLabel}
	aria-haspopup="menu"
	aria-expanded={open}
	onclick={toggle}
	class={triggerClass}
>
	{@render trigger()}
</button>

{#if open && coords}
	<div
		bind:this={menuEl}
		use:portal
		role="menu"
		class="fixed z-50 overflow-hidden rounded-2xl border border-border bg-background p-2 shadow-xl"
		style="top: {coords.top}px; left: {coords.left}px; width: {MENU_WIDTH}px; opacity: {panelSpring.current}; transform: translateY({-4 * (1 - panelSpring.current)}px) scale({0.96 + 0.04 * panelSpring.current}); transform-origin: top right;"
	>
		{#each items as item (item.label)}
			<button
				type="button"
				role="menuitem"
				onclick={() => {
					coords = null;
					item.onSelect();
				}}
				class={cn(
					'flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-left text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4',
					item.destructive
						? 'text-rose-500 hover:bg-rose-500/10'
						: 'text-foreground hover:bg-muted'
				)}
			>
				{#if item.icon}{@render item.icon()}{/if}
				{item.label}
			</button>
		{/each}
	</div>
{/if}
