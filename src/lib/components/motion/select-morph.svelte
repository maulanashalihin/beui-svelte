<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ListboxRow } from '../../hooks/use-listbox.svelte';

	export interface MorphSelectContextValue {
		value: string | undefined;
		open: boolean;
		/** `instant` skips the morph: the keyboard asked for it. */
		setOpen: (open: boolean, quiet?: boolean, instant?: boolean) => void;
		select: (value: string, instant?: boolean) => void;
		/** Whether the latest open or close skips its animation. */
		instant: boolean;
		register: (value: string, label: string, disabled: boolean) => void;
		unregister: (value: string) => void;
		labelFor: (value: string | undefined) => string | undefined;
		rows: ListboxRow[];
		/** Closes the panel; focus inside it returns to the trigger. */
		close: (quiet?: boolean, instant?: boolean) => void;
		triggerId: string;
		listId: string;
		headerId: string;
		layoutId: string;
		placeholder: string;
		setPlaceholder: (p: string) => void;
		reduce: boolean;
		progress: { readonly current: number };
		disabled: boolean;
		/** The trigger button element, registered by the trigger part. */
		triggerEl: HTMLButtonElement | null;
	}

	export interface MorphSelectActiveContext {
		activeId: string | undefined;
		glide: boolean;
		setActive: (id: string) => void;
	}

	export const MORPH_SELECT_KEY = 'beui-morph-select';
	export const MORPH_SELECT_ACTIVE_KEY = 'beui-morph-select-active';

	export interface MorphSelectProps {
		/** The selected value (`bind:value`). */
		value?: string;
		/** The initial value when uncontrolled. */
		defaultValue?: string;
		/** Called with the option's value when the user picks one. */
		onValueChange?: (value: string) => void;
		/**
		 * Controlled open state of the panel (`bind:open`). React keeps this
		 * internal; the Svelte port exposes it like the unfold `Select`.
		 */
		open?: boolean;
		/** Uncontrolled initial open state. Default false. */
		defaultOpen?: boolean;
		/** Called with the next open state when the panel opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Disable the trigger so the panel cannot open. Default: false */
		disabled?: boolean;
		/** Play open and close swishes and a select on a pick. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	// Shared-layout morph springs, converted to Svelte's 0..1 per-frame model:
	// ω = 2π/duration per second, ζ from the bounce (0.22 ≈ 22% overshoot →
	// ζ ≈ 0.43; 0 → critically damped), k = (ω/60)², c = 2ζ(ω/60).
	const MORPH_OPEN = { stiffness: 0.044, damping: 0.18 };
	// The fold back into the trigger: shorter than the open and without bounce,
	// so the panel settles as it leaves instead of wobbling out.
	const MORPH_CLOSE = { stiffness: 0.089, damping: 0.6 };
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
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
	}: MorphSelectProps = $props();

	const reduceHook = useReducedMotion();
	const baseId = untrack(() => `beui-morph-select-${Math.random().toString(36).slice(2, 10)}`);

	let rootEl = $state<HTMLDivElement | null>(null);
	let internalOpen = $state(untrack(() => defaultOpen));
	let internal = $state<string | undefined>(untrack(() => defaultValue));
	let labels = $state(new Map<string, { label: string; disabled: boolean }>());
	let placeholder = $state('Select');
	let instant = $state(false);
	let restoreFocus = $state(false);

	const current = $derived(valueProp === undefined ? internal : valueProp);
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	// One progress value drives the morph: 0 at the trigger pill, 1 at the
	// full panel. The trigger stays mounted underneath while the panel's clip
	// reveals over it, so the close is the same path played backwards.
	const progress = new Spring(
		untrack(() => (openProp === undefined ? (defaultOpen ? 1 : 0) : 0)),
		{ ...MORPH_OPEN }
	);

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

	function close(quiet = false, now = false) {
		if (rootEl?.contains(document.activeElement)) restoreFocus = true;
		setOpen(false, quiet, now);
	}

	// The trigger is inert while the panel covers it, so focus can only go
	// back once the close has committed and it is live again.
	$effect(() => {
		if (open || !restoreFocus) return;
		restoreFocus = false;
		document.getElementById(`${baseId}-trigger`)?.focus();
	});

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

	$effect(() => {
		const target = open ? 1 : 0;
		if (instant || reduceHook.current) {
			void progress.set(target, { instant: true });
			return;
		}
		const params = target === 1 ? MORPH_OPEN : MORPH_CLOSE;
		progress.stiffness = params.stiffness;
		progress.damping = params.damping;
		progress.target = target;
	});

	// Escape closes at once; an outside press folds the panel back.
	useDismiss({
		open: () => open,
		onDismiss: (reason) => (reason === 'escape' ? close(false, true) : setOpen(false)),
		isInside: (target) => Boolean(rootEl?.contains(target)),
		layerEl: () => rootEl
	});

	const ctx = $state<MorphSelectContextValue>(
		untrack(() => ({
			value: current,
			open,
			setOpen,
			select,
			instant: false,
			register,
			unregister,
			labelFor: (v: string | undefined) => (v === undefined ? undefined : labels.get(v)?.label),
			rows: [],
			close,
			triggerId: `${baseId}-trigger`,
			listId: `${baseId}-list`,
			headerId: `${baseId}-header`,
			layoutId: `${baseId}-surface`,
			placeholder: 'Select',
			setPlaceholder: (p: string) => {
				placeholder = p;
			},
			reduce: false,
			progress,
			disabled,
			triggerEl: null
		}))
	);

	$effect(() => {
		ctx.value = current;
		ctx.open = open;
		ctx.instant = instant;
		ctx.placeholder = placeholder;
		ctx.reduce = reduceHook.current;
		ctx.disabled = disabled;
		ctx.rows = rows;
	});

	setContext(MORPH_SELECT_KEY, ctx);
</script>

<div bind:this={rootEl} class={cn('relative', className)}>
	{@render children?.()}
</div>
