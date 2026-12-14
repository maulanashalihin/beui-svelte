<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface ContextMenuContentProps {
		children?: Snippet;
		/** Classes merged onto the menu panel. */
		class?: string;
		/** Accessible name for the menu. Default: "Context menu" */
		ariaLabel?: string;
	}

	const VIEWPORT_PADDING = 8;
	const MORPH_MS = 300;
	const EXIT_MS = 200;

	function clamp(value: number, min: number, max: number) {
		return Math.min(Math.max(value, min), max);
	}

	/** Insets that collapse the panel onto the point it opened from. */
	function collapsedInsets(
		origin: { x: number; y: number },
		size: { width: number; height: number }
	) {
		const half = 8;
		return {
			top: clamp(origin.y - half, 0, size.height),
			right: clamp(size.width - origin.x - half, 0, size.width),
			bottom: clamp(size.height - origin.y - half, 0, size.height),
			left: clamp(origin.x - half, 0, size.width)
		};
	}
</script>

<script lang="ts">
	import { getContext, onDestroy, onMount } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { easeOut } from '../../easing';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { portal } from '../../portal';
	import { cn } from '../../utils';
	import { CONTEXT_MENU_KEY, type ContextMenuContextValue } from './context-menu.svelte';
	import { createMenuNavigation, enabledItems } from './menu/use-menu-navigation';

	let { children, class: className, ariaLabel }: ContextMenuContentProps = $props();

	const ctx = getContext<ContextMenuContextValue>(CONTEXT_MENU_KEY);
	if (!ctx) throw new Error('ContextMenuContent must be used within <ContextMenu>');

	let clientReady = $state(false);
	onMount(() => {
		clientReady = true;
	});

	const instant = $derived(ctx.reduce || ctx.modality === 'keyboard');
	const presence = usePresence(
		() => ctx.open,
		() => (ctx.modality === 'keyboard' ? 0 : ctx.reduce ? 120 : EXIT_MS + 20)
	);

	let panelEl = $state<HTMLDivElement | null>(null);
	let innerEl = $state<HTMLDivElement | null>(null);
	let position = $state({ x: 0, y: 0 });
	let origin = $state({ x: 0, y: 0 });
	let size = $state({ width: 0, height: 0 });
	let morphReady = $state(false);

	const navigate = createMenuNavigation();
	onDestroy(() => navigate.destroy());

	const morph = new Tween(0, { duration: MORPH_MS, easing: easeOut });

	$effect(() => {
		ctx.contentEl = panelEl;
		return () => {
			if (ctx.contentEl === panelEl) ctx.contentEl = null;
		};
	});

	// Measure and place the panel for this invocation, then let the collapsed
	// clip paint once before expanding it (React's double-rAF preparation).
	$effect(() => {
		if (!presence.isPresent) return;
		const panel = panelEl;
		if (!panel) return;
		const point = ctx.point;

		const rect = panel.getBoundingClientRect();
		const left = Math.max(
			VIEWPORT_PADDING,
			Math.min(
				Math.max(point.x, VIEWPORT_PADDING),
				window.innerWidth - rect.width - VIEWPORT_PADDING
			)
		);
		const top = Math.max(
			VIEWPORT_PADDING,
			Math.min(
				Math.max(point.y, VIEWPORT_PADDING),
				window.innerHeight - rect.height - VIEWPORT_PADDING
			)
		);

		position = { x: left, y: top };
		size = { width: rect.width, height: rect.height };
		origin = {
			x: clamp(point.x - left, 12, Math.max(12, rect.width - 12)),
			y: clamp(point.y - top, 12, Math.max(12, rect.height - 12))
		};
		morphReady = false;

		if (instant) {
			void morph.set(1, { duration: 0 });
			morphReady = true;
			return;
		}
		void morph.set(0, { duration: 0 });

		let openFrame = 0;
		const prepareFrame = requestAnimationFrame(() => {
			openFrame = requestAnimationFrame(() => {
				morphReady = true;
				void morph.set(1, {
					duration: ctx.reduce ? 100 : MORPH_MS,
					easing: easeOut
				});
			});
		});
		return () => {
			cancelAnimationFrame(prepareFrame);
			cancelAnimationFrame(openFrame);
		};
	});

	// Closing folds the panel back into the point it opened from, faster than
	// it grew — unless a key press closed it, which skips the exit entirely.
	$effect(() => {
		const isOpen = ctx.open;
		const present = presence.present;
		if (isOpen || !present) return;
		if (ctx.modality === 'keyboard') {
			void morph.set(0, { duration: 0 });
		} else {
			void morph.set(0, { duration: ctx.reduce ? 100 : EXIT_MS, easing: easeOut });
		}
	});

	// Focus the first enabled row once the panel is up.
	$effect(() => {
		if (!presence.isPresent) return;
		const panel = panelEl;
		if (!panel) return;
		const frame = requestAnimationFrame(() => {
			const first = enabledItems(panel)[0];
			first?.focus({ preventScroll: true });
		});
		return () => cancelAnimationFrame(frame);
	});

	// Shared highlight rect, spring-glided between rows (layoutId in React).
	const hlOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const hlX = new Spring(0, hlOpts);
	const hlY = new Spring(0, hlOpts);
	const hlW = new Spring(0, hlOpts);
	const hlH = new Spring(0, hlOpts);
	let hlVisible = $state(false);
	let hlTone = $state<'default' | 'destructive'>('default');
	let resizeTick = $state(0);

	$effect(() => {
		const inner = innerEl;
		if (!inner || !presence.present) return;
		const observer = new ResizeObserver(() => {
			resizeTick++;
		});
		observer.observe(inner);
		return () => observer.disconnect();
	});

	$effect(() => {
		void resizeTick;
		const panel = panelEl;
		const inner = innerEl;
		const activeId = ctx.activeId;
		if (!panel || !inner || !activeId || !presence.isPresent) {
			hlVisible = false;
			return;
		}
		const item = Array.from(
			panel.querySelectorAll<HTMLElement>('[data-menu-item]')
		).find((node) => node.id === activeId);
		if (!item) {
			hlVisible = false;
			return;
		}
		hlTone = item.dataset.tone === 'destructive' ? 'destructive' : 'default';
		const pr = inner.getBoundingClientRect();
		const ir = item.getBoundingClientRect();
		const tx = ir.left - pr.left + inner.scrollLeft;
		const ty = ir.top - pr.top + inner.scrollTop;
		const instantJump = instant || ctx.reduce || !ctx.glide || !hlVisible;
		if (instantJump) {
			void hlX.set(tx, { instant: true });
			void hlY.set(ty, { instant: true });
			void hlW.set(ir.width, { instant: true });
			void hlH.set(ir.height, { instant: true });
		} else {
			hlX.target = tx;
			hlY.target = ty;
			hlW.target = ir.width;
			hlH.target = ir.height;
		}
		hlVisible = true;
	});

	const progress = $derived(clamp(morph.current, 0, 1));
	const insets = $derived(collapsedInsets(origin, size));
	const clipPath = $derived.by(() => {
		if (instant && ctx.open) return 'inset(0px 0px 0px 0px round 12px)';
		const t = 1 - progress;
		return `inset(${insets.top * t}px ${insets.right * t}px ${insets.bottom * t}px ${insets.left * t}px round ${10 + 2 * progress}px)`;
	});
	const opacity = $derived(progress);

	function onPanelKeyDown(event: KeyboardEvent) {
		// Set before the key moves focus, so the highlight it lands on jumps.
		ctx.setGlide(false);
		if (event.key === 'Escape') {
			event.preventDefault();
			ctx.closeFromKey();
			ctx.triggerEl?.focus();
			return;
		}
		if (event.key === 'Tab') {
			ctx.closeFromKey();
			return;
		}
		navigate.navigate(event, panelEl);
	}
