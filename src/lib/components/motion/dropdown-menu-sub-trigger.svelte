<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface DropdownMenuSubTriggerProps {
		children?: Snippet;
		/** Stops hover, click and keys from opening the submenu. */
		disabled?: boolean;
		/** Indent to line up with rows that start with an icon. */
		inset?: boolean;
		/** Text matched by typeahead when the label is not plain text. */
		textValue?: string;
		/** Classes merged onto the trigger row. */
		class?: string;
	}

	// Long enough to skip the submenus a pointer crosses on its way somewhere else.
	const SUB_OPEN_DELAY = 100;
	// How long a pointer heading for an open submenu may cross sibling rows.
	const SUB_GRACE = 300;
</script>

<script lang="ts">
	import { ChevronRight } from 'lucide-svelte';
	import { onDestroy } from 'svelte';
	import { enabledItems } from './menu/use-menu-navigation';
	import { getLevel } from './dropdown-menu/context.svelte';
	import ItemBase, { type SubTriggerSpec } from './dropdown-menu/item-base.svelte';
	import { getSub } from './dropdown-menu-sub.svelte';

	let {
		children,
		disabled = false,
		inset = false,
		textValue,
		class: className
	}: DropdownMenuSubTriggerProps = $props();

	const level = getLevel('DropdownMenuSubTrigger');
	const sub = getSub('DropdownMenuSubTrigger');

	let timer: ReturnType<typeof setTimeout> | null = null;

	function clearTimer() {
		if (timer) clearTimeout(timer);
		timer = null;
	}

	onDestroy(clearTimer);

	const subTrigger: SubTriggerSpec = {
		get id() {
			return sub.id;
		},
		get open() {
			return sub.open;
		},
		get controls() {
			return sub.contentId;
		},
		setEl: (el) => {
			sub.triggerEl = el;
		},
		onPointerMove: (event) => {
			if (document.activeElement !== event.currentTarget) {
				event.currentTarget.focus({ preventScroll: true });
			}
			if (disabled || sub.open || timer) return;
			// Another row's submenu closes as soon as the pointer settles here.
			if (level.openSub) level.setOpenSub(null);
			timer = setTimeout(() => {
				timer = null;
				sub.setOpen(true, 'none');
			}, SUB_OPEN_DELAY);
		},
		onPointerLeave: (event) => {
			clearTimer();
			const panel = sub.panelEl;
			if (!sub.open || !panel || event.pointerType === 'touch') return;
			// Leave a corridor from the pointer to the submenu's near edge, so a
			// diagonal path across the rows below does not close it.
			const rect = panel.getBoundingClientRect();
			const right = rect.left >= event.clientX;
			const edge = right ? rect.left : rect.right;
			const back = right ? -5 : 5;
			level.grace.current = {
				polygon: [
					{ x: event.clientX + back, y: event.clientY },
					{ x: edge, y: rect.top },
					{ x: edge, y: rect.bottom }
				],
				until: Date.now() + SUB_GRACE
			};
		},
		onKeyDown: (event) => {
			if (disabled) return;
			if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				event.stopPropagation();
				sub.setOpen(true, 'first');
				// Already open from a hover: the panel's focus effect will not run
				// again, so hand focus in here.
				if (sub.open) enabledItems(sub.panelEl)[0]?.focus();
			}
		},
		// Keys open the submenu in onKeyDown, so a click here is a pointer or a tap.
		onClick: () => {
			if (!disabled) sub.setOpen(true, 'first', false);
		}
	};
</script>

<ItemBase {disabled} {inset} {textValue} class={className} {subTrigger}>
	{@render children?.()}
	<ChevronRight aria-hidden="true" class="ml-auto size-4" />
</ItemBase>
