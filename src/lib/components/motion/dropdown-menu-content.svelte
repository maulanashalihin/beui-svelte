<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Align } from './dropdown-menu/placement';

	export interface DropdownMenuContentProps {
		children?: Snippet;
		/** Classes merged onto the menu panel. */
		class?: string;
		/** Preferred side. Flips when the viewport has no room. Default "bottom". */
		side?: 'top' | 'bottom';
		/** Default "start". */
		align?: Align;
		/** Gap between trigger and menu in px. Default 6. */
		sideOffset?: number;
	}
</script>

<script lang="ts">
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { getRoot } from './dropdown-menu/context.svelte';
	import MenuPanel from './dropdown-menu/menu-panel.svelte';

	let {
		children,
		class: className,
		side = 'bottom',
		align = 'start',
		sideOffset = 6
	}: DropdownMenuContentProps = $props();

	const root = getRoot('DropdownMenuContent');

	// Escape and Tab are keys, so the menu goes at once; a press outside lets it fold away.
	useDismiss({
		open: () => root.open,
		onDismiss: (reason) => root.setOpen(false, 'first', reason === 'escape'),
		isInside: (target) =>
			Boolean(root.triggerEl?.contains(target)) ||
			Boolean(target.closest(`[data-menu-root="${CSS.escape(root.menuId)}"]`))
	});

	const presence = usePresence(
		() => root.open,
		() => (root.instant ? 0 : 120)
	);

	function closeFromKey() {
		root.setOpen(false, 'first', true);
	}
</script>

{#if root.mounted && presence.present}
	<MenuPanel
		id={root.menuId}
		anchorEl={root.triggerEl}
		{side}
		{align}
		{sideOffset}
		focus={root.focusTarget}
		instant={root.instant}
		present={presence.isPresent}
		labelledBy={root.triggerEl?.id ?? root.triggerId}
		onClose={closeFromKey}
		class={className}
	>
		{@render children?.()}
	</MenuPanel>
{/if}
