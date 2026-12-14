<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DropdownMenuSubContentProps {
		children?: Snippet;
		/** Classes merged onto the submenu panel. */
		class?: string;
		/** Gap between the menu's edge and the submenu in px. Default 6. */
		sideOffset?: number;
	}
</script>

<script lang="ts">
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { getLevel, getRoot } from './dropdown-menu/context.svelte';
	import MenuPanel from './dropdown-menu/menu-panel.svelte';
	import { getSub } from './dropdown-menu-sub.svelte';

	let {
		children,
		class: className,
		sideOffset = 6
	}: DropdownMenuSubContentProps = $props();

	const root = getRoot('DropdownMenuSubContent');
	const level = getLevel('DropdownMenuSubContent');
	const sub = getSub('DropdownMenuSubContent');

	const presence = usePresence(
		() => sub.open,
		() => (level.subInstant ? 0 : 120)
	);

	function onKeyDown(event: KeyboardEvent) {
		if (event.key !== 'ArrowLeft') return false;
		event.preventDefault();
		sub.setOpen(false, 'none', true);
		sub.triggerEl?.focus({ preventScroll: true });
		return true;
	}
</script>

{#if presence.present}
	<MenuPanel
		id={sub.contentId}
		anchorEl={sub.triggerEl}
		side="right"
		align="start"
		{sideOffset}
		focus={sub.focus}
		instant={level.subInstant}
		present={presence.isPresent}
		labelledBy={sub.id}
		onClose={() => root.setOpen(false, 'first', true)}
		onPointerEnter={() => {
			level.grace.current = null;
		}}
		{onKeyDown}
		onRegisterPanel={(el) => {
			sub.panelEl = el;
		}}
		class={className}
	>
		{@render children?.()}
	</MenuPanel>
{/if}
