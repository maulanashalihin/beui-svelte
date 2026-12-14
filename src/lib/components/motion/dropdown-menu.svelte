<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type { FocusTarget } from './dropdown-menu/context.svelte';

	export interface DropdownMenuProps {
		/** Whether the menu is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the menu starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the menu opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/**
		 * Play a soft sweep as the menu opens and closes, and a tick for checkbox
		 * and radio rows. Off by default; a `SoundProvider` can mute it app-wide.
		 */
		sound?: boolean;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { onMount, setContext, untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { closeSound } from '../../sounds/close';
	import { openSound } from '../../sounds/open';
	import { selectSound } from '../../sounds/select';
	import {
		ROOT_KEY,
		type FocusTarget,
		type RootContextValue
	} from './dropdown-menu/context.svelte';

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		sound = false,
		children
	}: DropdownMenuProps = $props();

	const reduceHook = useReducedMotion();
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const menuId = `beui-dropdown-menu-${uid}`;
	const triggerId = `beui-dropdown-menu-${uid}-trigger`;

	let internalOpen = $state(untrack(() => defaultOpen));
	let focusTarget = $state<FocusTarget>('first');
	let instant = $state(false);
	let mounted = $state(false);
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	const playOpen = useSound(openSound, { enabled: () => sound });
	const playClose = useSound(closeSound, { enabled: () => sound });
	const playSelect = useSound(selectSound, { enabled: () => sound });

	onMount(() => {
		mounted = true;
	});

	function setOpen(next: boolean, focus: FocusTarget = 'first', now = false) {
		if (next !== open) {
			if (next) playOpen();
			else playClose();
			instant = now;
		}
		if (next) focusTarget = focus;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	// Focus goes back to the trigger when the menu closes from inside it, or
	// with nothing focused. A click elsewhere keeps the focus it landed on.
	let wasOpen = untrack(() => open);
	$effect(() => {
		const current = open;
		if (wasOpen === current) return;
		wasOpen = current;
		if (current) return;
		const active = document.activeElement;
		if (
			!active ||
			active === document.body ||
			active.closest(`[data-menu-root="${CSS.escape(menuId)}"]`)
		) {
			ctx.triggerEl?.focus({ preventScroll: true });
		}
	});

	const ctx = $state<RootContextValue>(
		untrack(() => ({
			open,
			setOpen,
			focusTarget,
			instant,
			menuId,
			triggerId,
			triggerEl: null,
			reduce: false,
			mounted: false,
			playSelect
		}))
	);

	$effect(() => {
		ctx.open = open;
		ctx.focusTarget = focusTarget;
		ctx.instant = instant;
		ctx.reduce = reduceHook.current;
		ctx.mounted = mounted;
	});

	setContext(ROOT_KEY, ctx);
</script>

{@render children?.()}
