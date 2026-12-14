<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ListboxRow } from '../../hooks/use-listbox.svelte';

	export type Placement = 'bottom' | 'top';

	export interface SelectContextValue {
		value: string | undefined;
		open: boolean;
		/** `instant` skips the unfold: the keyboard asked for it. */
		setOpen: (open: boolean, quiet?: boolean, instant?: boolean) => void;
		select: (value: string, instant?: boolean) => void;
		register: (value: string, label: string, disabled: boolean) => void;
		unregister: (value: string) => void;
		labelFor: (value: string | undefined) => string | undefined;
		rows: ListboxRow[];
		/** Closes the panel; focus inside it returns to the trigger. */
		close: (quiet?: boolean, instant?: boolean) => void;
		/** Whether the latest open or close skips its animation. */
		instant: boolean;
		reduce: boolean;
		progress: { readonly current: number };
		triggerId: string;
		listId: string;
		disabled: boolean;
		placement: Placement;
		setPlacement: (p: Placement) => void;
	}

	export const SELECT_KEY = 'beui-select';
	export const SELECT_ACTIVE_KEY = 'beui-select-active';

	export interface SelectProps {
		/** The selected value (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. */
		defaultValue?: string;
		/** Called with the new value when an option is picked. */
		onValueChange?: (value: string) => void;
		/**
		 * Controlled open state of the panel (`bind:open`). A layout that stacks
		 * selects can hold this to keep exactly one panel open.
		 */
		open?: boolean;
		/** Uncontrolled initial open state. Default false. */
		defaultOpen?: boolean;
		/**
		 * Fires whenever the panel opens or closes. A layout that stacks selects
		 * has to know which one is open to paint it above its neighbours.
		 */
		onOpenChange?: (open: boolean) => void;
		/** Disables the trigger so the panel cannot open. Default: false */
		disabled?: boolean;
		/** Play open and close swishes and a select on a pick. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { closeSound } from '../../sounds/close';
	import { openSound } from '../../sounds/open';
	import { selectSound } from '../../sounds/select';
	import { cn } from '../../utils';

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		disabled = false,
		sound = false,
		class: className,
		children
	}: SelectProps = $props();

	const reduceHook = useReducedMotion();
	const reduceNow = () => reduceHook.current;
	const baseId = untrack(() => `beui-select-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLDivElement | null>(null);
	let internalOpen = $state(untrack(() => defaultOpen));
	let internal = $state<string | undefined>(untrack(() => defaultValue));
	let labels = $state(new Map<string, { label: string; disabled: boolean }>());
	let placement = $state<Placement>('bottom');
	let instant = $state(false);

	const current = $derived(valueProp === undefined ? internal : valueProp);
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	const progress = new Tween(untrack(() => (openProp === undefined ? (defaultOpen ? 1 : 0) : 0)), {
		easing: easeOut
	});

	const playOpen = useSound(openSound, { enabled: () => sound });
	const playClose = useSound(closeSound, { enabled: () => sound });
	const playSelect = useSound(selectSound, { enabled: () => sound });

	// `quiet` skips the close sweep when a pick already made its own sound.
	function setOpen(next: boolean, quiet = false, now = false) {
		if (next !== open) {
			if (!quiet) {
				if (next) playOpen();
				else playClose();
			}
			instant = now;
		}
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	// The panel turns inert as it closes, which would drop focus held inside
	// it on the body. Hand it back to the trigger before that happens.
	function close(quiet = false, now = false) {
		const trigger = document.getElementById(`${baseId}-trigger`);
		if (rootEl?.contains(document.activeElement) && document.activeElement !== trigger) {
			trigger?.focus();
		}
		setOpen(false, quiet, now);
	}

	function select(next: string, now = false) {
		playSelect();
		if (valueProp === undefined) internal = next;
		else valueProp = next;
		onValueChange?.(next);
		close(true, now);
	}

	function register(v: string, label: string, disabledFlag: boolean) {
		const entry = labels.get(v);
		if (entry?.label === label && entry.disabled === disabledFlag) return;
		labels = new Map(labels).set(v, { label, disabled: disabledFlag });
	}

	function unregister(v: string) {
		if (!labels.has(v)) return;
		const next = new Map(labels);
		next.delete(v);
		labels = next;
	}

	const rows = $derived(
		Array.from(labels, ([id, entry]) => ({ id, label: entry.label, disabled: entry.disabled }))
	);

	// One progress value drives surface, gap, corners and chevron.
	$effect(() => {
		const target = open ? 1 : 0;
		const dur = instant ? 0 : reduceNow() ? 120 : open ? 200 : 150;
		progress.set(target, { duration: dur, easing: easeOut });
	});

	// Escape hands focus back to the trigger and closes at once; an outside
	// press leaves focus where the press put it and folds the panel away.
	useDismiss({
		open: () => open,
		onDismiss: (reason) => (reason === 'escape' ? close(false, true) : setOpen(false)),
		isInside: (target) => Boolean(rootEl?.contains(target)),
		layerEl: () => rootEl
	});

	const ctx = $state<SelectContextValue>(untrack(() => ({
		value: undefined,
		open: false,
		setOpen,
		select,
		register,
		unregister,
		labelFor: (v) => (v === undefined ? undefined : labels.get(v)?.label),
		rows: [],
		close,
		instant: false,
		reduce: false,
		progress,
		triggerId: `${baseId}-trigger`,
		listId: `${baseId}-list`,
		disabled,
		placement: 'bottom',
		setPlacement: (p) => {
			placement = p;
		}
	})));

	$effect(() => {
		ctx.value = current;
		ctx.open = open;
		ctx.instant = instant;
		ctx.reduce = reduceNow();
		ctx.disabled = disabled;
		ctx.placement = placement;
		ctx.rows = rows;
	});

	setContext(SELECT_KEY, ctx);
</script>

<div bind:this={rootEl} class={cn('relative', className)}>
	{@render children?.()}
</div>
