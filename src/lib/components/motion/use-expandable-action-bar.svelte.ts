import { untrack } from 'svelte';
import type { ExpandableActionBarItem } from './expandable-action-bar.svelte';

/**
 * Shared expanded/active state for an ExpandableActionBar. Port of beUI
 * React's `useExpandableActionBar()`. Pass the items through a getter so the
 * active item always resolves against the latest list.
 */
export function useExpandableActionBar(getItems: () => ExpandableActionBarItem[]) {
	let expanded = $state(false);
	let activeId = $state<string | undefined>(untrack(() => getItems()[0]?.id));

	const activeItem = $derived(getItems().find((item) => item.id === activeId));

	function setExpanded(next: boolean) {
		expanded = next;
	}

	function setActiveId(next: string | undefined) {
		activeId = next;
	}

	return {
		get expanded() {
			return expanded;
		},
		setExpanded,
		get activeId() {
			return activeId;
		},
		setActiveId,
		get activeItem() {
			return activeItem;
		}
	};
}
