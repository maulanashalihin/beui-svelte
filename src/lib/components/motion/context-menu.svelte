<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type OpenModality = 'pointer' | 'keyboard' | 'touch';

	export interface MenuPoint {
		/** Horizontal viewport coordinate. */
		x: number;
		/** Vertical viewport coordinate. */
		y: number;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const contextMenuMessages = {
		label: 'Context menu'
	};

	export type ContextMenuMessages = typeof contextMenuMessages;

	export interface ContextMenuContextValue {
		open: boolean;
		setOpen: (open: boolean) => void;
		openAt: (point: MenuPoint, modality: OpenModality) => void;
		point: MenuPoint;
		modality: OpenModality;
		menuId: string;
		triggerEl: HTMLElement | null;
		contentEl: HTMLElement | null;
		activeId: string | null;
		setActiveId: (id: string | null) => void;
		/** The highlight glides after the pointer, and jumps after a key. */
		glide: boolean;
		setGlide: (glide: boolean) => void;
		/** Close from a key press (Escape, Tab): no exit animation. */
		closeFromKey: () => void;
		reduce: boolean;
		t: (key: keyof ContextMenuMessages) => string;
	}

	export const CONTEXT_MENU_KEY = 'beui-context-menu';

	export interface ContextMenuProps {
		children?: Snippet;
		/** Whether the menu is open, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the menu starts open when uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the menu opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Override any built-in string. */
		labels?: Partial<ContextMenuMessages>;
		/** Classes merged onto the wrapper around the trigger and menu. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		children,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		labels,
		class: className
	}: ContextMenuProps = $props();

	const t = useMessages('contextMenu', contextMenuMessages, () => labels);
	const reduceHook = useReducedMotion();

	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	let point = $state<MenuPoint>({ x: 0, y: 0 });
	let modality = $state<OpenModality>('pointer');
	let activeId = $state<string | null>(null);
	let glide = $state(true);

	const menuId = untrack(() => `beui-context-menu-${Math.random().toString(36).slice(2, 10)}`);

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
		if (!next) activeId = null;
	}

	function openAt(nextPoint: MenuPoint, nextModality: OpenModality) {
		point = { x: nextPoint.x, y: nextPoint.y };
		modality = nextModality;
		glide = nextModality !== 'keyboard';
		activeId = null;
		setOpen(true);
	}

	// The exit times itself by modality, so a key press closes without one.
	function closeFromKey() {
		modality = 'keyboard';
		setOpen(false);
	}

	const ctx = $state<ContextMenuContextValue>(
		untrack(() => ({
			open: false,
			setOpen,
			openAt,
			point: { x: 0, y: 0 },
			modality: 'pointer',
			menuId,
			triggerEl: null,
			contentEl: null,
			activeId: null,
			setActiveId: (id: string | null) => {
				activeId = id;
			},
			glide: true,
			setGlide: (next: boolean) => {
				glide = next;
			},
			closeFromKey,
			reduce: false,
			t
		}))
	);

	$effect(() => {
		ctx.open = open;
		ctx.point = point;
		ctx.modality = modality;
		ctx.activeId = activeId;
		ctx.glide = glide;
		ctx.reduce = reduceHook.current;
	});

	setContext(CONTEXT_MENU_KEY, ctx);

	// A focused panel answers Escape itself; this covers a menu opened by
	// pointer that never took focus. Either way focus goes back to the trigger.
	useDismiss({
		open: () => open,
		onDismiss: (reason) => {
			if (reason === 'escape') {
				closeFromKey();
				ctx.triggerEl?.focus();
			} else setOpen(false);
		},
		layerEl: () => ctx.contentEl
	});

	$effect(() => {
		if (!open) return;
		const onWindowChange = () => setOpen(false);
		window.addEventListener('resize', onWindowChange);
		window.addEventListener('scroll', onWindowChange);
		return () => {
			window.removeEventListener('resize', onWindowChange);
			window.removeEventListener('scroll', onWindowChange);
		};
	});
</script>

<div class={cn('contents', className)}>
	{@render children?.()}
</div>
