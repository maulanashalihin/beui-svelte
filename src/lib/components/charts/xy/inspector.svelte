<script lang="ts" module>
	export interface XYInspectorProps {
		/** Number of categories (and range steps) to inspect. */
		count: number;
		/** Currently inspected index, or -1 when none. */
		activeIndex: number;
		/** Called with the index under the pointer or keyboard. */
		onActive: (index: number) => void;
		/** Accessible name of the slider. */
		label: string;
		/** Spoken value for an index (the range's `aria-valuetext`). */
		valueText: (index: number) => string;
		/** `point` snaps to the nearest sample (lines); `band` to the slot under the pointer (bars). */
		mode: 'point' | 'band';
		/** `vertical` reads categories top to bottom, for horizontal bars. Default: "horizontal" */
		orientation?: 'horizontal' | 'vertical';
		/** Whether the tooltip readout is open. */
		open: boolean;
		/** Called to open or close the tooltip readout. */
		setOpen: (open: boolean) => void;
		/** Id of the tooltip element the slider is described by while open. */
		tooltipId?: string;
		/** Whether the device has a true hover (mouse / trackpad). */
		canHover: boolean;
		/** Reports a touch drag starting and ending, so marks can track the finger 1:1. */
		onTouchChange?: (touching: boolean) => void;
		/** Classes merged onto the slider element. */
		class?: string;
		/** Inline styles for the slider element. */
		style?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let {
		count,
		activeIndex,
		onActive,
		label,
		valueText,
		mode,
		orientation = 'horizontal',
		open,
		setOpen,
		tooltipId,
		canHover,
		onTouchChange,
		class: className,
		style
	}: XYInspectorProps = $props();

	// Focus from a mouse click is incidental: it must not pin the tooltip open
	// once the pointer leaves. Focus from the keyboard (or keys pressed after a
	// click) is deliberate and keeps it open until blur or Escape.
	let pointerDriven = false;
	let focused = false;
	let mouseFocus = false;
	let last: number | null = null;

	const index = $derived(activeIndex >= 0 ? activeIndex : count - 1);
	const vertical = $derived(orientation === 'vertical');

	function inspectPointer(event: PointerEvent & { currentTarget: HTMLInputElement }) {
		const bounds = event.currentTarget.getBoundingClientRect();
		const length = vertical ? bounds.height : bounds.width;
		if (!length || !count) return;
		const offset = vertical ? event.clientY - bounds.top : event.clientX - bounds.left;
		const fraction = Math.min(1, Math.max(0, offset / length));
		const next =
			mode === 'point'
				? Math.round(fraction * (count - 1))
				: Math.min(count - 1, Math.floor(fraction * count));
		onActive(next);
		if (last !== next) setOpen(true);
		last = next;
	}

	function step(next: number) {
		onActive(Math.min(count - 1, Math.max(0, next)));
		setOpen(true);
	}
</script>

<!--
	One invisible native range over the plot: a single tab stop for keyboard and
assistantive technology, with pointer hit testing that matches the drawn marks.
-->
{#if count}
	<input
		type="range"
		aria-label={label}
		aria-orientation={orientation}
		min={0}
		max={count - 1}
		step={1}
		value={index}
		aria-valuetext={valueText(index)}
		aria-describedby={open && activeIndex >= 0 ? tooltipId : undefined}
		class={cn('absolute m-0 cursor-crosshair touch-pan-y opacity-0', className)}
		{style}
		onfocus={() => {
			focused = true;
			if (!pointerDriven) step(index);
		}}
		onblur={() => {
			focused = false;
			mouseFocus = false;
			pointerDriven = false;
			setOpen(false);
		}}
		onpointerenter={(event) => {
			if (canHover && event.pointerType !== 'touch') inspectPointer(event);
		}}
		onpointermove={(event) => {
			if (event.pointerType === 'touch' ? event.buttons === 1 : canHover || event.buttons === 1)
				inspectPointer(event);
		}}
		onpointerleave={(event) => {
			last = null;
			// Touch fires a leave after every tap; tap-to-inspect stays open.
			const mouse = event.pointerType !== 'touch' && mouseFocus;
			if (!focused || pointerDriven || mouse) setOpen(false);
		}}
		onpointerdown={(event) => {
			pointerDriven = true;
			if (event.pointerType === 'touch') onTouchChange?.(true);
			else mouseFocus = true;
			last = null;
			inspectPointer(event);
		}}
		onpointerup={(event) => {
			if (event.pointerType === 'touch') onTouchChange?.(false);
		}}
		onpointercancel={(event) => {
			pointerDriven = false;
			if (event.pointerType === 'touch') onTouchChange?.(false);
			setOpen(false);
		}}
		onclick={() => {
			// Native range changes finish before click. Release the pointer guard
			// so later assistive-technology changes are accepted.
			pointerDriven = false;
		}}
		onkeydown={(event) => {
			pointerDriven = false;
			mouseFocus = false;
			if (event.key === 'Escape') setOpen(false);
			else if (vertical && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
				// Categories read top to bottom, so Down moves down the list.
				event.preventDefault();
				step(index + (event.key === 'ArrowDown' ? 1 : -1));
			} else if (
				['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(
					event.key
				)
			)
				setOpen(true);
		}}
		onchange={(event) => {
			// Native thumb travel differs from the drawn marks. Pointer hit testing
			// owns pointer gestures; the range owns keyboard and AT input.
			if (pointerDriven) return;
			step(Number(event.currentTarget.value));
		}}
	/>
{/if}
