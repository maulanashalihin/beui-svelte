<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface MorphSelectContentProps {
		/** Classes merged onto the open panel. */
		class?: string;
		children?: Snippet;
	}

	// Trigger and panel header share this row so the morph stays seamless.
	const ROW = 'flex h-10 w-full items-center justify-between gap-2 px-4 text-sm';
	// The open panel is rounded-2xl, the radius every floating list uses.
	const PANEL_RADIUS = 16;
	const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
</script>

<script lang="ts">
	import { ChevronDown } from 'lucide-svelte';
	import { getContext, setContext } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { useListbox } from '../../hooks/use-listbox.svelte';
	import { cn } from '../../utils';
	import {
		MORPH_SELECT_ACTIVE_KEY,
		MORPH_SELECT_KEY,
		type MorphSelectActiveContext,
		type MorphSelectContextValue
	} from './select-morph.svelte';

	let { class: className, children }: MorphSelectContentProps = $props();

	const ctx = getContext<MorphSelectContextValue>(MORPH_SELECT_KEY);
	if (!ctx) throw new Error('MorphSelectContent must be used within <MorphSelect>');

	const label = $derived(ctx.labelFor(ctx.value));

	let listEl = $state<HTMLUListElement | null>(null);
	const listbox = useListbox({
		open: () => ctx.open,
		rows: () => ctx.rows,
		selected: () => ctx.value,
		list: () => listEl
	});
	let glide = $state(true);

	const activeCtx: MorphSelectActiveContext = {
		get activeId() {
			return listbox.activeId;
		},
		get glide() {
			return glide;
		},
		setActive: listbox.moveTo
	};
	setContext(MORPH_SELECT_ACTIVE_KEY, activeCtx);

	const p = $derived(ctx.progress.current);
	const clamped = $derived(clamp01(p));
	// The panel is revealed from the trigger's edge by a clip, so the header
	// row (identical to the trigger row) leads and the list unfolds below it.
	// Percentages throughout, so the morph spring interpolates every edge.
	const clipPath = $derived(`inset(0% 0% ${(1 - clamped) * 100}% 0% round ${PANEL_RADIUS}px)`);
	const chevronRotate = $derived(clamped * 180);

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

	$effect(() => {
		const list = listEl;
		const activeId = listbox.activeId;
		if (!list || !activeId || !ctx.open) {
			hlVisible = false;
			return;
		}
		const item = Array.from(list.querySelectorAll<HTMLElement>('[data-listbox-id]')).find(
			(el) => el.dataset.listboxId === activeId
		);
		if (!item) {
			hlVisible = false;
			return;
		}
		const lr = list.getBoundingClientRect();
		const ir = item.getBoundingClientRect();
		const instantJump = ctx.instant || ctx.reduce || !glide;
		const tx = ir.left - lr.left + list.scrollLeft;
		const ty = ir.top - lr.top + list.scrollTop;
		if (instantJump || !hlVisible) {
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
</script>

<!-- The panel is always mounted (clipped shut while closed) so its items
	keep their label registrations alive for the trigger before first open -
	React renders a hidden copy for the same reason. Its contents stop taking
	clicks and focus as soon as it starts leaving: the gate is on this wrapper,
	never the surface, which itself takes no pointer events. -->
<div
	aria-hidden={!ctx.open || undefined}
	style="clip-path: {clipPath}; border-radius: {PANEL_RADIUS}px; pointer-events: none;"
	class={cn(
		'absolute inset-x-0 top-0 z-30 overflow-hidden border border-border bg-background shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)]',
		className
	)}
>
	<div inert={!ctx.open} style="pointer-events: {ctx.open ? 'auto' : 'none'};">
		<!-- Header mirrors the trigger (continuous morph) and collapses the
			panel back into the trigger when clicked. -->
		<button
			type="button"
			id={ctx.headerId}
			aria-haspopup="listbox"
			aria-expanded={ctx.open}
			aria-controls={ctx.listId}
			onclick={(event) => ctx.close(false, event.detail === 0)}
			class={cn(ROW, 'outline-none')}
		>
			<span
				class={cn('min-w-0 truncate', label ? 'text-foreground' : 'text-muted-foreground')}
			>
				{label ?? ctx.placeholder}
			</span>
			<span
				aria-hidden="true"
				class="text-muted-foreground"
				style="transform: rotate({chevronRotate}deg);"
			>
				<ChevronDown class="h-4 w-4" />
			</span>
		</button>

		<div class="h-px bg-border"></div>

		<ul
			bind:this={listEl}
			id={ctx.listId}
			role="listbox"
			aria-labelledby={ctx.headerId}
			onkeydown={(event) => {
				// Set before the key moves the active option, so its highlight jumps.
				glide = false;
				if (event.key === 'Tab') {
					event.preventDefault();
					ctx.close(false, true);
				} else listbox.onKeyDown(event);
			}}
			onpointermove={(event) => {
				if (event.pointerType !== 'touch') glide = true;
			}}
			class="relative p-2"
		>
			{#if hlVisible}
				<span
					aria-hidden="true"
					class="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-foreground/[0.07]"
					style="width: {hlW.current}px; height: {hlH.current}px; transform: translate({hlX.current}px, {hlY.current}px);"
				></span>
			{/if}
			{@render children?.()}
		</ul>
	</div>
</div>
