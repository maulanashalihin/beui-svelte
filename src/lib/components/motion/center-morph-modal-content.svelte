<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface CenterMorphModalContentProps {
		children?: Snippet;
		/** Accessible name announced by screen readers. */
		ariaLabel: string;
		/** Optional id of descriptive content inside the modal. */
		ariaDescribedBy?: string;
		/** Close on Escape or backdrop press. Default true. */
		dismissible?: boolean;
		/** Render the close control inside the panel's top-right corner. Default true. */
		showCloseButton?: boolean;
		/** Accessible name and tooltip for the close button. Default: "Close modal" */
		closeButtonLabel?: string;
		/** Classes merged onto the modal panel. */
		class?: string;
		/** Classes merged onto the backdrop. */
		backdropClass?: string;
	}
</script>

<script lang="ts">
	import { X } from 'lucide-svelte';
	import { getContext, onDestroy, onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicBezier, easeOut } from '../../easing';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';
	import { CENTER_MORPH_MODAL_KEY, type CenterMorphModalContextValue } from './center-morph-modal.svelte';
	import Tooltip from './tooltip/tooltip.svelte';

	let {
		children,
		ariaLabel,
		ariaDescribedBy,
		dismissible = true,
		showCloseButton = true,
		closeButtonLabel,
		class: className,
		backdropClass
	}: CenterMorphModalContentProps = $props();

	const ctx = getContext<CenterMorphModalContextValue>(CENTER_MORPH_MODAL_KEY);
	if (!ctx) throw new Error('CenterMorphModalContent must be used within <CenterMorphModal>');

	const reduceHook = useReducedMotion();
	const open = $derived(ctx.open);
	const presence = usePresence(
		() => open,
		() => (reduceHook.current ? 170 : 330)
	);

	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});

	let panelEl = $state<HTMLDivElement | null>(null);

	const close = () => ctx.setOpen(false);

	// Tab stays in the panel, Escape closes when dismissible, and focus returns
	// to the trigger that opened it. `clientReady` gates it because the panel
	// only exists once the portal can render.
	useFocusTrap(
		() => open && clientReady,
		() => panelEl,
		{ onEscape: () => { if (dismissible) close(); } }
	);
	useScrollLock(() => open);

	// Complex clip-path strings can snap when a tween resolves its final
	// distance. Keep the radius constant so the whole duration reads as the
	// surface unfolding from its exact center.
	const unfoldEase = cubicBezier(0.2, 0, 0.2, 1);
	const unfold = new Tween(0, { duration: 430, easing: unfoldEase });
	const backdrop = new Tween(0, { duration: 280, easing: easeOut });
	const closeBtn = new Tween(0, { duration: 200, easing: easeOut });
	let closeTimer: ReturnType<typeof setTimeout> | null = null;
	let pressed = $state(false);

	onDestroy(() => {
		if (closeTimer) clearTimeout(closeTimer);
	});

	$effect(() => {
		if (open) {
			void unfold.set(1, {
				duration: reduceHook.current ? 140 : 430,
				easing: reduceHook.current ? easeOut : unfoldEase
			});
			void backdrop.set(1, {
				duration: reduceHook.current ? 100 : 280,
				easing: easeOut
			});
		} else {
			void unfold.set(0, {
				duration: reduceHook.current ? 140 : 300,
				easing: reduceHook.current ? easeOut : unfoldEase
			});
			void backdrop.set(0, {
				duration: reduceHook.current ? 100 : 200,
				easing: easeOut
			});
		}
	});

	// The close control lands a beat after the surface unfolds.
	$effect(() => {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = null;
		}
		if (open) {
			if (reduceHook.current) {
				void closeBtn.set(1, { duration: 120, easing: easeOut });
			} else {
				closeTimer = setTimeout(() => {
					void closeBtn.set(1, { duration: 200, easing: easeOut });
				}, 160);
			}
		} else {
			void closeBtn.set(0, { duration: 100, easing: easeOut });
		}
		return () => {
			if (closeTimer) clearTimeout(closeTimer);
			closeTimer = null;
		};
	});

	const clipInset = $derived(48 * (1 - Math.min(1, Math.max(0, unfold.current))));
	const clipPath = $derived(
		reduceHook.current
			? 'inset(0% 0% 0% 0% round 16px)'
			: `inset(${clipInset}% ${clipInset}% ${clipInset}% ${clipInset}% round 16px)`
	);
	const panelOpacity = $derived(reduceHook.current ? unfold.current : 1);
	const closeOpacity = $derived(Math.min(1, Math.max(0, closeBtn.current)));
	const closeScale = $derived(
		(reduceHook.current ? 1 : 0.8 + 0.2 * closeBtn.current) * (pressed && !reduceHook.current ? 0.95 : 1)
	);
	const closeLabel = $derived(closeButtonLabel ?? ctx.t('close'));
</script>

{#snippet closeTooltip()}
	{closeLabel}
{/snippet}

{#if clientReady && presence.present}
	<div use:portal class="contents">
		<button
			type="button"
			aria-label={ctx.t('dismiss')}
			tabindex={-1}
			disabled={!dismissible}
			inert={!open}
			style="pointer-events: {open ? 'auto' : 'none'}; opacity: {backdrop.current};"
			onclick={close}
			class={cn(
				'pointer-events-auto fixed inset-0 z-[100] h-full w-full cursor-default bg-background/10 backdrop-blur-sm',
				backdropClass
			)}
		></button>

		<!-- `inset-4` rather than `inset-0 p-4`: same content box, but the layer
			stays off the viewport edges. It never takes pointer events, so it
			carries `inert` alone. -->
		<div
			inert={!open}
			class="pointer-events-none fixed inset-4 z-[100] flex items-center justify-center overflow-y-auto drop-shadow-2xl"
		>
			<div class="flex w-full flex-col items-center py-8">
				<div
					bind:this={panelEl}
					id={ctx.contentId}
					role="dialog"
					aria-modal="true"
					aria-label={ariaLabel}
					aria-describedby={ariaDescribedBy}
					tabindex={-1}
					inert={!open}
					style="pointer-events: {open ? 'auto' : 'none'}; clip-path: {clipPath}; opacity: {panelOpacity};"
					class={cn(
						'pointer-events-auto relative w-full max-w-[26rem] origin-center overflow-hidden rounded-2xl border border-border bg-background will-change-[clip-path]',
						className
					)}
				>
					{@render children?.()}

					{#if showCloseButton}
						<Tooltip content={closeTooltip} side="left">
							<button
								type="button"
								aria-label={closeLabel}
								onclick={close}
								onpointerdown={() => (pressed = true)}
								onpointerup={() => (pressed = false)}
								onpointerleave={() => (pressed = false)}
								onpointercancel={() => (pressed = false)}
								style="opacity: {closeOpacity}; transform: scale({closeScale});"
								class="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.05] text-muted-foreground transition-colors hover:bg-foreground/[0.08] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
							>
								<X class="h-4 w-4" aria-hidden="true" />
							</button>
						</Tooltip>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
