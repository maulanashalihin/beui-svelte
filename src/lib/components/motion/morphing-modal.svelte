<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const morphingModalMessages = {
		close: 'Close modal'
	};

	export type MorphingModalMessages = typeof morphingModalMessages;

	export interface MorphingModalProps {
		/** Which view is currently shown. `null` closes the modal. */
		viewId: string | null;
		/** Called on Escape or a backdrop press. Set `viewId` to null to close. */
		onClose: () => void;
		children?: Snippet;
		/** "bottom" anchors to the viewport bottom (mobile-like). "center" centers vertically. */
		placement?: 'bottom' | 'center';
		/**
		 * Accessible name for the dialog. Without it, the dialog is named by the
		 * first heading in the current view.
		 */
		ariaLabel?: string;
		/** Classes merged onto the dialog panel. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<MorphingModalMessages>;
	}
</script>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_PANEL } from '../../ease';
	import { easeOut } from '../../easing';
	import { focusablesIn } from '../../focusable';
	import { useFocusTrap } from '../../hooks/use-focus-trap.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useScrollLock } from '../../hooks/use-scroll-lock.svelte';
	import { cn } from '../../utils';

	let {
		viewId,
		onClose,
		children,
		placement = 'bottom',
		ariaLabel,
		class: className,
		labels
	}: MorphingModalProps = $props();

	const t = useMessages('morphingModal', morphingModalMessages, () => labels);
	const reduceHook = useReducedMotion();
	const open = $derived(viewId !== null);
	const uid = untrack(() => `beui-morphing-modal-${Math.random().toString(36).slice(2, 10)}`);

	const presence = usePresence(
		() => open,
		() => 190
	);

	useFocusTrap(
		() => open,
		() => panelEl,
		{ onEscape: () => onClose?.() }
	);
	useScrollLock(() => open);

	let panelEl = $state<HTMLDivElement | null>(null);
	let viewEl = $state<HTMLDivElement | null>(null);
	let headingId = $state<string | undefined>(undefined);
	let outgoing = $state<{ html: string; height: number; mode: 'switch' | 'exit' } | null>(null);
	let heightAnim = $state(false);

	// Panel entrance springs (React's SPRING_PANEL); the exit is a short tween
	// to the same folded pose, so closing captures the spring where it is.
	const panelSpring = new Spring(0, {
		stiffness: SPRING_PANEL.stiffness / SPRING_PANEL.mass,
		damping: SPRING_PANEL.damping / SPRING_PANEL.mass
	});
	const exitProg = new Tween(1, { duration: 180, easing: easeOut });
	const backdropProg = new Tween(0, { duration: 200, easing: easeOut });
	const outProg = new Tween(1, { duration: 160, easing: easeOut });
	const heightTween = new Tween(0, { duration: 350, easing: easeOut });

	let wasOpen = false;
	$effect(() => {
		const isOpen = open;
		if (isOpen) {
			if (!wasOpen) {
				panelSpring.target = 1;
				void exitProg.set(untrack(() => panelSpring.current), { duration: 0 });
			}
		} else if (wasOpen) {
			const start = untrack(() => panelSpring.current);
			panelSpring.target = start;
			void exitProg.set(start, { duration: 0 });
			void exitProg.set(0, { duration: 180, easing: easeOut });
		}
		wasOpen = isOpen;
	});

	$effect(() => {
		if (open) void backdropProg.set(1, { duration: 200, easing: easeOut });
		else void backdropProg.set(0, { duration: 150, easing: easeOut });
	});

	const enterY = $derived(reduceHook.current ? 0 : placement === 'bottom' ? 40 : 20);
	const enterScale = $derived(reduceHook.current ? 1 : 0.97);
	const panelProg = $derived(open ? panelSpring.current : exitProg.current);
	const panelOpacity = $derived(Math.min(1, Math.max(0, panelProg)));
	const panelY = $derived((1 - panelProg) * enterY);
	const panelScale = $derived(enterScale + (1 - enterScale) * panelProg);

	// View switching: React's AnimatePresence keeps the outgoing view mounted
	// (and the panel morphs height to the incoming one). A Svelte snippet
	// re-renders the *new* view immediately, so the outgoing pose is kept as
	// a snapshot of the last view's HTML, captured continuously below.
	// Ids are stripped so a heading id never exists twice during the fade.
	function stripIds(html: string) {
		return html.replace(/\sid="[^"]*"/g, '').replace(/\sid='[^']*'/g, '');
	}

	let snapshotHtml = '';
	let snapshotHeight = 0;
	let prevView: string | null = untrack(() => viewId);
	let heightTimer: ReturnType<typeof setTimeout> | null = null;
	let outTimer: ReturnType<typeof setTimeout> | null = null;

	onDestroy(() => {
		if (heightTimer) clearTimeout(heightTimer);
		if (outTimer) clearTimeout(outTimer);
	});

	$effect(() => {
		const current = viewId;
		if (current === prevView) return;
		const previous = prevView;
		if (previous !== null && snapshotHtml) {
			if (current === null) {
				outgoing = { html: snapshotHtml, height: snapshotHeight, mode: 'exit' };
				heightAnim = false;
			} else {
				outgoing = { html: snapshotHtml, height: snapshotHeight, mode: 'switch' };
				const newHeight = untrack(() => viewEl)?.offsetHeight ?? 0;
				if (snapshotHeight > 0 && newHeight > 0 && newHeight !== snapshotHeight) {
					void heightTween.set(snapshotHeight, { duration: 0 });
					void heightTween.set(newHeight, { duration: 350, easing: easeOut });
					heightAnim = true;
					if (heightTimer) clearTimeout(heightTimer);
					heightTimer = setTimeout(() => (heightAnim = false), 380);
				}
				void outProg.set(1, { duration: 0 });
				const outMs = reduceHook.current ? 140 : 160;
				void outProg.set(0, { duration: outMs, easing: easeOut });
				if (outTimer) clearTimeout(outTimer);
				outTimer = setTimeout(() => {
					if (outgoing?.mode === 'switch') outgoing = null;
				}, outMs + 40);
			}
		} else if (current !== null && previous === null) {
			outgoing = null;
			heightAnim = false;
		}

		// The focused control leaves with the old view, so a view change hands
		// focus to the first control of the new one.
		if (current && previous && current !== previous) {
			const panel = untrack(() => panelEl);
			const active = document.activeElement;
			if (panel && (!active || active === document.body || panel.contains(active))) {
				const view = untrack(() => viewEl);
				(focusablesIn(view)[0] ?? panel).focus({ preventScroll: true });
			}
		}
		prevView = current;
	});

	// Keep the snapshot fresh while a view is shown. Defined after the
	// view-change effect so a switch reads the old view's snapshot first.
	$effect(() => {
		const el = viewEl;
		if (!el) return;
		const capture = () => {
			snapshotHtml = stripIds(el.innerHTML);
			snapshotHeight = el.offsetHeight;
		};
		capture();
		const mutations = new MutationObserver(capture);
		mutations.observe(el, { childList: true, subtree: true, characterData: true, attributes: true });
		const resize = new ResizeObserver(capture);
		resize.observe(el);
		return () => {
			mutations.disconnect();
			resize.disconnect();
		};
	});

	// Name the dialog by the current view's first heading unless a label is set.
	$effect(() => {
		const current = viewId;
		const panel = panelEl;
		if (!current || ariaLabel) {
			headingId = undefined;
			return;
		}
		if (!panel) return;
		const view = Array.from(panel.querySelectorAll<HTMLElement>('[data-view]')).find(
			(element) => element.dataset.view === current
		);
		const heading = view?.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
		if (heading && !heading.id) heading.id = `${uid}-${current}-title`;
		headingId = heading?.id;
	});

	function viewIn(
		_node: HTMLElement,
		params: { reduce: boolean }
	): { duration: number; easing: typeof easeOut; css: (t: number) => string } {
		const move = params.reduce ? 0 : 8;
		const blur = params.reduce ? 0 : 4;
		return {
			duration: params.reduce ? 180 : 240,
			easing: easeOut,
			css: (t: number) =>
				`opacity: ${t}; transform: translateY(${(1 - t) * move}px); filter: blur(${(1 - t) * blur}px);`
		};
	}

	const contentHeightStyle = $derived.by(() => {
		if (outgoing?.mode === 'exit' && viewId === null) {
			return `height: ${outgoing.height}px; overflow: hidden;`;
		}
		if (heightAnim) return `height: ${heightTween.current}px; overflow: hidden;`;
		return '';
	});
</script>

<!-- Mounted only while open, and while open the chrome is two fixed siblings
	rather than one wrapper: the backdrop spans the viewport edges but carries
	the scrim colour, and the layer positioning the panel sits inset off every
	edge. Both hang off the presence gate, so interaction releases in the same
	commit that starts the exit rather than when it ends. -->
{#if presence.present}
	<button
		type="button"
		aria-label={t('close')}
		tabindex={-1}
		inert={!open}
		style="pointer-events: {open ? 'auto' : 'none'}; opacity: {backdropProg.current};"
		onclick={onClose}
		class="pointer-events-auto fixed inset-0 z-[80] bg-background/5 [backdrop-filter:blur(10px)_saturate(140%)] [-webkit-backdrop-filter:blur(10px)_saturate(140%)]"
	></button>

	<div
		inert={!open}
		class={cn(
			'pointer-events-none fixed inset-4 z-[80] flex justify-center',
			placement === 'bottom' ? 'items-end pb-4' : 'items-center'
		)}
	>
		<div
			bind:this={panelEl}
			role="dialog"
			aria-modal="true"
			aria-label={ariaLabel}
			aria-labelledby={ariaLabel ? undefined : headingId}
			tabindex={-1}
			inert={!open}
			style="pointer-events: {open ? 'auto' : 'none'}; opacity: {panelOpacity}; transform: translateY({panelY}px) scale({panelScale});"
			class={cn(
				'relative w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-background shadow-2xl outline-none will-change-transform',
				className
			)}
		>
			<div class="p-5">
				<div class="relative" style={contentHeightStyle}>
					{#if viewId !== null}
						{#key viewId}
							<div
								bind:this={viewEl}
								data-view={viewId}
								in:viewIn={{ reduce: reduceHook.current }}
							>
								{@render children?.()}
							</div>
						{/key}
					{:else if outgoing?.mode === 'exit'}
						<div aria-hidden="true" inert>
							{@html outgoing.html}
						</div>
					{/if}
					{#if outgoing?.mode === 'switch'}
						<div
							aria-hidden="true"
							inert
							class="pointer-events-none absolute inset-0"
							style="opacity: {outProg.current}; transform: translateY({-(1 - outProg.current) * (reduceHook.current ? 0 : 8)}px); filter: blur({(1 - outProg.current) * (reduceHook.current ? 0 : 4)}px);"
						>
							{@html outgoing.html}
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
