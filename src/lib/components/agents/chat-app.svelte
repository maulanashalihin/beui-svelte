<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { AnimatedSidebarMessages } from '../motion/animated-sidebar.svelte';

	/**
	 * Shell width below which a docked sidebar leaves too little room for the
	 * conversation: the default sidebar is 17rem, so under 600px the conversation
	 * pane is left with barely 330px - narrower than a phone.
	 *
	 * Deliberately not AnimatedSidebar's own mobile query: that one asks whether
	 * the *viewport* is a phone (and swaps the sidebar for an off-canvas sheet),
	 * this one asks whether the *shell's own box* - which may be a column, a
	 * split view or a panel inside a much wider page - still fits both panes.
	 */
	export const MIN_DOCKED_WIDTH = 600;

	export interface ChatAppProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Docked sidebar width as a CSS length. Default `17rem`. */
		sidebarWidth?: string;
		/**
		 * Shell width in px under which the sidebar folds off-canvas. Ignored while
		 * `open` is controlled - the consumer owns the state then.
		 */
		collapseSidebarBelow?: number;
		/** Whether the desktop sidebar is expanded, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the desktop sidebar starts expanded when uncontrolled. Default: true */
		defaultOpen?: boolean;
		/** Called with the next state when the desktop sidebar expands or collapses. */
		onOpenChange?: (open: boolean) => void;
		/** Whether the mobile drawer is open, for controlled use. */
		openMobile?: boolean;
		/** Whether the mobile drawer starts open when uncontrolled. Default: false */
		defaultOpenMobile?: boolean;
		/** Called with the next state when the mobile drawer opens or closes. */
		onOpenMobileChange?: (open: boolean) => void;
		/** Inline styles for the root element. `--sidebar-width` is set from `sidebarWidth`. */
		style?: string;
		/** Override any built-in string of the sidebar provider. */
		labels?: Partial<AnimatedSidebarMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { cn } from '../../utils';
	import AnimatedSidebarProvider from '../motion/animated-sidebar.svelte';

	let {
		sidebarWidth = '17rem',
		collapseSidebarBelow = MIN_DOCKED_WIDTH,
		open: openProp = $bindable(),
		defaultOpen,
		onOpenChange,
		openMobile,
		defaultOpenMobile,
		onOpenMobileChange,
		labels,
		class: className,
		style,
		children,
		...rest
	}: ChatAppProps = $props();

	// The provider is always driven controlled from here, so ShellFit can fold
	// the sidebar itself while `open` is uncontrolled. (`useAnimatedSidebar` in
	// React reads the provider's own state; the fit effect below writes through
	// the same props the provider's trigger uses.)
	let internalOpen = $state(untrack(() => defaultOpen ?? true));
	const effectiveOpen = $derived(openProp === undefined ? internalOpen : openProp);
	let effectiveOpenRef = untrack(() => effectiveOpen);
	$effect(() => {
		effectiveOpenRef = effectiveOpen;
	});

	function handleOpenChange(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		onOpenChange?.(next);
	}

	let markerEl = $state<HTMLDivElement | null>(null);
	let narrowRef: boolean | null = null;

	// Folds the sidebar away while the shell is too narrow to carry both panes,
	// and brings it back when it isn't. Only crossings are acted on, so a manual
	// toggle at either size stays put until the shell actually changes shape.
	//
	// Mount is not a crossing in the opening direction: a shell that merely has
	// room says nothing about whether the caller wanted the sidebar open, so the
	// first measurement leaves `defaultOpen` alone. Too narrow at mount *is* the
	// fold condition itself, so that half applies immediately.
	$effect(() => {
		if (openProp !== undefined) return;
		const shell = markerEl?.parentElement;
		if (!shell) return;
		const observer = new ResizeObserver(([entry]) => {
			if (!entry) return;
			const narrow = entry.contentRect.width < collapseSidebarBelow;
			if (narrowRef === narrow) return;
			const first = narrowRef === null;
			narrowRef = narrow;
			if (first && !narrow) return;
			const wanted = !narrow;
			// Already where the shell wants it - saying so again would only be an
			// onOpenChange the caller never asked for.
			if (effectiveOpenRef === wanted) return;
			internalOpen = wanted;
			onOpenChange?.(wanted);
		});
		observer.observe(shell);
		return () => observer.disconnect();
	});
</script>

<AnimatedSidebarProvider
	{...rest}
	open={effectiveOpen}
	onOpenChange={handleOpenChange}
	{openMobile}
	{defaultOpenMobile}
	{onOpenMobileChange}
	{labels}
	style="--sidebar-width: {sidebarWidth};{style ? ` ${style}` : ''}"
	class={cn(
		'min-h-0 w-full overflow-hidden rounded-2xl border border-border bg-background',
		className
	)}
>
	<!-- A controlled `open` is the consumer's to change; fitting the shell
	     would fire an onOpenChange they never asked for. -->
	{#if openProp === undefined}
		<div bind:this={markerEl} class="hidden"></div>
	{/if}
	{@render children?.()}
</AnimatedSidebarProvider>
