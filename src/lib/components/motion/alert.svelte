<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';

	export type AlertVariant = 'default' | 'info' | 'success' | 'warning' | 'destructive';

	export type AlertState = {
		open: boolean;
		variant: AlertVariant;
		setOpen: (open: boolean) => void;
		dismiss: () => void;
	};

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const alertMessages = {
		dismiss: 'Dismiss alert'
	};

	export type AlertMessages = typeof alertMessages;

	export const ALERT_KEY = 'beui-alert';

	export interface AlertContextValue extends AlertState {
		reduce: boolean;
		t: (key: 'dismiss', values?: Record<string, string | number>) => string;
	}

	/** Shared visibility and variant for custom alert children. */
	export function useAlert(): AlertState {
		const ctx = getContext<AlertContextValue>(ALERT_KEY);
		if (!ctx) throw new Error('useAlert must be used within <Alert>');
		return ctx;
	}

	export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		/** Color and icon tone. Default: "default" */
		variant?: AlertVariant;
		/** Whether the alert shows, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the alert starts shown when uncontrolled. Default: true */
		defaultOpen?: boolean;
		/** Called with the new state when the alert shows or is dismissed. */
		onOpenChange?: (open: boolean) => void;
		/** Focus this element when closing hides the currently focused alert control. */
		returnFocusEl?: HTMLElement | null;
		/** Layout classes for the inner row, separate from the animated surface. */
		contentClass?: string;
		/** Defaults to alert for warning/destructive, and status for other variants. */
		role?: 'alert' | 'status';
		/** Override any built-in string. */
		labels?: Partial<AlertMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** The surface element itself, for `bind:this` consumers. */
		element?: HTMLDivElement;
		children?: Snippet;
	}

	const VARIANT_CLASS: Record<AlertVariant, string> = {
		default: 'bg-background text-foreground',
		info: 'bg-primary/5 text-primary',
		success: 'bg-emerald-500/5 text-emerald-700 dark:text-emerald-400',
		warning: 'bg-amber-500/5 text-amber-800 dark:text-amber-300',
		destructive: 'bg-destructive/5 text-destructive'
	};
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { setContext, untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		variant = 'default',
		open: openProp = $bindable(),
		defaultOpen = true,
		onOpenChange,
		returnFocusEl,
		contentClass,
		class: className,
		children,
		role,
		style,
		element = $bindable(),
		labels,
		'aria-hidden': ariaHiddenProp,
		...rest
	}: AlertProps = $props();

	const t = useMessages('alert', alertMessages, () => labels);
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);
	const resolvedRole = $derived(
		role ?? (variant === 'warning' || variant === 'destructive' ? 'alert' : 'status')
	);

	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpenState(next: boolean) {
		if (next === open) return;
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}
	const dismiss = () => setOpenState(false);

	const ctx = $state<AlertContextValue>(untrack(() => ({
		open: false,
		variant,
		reduce: false,
		setOpen: setOpenState,
		dismiss,
		t: (key, values) => t(key, values)
	})));
	$effect(() => {
		ctx.open = open;
		ctx.variant = variant;
		ctx.reduce = reduce;
	});
	setContext(ALERT_KEY, ctx);

	const presence = usePresence(() => open, () => 160);

	// Return focus when closing hides the focused control inside the alert.
	$effect(() => {
		if (!open && element?.contains(document.activeElement)) {
			returnFocusEl?.focus({ preventScroll: true });
		}
	});

	// Enter/exit opacity + rise; layout height collapses on exit via Tween.
	const fade = new Tween(0, { duration: 180, easing: easeOut });
	let surfaceH = $state<number | null>(null);
	$effect(() => {
		if (open) fade.set(1, { duration: reduce ? 0 : 180, easing: easeOut });
		else fade.set(0, { duration: reduce ? 0 : 120, easing: easeOut });
	});
	$effect(() => {
		if (open && element) surfaceH = element.offsetHeight;
	});
	const exitOpacity = (p: number) => p;
</script>

{#snippet inner()}
	<div
		class={cn('flex min-w-0 items-start gap-3', contentClass)}
		style="transform-origin: 0 0;"
	>
		{@render children?.()}
	</div>
{/snippet}

{#if presence.present}
	<div
		bind:this={element}
		{...rest}
		role={resolvedRole}
		aria-hidden={!presence.isPresent || ariaHiddenProp || undefined}
		inert={!presence.isPresent}
		data-slot="alert"
		data-variant={variant}
		data-state={presence.isPresent ? 'open' : 'closed'}
		class={cn(
			'relative w-full overflow-hidden rounded-2xl p-4 text-sm transition-colors duration-200',
			VARIANT_CLASS[variant],
			className
		)}
		style="{style ? `${style};` : ''} transform-origin: 0 0; opacity: {fade.current}; transform: translateY({reduce
			? 0
			: open
				? (1 - fade.current) * -6
				: -6 * (1 - fade.current)}px); pointer-events: {presence.isPresent ? 'auto' : 'none'};{!open &&
		surfaceH !== null
			? ` height: ${Math.max(0, surfaceH * fade.current)}px; padding-top: ${16 * fade.current}px; padding-bottom: ${16 * fade.current}px;`
			: ''}"
	>
		{@render inner()}
	</div>
{/if}