</script>

{#if clientReady && presence.present}
	<div
		use:portal
		data-context-menu-portal=""
		inert={!presence.isPresent}
		style="left: {position.x}px; top: {position.y}px; pointer-events: {presence.isPresent
			? 'auto'
			: 'none'};"
		class="fixed z-[100] [filter:drop-shadow(0_8px_12px_rgb(0_0_0/0.12))]"
	>
		<div
			bind:this={panelEl}
			id={ctx.menuId}
			data-level={ctx.menuId}
			role="menu"
			aria-label={ariaLabel ?? ctx.t('label')}
			data-morph-ready={morphReady ? 'true' : 'false'}
			tabindex={-1}
			onkeydown={onPanelKeyDown}
			onpointermove={(event) => {
				if (event.pointerType !== 'touch') ctx.setGlide(true);
			}}
			oncontextmenu={(event) => event.preventDefault()}
			style="clip-path: {clipPath}; opacity: {opacity};"
			class={cn(
				'min-w-56 overflow-hidden rounded-2xl border border-border bg-background p-2 text-foreground outline-none',
				className
			)}
		>
			<div bind:this={innerEl} class="relative">
				{#if hlVisible}
					<span
						aria-hidden="true"
						class={cn(
							'pointer-events-none absolute top-0 left-0 z-0 rounded-lg',
							hlTone === 'destructive' ? 'bg-destructive/10' : 'bg-foreground/[0.07]'
						)}
						style="width: {hlW.current}px; height: {hlH.current}px; transform: translate({hlX.current}px, {hlY.current}px);"
					></span>
				{/if}
				<div class="relative z-10">
					{@render children?.()}
				</div>
			</div>
		</div>
	</div>
{/if}
