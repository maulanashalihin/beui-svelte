<script lang="ts" module>
	import type { Spring as SpringValue } from 'svelte/motion';
	import type { ArcPickerOption as ArcPickerOptionData, ArcPickerSide } from '../arc-picker.svelte';

	export interface ArcPickerOptionProps {
		/** The option this button shows. */
		option: ArcPickerOptionData;
		/** Index of the option in the full list. */
		index: number;
		/** Shared arc position, as a float index. */
		position: SpringValue<number>;
		/** Anchor along the cross axis for vertical sides: px or percent. */
		verticalAnchor: number | string;
		/** Radius of the arc in px. */
		radius: number;
		/** Spacing along the arc in px. */
		itemHeight: number;
		/** Number of options shown through the window. */
		visibleCount: number;
		/** The side the arc bows toward. */
		side: ArcPickerSide;
		/** Whether this option is the selected one. */
		selected: boolean;
		/** Whether the whole picker is disabled. */
		disabled: boolean;
		/** Registers this button element with the picker. */
		setRef: (element: HTMLButtonElement | null) => void;
		/** Called when this option is clicked. */
		onSelect: () => void;
	}

	const clamp = (value: number, min: number, max: number) =>
		Math.min(max, Math.max(min, value));
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let {
		option,
		index,
		position,
		verticalAnchor,
		radius,
		itemHeight,
		visibleCount,
		side,
		selected,
		disabled,
		setRef,
		onSelect
	}: ArcPickerOptionProps = $props();

	const horizontal = $derived(side === 'top' || side === 'bottom');

	// Arc geometry: `index - at` detents from the centre become an angle on the
	// circle; the option sits on the circle and turns tangent to it.
	const transform = $derived.by(() => {
		const at = position.current;
		const angle = clamp(((index - at) * itemHeight) / radius, -1.5, 1.5);
		const bend = radius * (1 - Math.cos(angle));
		const along = radius * Math.sin(angle);
		const x = horizontal ? along : side === 'left' ? bend : -bend;
		const y = horizontal ? (side === 'top' ? bend : -bend) : along;
		const rotation = ((side === 'left' || side === 'bottom' ? -angle : angle) * 180) / Math.PI;
		const anchor = horizontal ? '-50%' : side === 'left' ? '-100%' : '0%';
		return `translate3d(${x}px, ${y}px, 0) translate(${anchor}, -50%) rotate(${rotation}deg)`;
	});
	const opacity = $derived.by(() => {
		const distance = Math.abs(index - position.current);
		return (
			clamp((visibleCount / 2 + 0.5 - distance) / 1.5, 0, 1) *
			(disabled || option.disabled ? 0.35 : 1)
		);
	});
	const pointerEvents = $derived(
		Math.abs(index - position.current) < visibleCount / 2 ? 'auto' : 'none'
	);

	const anchorLeft = $derived(
		horizontal ? '50%' : typeof verticalAnchor === 'number' ? `${verticalAnchor}px` : verticalAnchor
	);
	const transformOrigin = $derived(
		horizontal ? 'center' : side === 'left' ? 'right center' : 'left center'
	);

	let buttonEl = $state<HTMLButtonElement | null>(null);
	$effect(() => {
		setRef(buttonEl);
		return () => setRef(null);
	});
</script>

<button
	bind:this={buttonEl}
	type="button"
	role="radio"
	aria-checked={selected}
	disabled={disabled || option.disabled}
	tabindex={selected && !disabled && !option.disabled ? 0 : -1}
	data-slot="arc-picker-option"
	data-value={option.value}
	data-selected={selected || undefined}
	onclick={(event) => {
		if (!event.defaultPrevented) onSelect();
	}}
	class={cn(
		'absolute rounded-full px-3 py-1 text-2xl font-light whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-35',
		horizontal && 'text-center',
		!horizontal && (side === 'left' ? 'text-right' : 'text-left'),
		selected ? 'text-primary' : 'text-muted-foreground'
	)}
	style="top: {horizontal ? (side === 'top' ? '36px' : 'calc(100% - 36px)') : '50%'}; left: {anchorLeft}; transform-origin: {transformOrigin}; max-width: {horizontal
		? 'calc(100% - 4rem)'
		: 'calc(100% - 3rem)'}; transform: {transform}; opacity: {opacity}; pointer-events: {pointerEvents};"
>
	<span data-slot="arc-picker-label" class="block overflow-hidden text-ellipsis">
		{option.label}
	</span>
</button>
