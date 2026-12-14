<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ContextMenuItemProps } from './context-menu-item.svelte';

	export interface ContextMenuCheckboxItemProps
		extends Omit<ContextMenuItemProps, 'onSelect' | 'children'> {
		/** Whether the item shows its check mark. */
		checked: boolean;
		/** Called with the new checked state when the item is chosen. */
		onCheckedChange?: (checked: boolean) => void;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Check } from 'lucide-svelte';
	import { getContext } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_PANEL } from '../../ease';
	import { CONTEXT_MENU_KEY, type ContextMenuContextValue } from './context-menu.svelte';
	import ContextMenuItem from './context-menu-item.svelte';

	let {
		checked,
		onCheckedChange,
		children,
		...rest
	}: ContextMenuCheckboxItemProps = $props();

	const ctx = getContext<ContextMenuContextValue>(CONTEXT_MENU_KEY);
	if (!ctx) throw new Error('ContextMenuCheckboxItem must be used within <ContextMenu>');

	// The mark springs in (or fades under reduced motion) at the row's end.
	const check = new Spring(0, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});

	$effect(() => {
		check.target = checked ? 1 : 0;
	});

	const markOpacity = $derived(check.current);
	const markScale = $derived(ctx.reduce ? 1 : 0.75 + 0.25 * check.current);
</script>

<ContextMenuItem
	{...rest}
	role="menuitemcheckbox"
	ariaChecked={checked}
	onSelect={() => onCheckedChange?.(!checked)}
>
	{@render children?.()}
	<!-- The mark sits at the end of the row, never before the label. -->
	<span aria-hidden="true" class="ml-auto flex h-4 w-4 shrink-0 items-center justify-center">
		<span
			class="inline-flex will-change-transform"
			style="opacity: {markOpacity}; transform: scale({markScale});"
		>
			<Check aria-hidden="true" class="h-3.5 w-3.5" strokeWidth={2.4} />
		</span>
	</span>
</ContextMenuItem>
