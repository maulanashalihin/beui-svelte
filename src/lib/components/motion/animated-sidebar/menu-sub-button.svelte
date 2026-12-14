<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface AnimatedSidebarMenuSubButtonProps {
		/** The row's label content. */
		children?: Snippet;
		/** Leading icon. Defaults to a small dot. */
		icon?: Snippet;
		/** Renders a link to this URL instead of a button. */
		href?: string;
		/** Marks the row as the current page. Default: false */
		isActive?: boolean;
		/** Dims the row and blocks selection. Default: false */
		disabled?: boolean;
		/** Closes the mobile sidebar after selecting. Default: true */
		closeOnSelect?: boolean;
		/** Link target, used with `href`. */
		target?: '_blank' | '_self' | '_parent' | '_top';
		/** Link rel, used with `href`. Defaults to "noreferrer noopener" for "_blank". */
		rel?: string;
		/** Called when the row is clicked and not disabled. */
		onSelect?: () => void;
		/** Classes merged onto the button or link. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { cn } from '../../../utils';
	import { useAnimatedSidebar } from './context.svelte';

	let {
		children,
		icon,
		href,
		isActive = false,
		disabled = false,
		closeOnSelect = true,
		target,
		rel,
		onSelect,
		class: className
	}: AnimatedSidebarMenuSubButtonProps = $props();

	const ctx = useAnimatedSidebar();

	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		const targetScale = pressed && !ctx.reduce && !disabled ? 0.98 : 1;
		if (ctx.reduce) void pressScale.set(targetScale, { instant: true });
		else pressScale.target = targetScale;
	});

	function select(event: MouseEvent) {
		if (disabled) {
			event.preventDefault();
			return;
		}
		onSelect?.();
		if (ctx.isMobile && closeOnSelect) ctx.setOpenMobile(false);
	}

	const pressHandlers = {
		onpointerdown: () => {
			if (!disabled) pressed = true;
		},
		onpointerup: () => (pressed = false),
		onpointerleave: () => (pressed = false),
		onpointercancel: () => (pressed = false)
	};

	const interactiveClass = () =>
		cn(
			'flex min-h-8 w-full min-w-0 items-center gap-2 rounded-full px-3 text-left text-xs outline-none',
			'text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground',
			'focus-visible:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring',
			isActive && 'bg-muted/70 text-foreground',
			disabled && 'cursor-not-allowed opacity-40',
			className
		);
</script>

{#snippet content()}
	<span aria-hidden="true" class="grid size-4 shrink-0 place-items-center">
		{#if icon}
			{@render icon()}
		{:else}
			<span class="size-1 rounded-full bg-current"></span>
		{/if}
	</span>
	<span class="min-w-0 flex-1 truncate">{@render children?.()}</span>
{/snippet}

{#if href}
	<a
		{href}
		{target}
		rel={rel ?? (target === '_blank' ? 'noreferrer noopener' : undefined)}
		aria-current={isActive ? 'page' : undefined}
		aria-disabled={disabled || undefined}
		tabindex={disabled ? -1 : undefined}
		onclick={select}
		{...pressHandlers}
		style="transform: scale({pressScale.current});"
		class={interactiveClass()}
	>
		{@render content()}
	</a>
{:else}
	<button
		type="button"
		disabled={disabled}
		aria-current={isActive ? 'page' : undefined}
		onclick={select}
		{...pressHandlers}
		style="transform: scale({pressScale.current});"
		class={interactiveClass()}
	>
		{@render content()}
	</button>
{/if}
