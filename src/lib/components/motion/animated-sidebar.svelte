<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { AnimatedSidebarMessages as SidebarMessages } from './animated-sidebar/context.svelte';

	export {
		animatedSidebarMessages,
		type AnimatedSidebarMessages,
		type SidebarCollapsible,
		type SidebarSide,
		type SidebarState,
		type SidebarVariant
	} from './animated-sidebar/context.svelte';

	export interface AnimatedSidebarProviderProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Whether the desktop sidebar is expanded, for controlled use (`bind:open`). */
		open?: boolean;
		/** Whether the desktop sidebar starts expanded when uncontrolled. Default: true */
		defaultOpen?: boolean;
		/** Called with the next value when the desktop sidebar expands or collapses. */
		onOpenChange?: (open: boolean) => void;
		/** Whether the mobile drawer is open, for controlled use (`bind:openMobile`). */
		openMobile?: boolean;
		/** Whether the mobile drawer starts open when uncontrolled. Default: false */
		defaultOpenMobile?: boolean;
		/** Called with the next value when the mobile drawer opens or closes. */
		onOpenMobileChange?: (open: boolean) => void;
		/** Override any built-in string. */
		labels?: Partial<SidebarMessages>;
		/** Classes merged onto the wrapper element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import {
		ANIMATED_SIDEBAR_KEY,
		animatedSidebarMessages as sidebarDefaults,
		type AnimatedSidebarContextValue
	} from './animated-sidebar/context.svelte';
	import { useIsMobile } from './animated-sidebar/use-is-mobile.svelte';

	const SIDEBAR_KEYBOARD_SHORTCUT = 'b';

	let {
		open: openProp = $bindable(),
		defaultOpen = true,
		onOpenChange,
		openMobile: openMobileProp = $bindable(),
		defaultOpenMobile = false,
		onOpenMobileChange,
		labels,
		class: className,
		children,
		style,
		...rest
	}: AnimatedSidebarProviderProps = $props();

	const t = useMessages('animatedSidebar', sidebarDefaults, () => labels);
	const mobileHook = useIsMobile();
	const reduceHook = useReducedMotion();
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));

	let internalOpen = $state(untrack(() => defaultOpen));
	let internalOpenMobile = $state(untrack(() => defaultOpenMobile));
	const desktopOpen = $derived(openProp === undefined ? internalOpen : openProp);
	const mobileOpen = $derived(openMobileProp === undefined ? internalOpenMobile : openMobileProp);
	const sidebarState = $derived(desktopOpen ? 'expanded' : 'collapsed');

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	function setOpenMobile(next: boolean) {
		if (openMobileProp === undefined) internalOpenMobile = next;
		else openMobileProp = next;
		onOpenMobileChange?.(next);
	}

	function toggleSidebar() {
		if (mobileHook.current) setOpenMobile(!mobileOpen);
		else setOpen(!desktopOpen);
	}

	// ⌘B / Ctrl+B toggles the sidebar for the current breakpoint.
	$effect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				event.key.toLowerCase() === SIDEBAR_KEYBOARD_SHORTCUT &&
				(event.metaKey || event.ctrlKey)
			) {
				event.preventDefault();
				toggleSidebar();
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	const ctx = $state<AnimatedSidebarContextValue>(
		untrack(() => ({
			isMobile: false,
			layoutId: `${uid}-active`,
			open: desktopOpen,
			openMobile: mobileOpen,
			reduce: false,
			setOpen,
			setOpenMobile,
			sidebarState,
			toggleSidebar,
			triggerEl: null,
			t: (key) => t(key)
		}))
	);
	$effect(() => {
		ctx.isMobile = mobileHook.current;
		ctx.open = desktopOpen;
		ctx.openMobile = mobileOpen;
		ctx.reduce = reduceHook.current;
		ctx.sidebarState = sidebarState;
	});
	setContext(ANIMATED_SIDEBAR_KEY, ctx);
</script>

<div
	{...rest}
	data-slot="sidebar-wrapper"
	data-state={desktopOpen ? 'expanded' : 'collapsed'}
	style="--sidebar-width: 16rem; --sidebar-width-icon: 4.25rem; --sidebar-width-mobile: 18rem; {style ??
		''}"
	class={cn('group/sidebar-wrapper flex min-h-svh w-full min-w-0', className)}
>
	{@render children?.()}
</div>
