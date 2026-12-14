<script lang="ts" module>
	export interface RadioGroupItemProps {
		/** The value the group takes when this item is picked. */
		value: string;
		/** Text shown beside the radio, used as its name. */
		label?: string;
		/** Supporting text under the label, announced as the description rather than the name. */
		description?: string;
		/** Dims the item and stops it from being picked. */
		disabled?: boolean;
		/** Classes merged onto the item's label element. */
		class?: string;
		/** Id for the radio button. Default: a generated id */
		id?: string;
	}
</script>

<script lang="ts">
	import { getContext, untrack } from 'svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { RADIO_KEY, type RadioContext } from './radio-group.svelte';

	let {
		value,
		label,
		description,
		disabled = false,
		class: className,
		id: idProp
	}: RadioGroupItemProps = $props();

	const group = getContext<RadioContext>(RADIO_KEY);
	if (!group) throw new Error('RadioGroupItem must be used inside <RadioGroup>');

	const autoId = untrack(() => `beui-radio-${Math.random().toString(36).slice(2, 10)}`);
	const id = $derived(idProp ?? autoId);
	const reduce = useReducedMotion();
	const selected = $derived(group.value === value);
	const descriptionId = $derived(description ? `${id}-description` : undefined);
	// The wrapping <label> would fold the description into the name, so name from the label text alone.
	const labelId = $derived(description && label ? `${id}-label` : undefined);

	$effect(() => {
		group.register(value, Boolean(disabled));
		return () => group.unregister(value);
	});

	const reachable = $derived(
		!disabled && (group.tabStop === null ? true : group.tabStop === value)
	);

	// Arrow keys move to the next enabled option in the group, wrapping at the
	// ends, and select it as focus arrives, like native radio buttons.
	function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
		const step =
			event.key === 'ArrowDown' || event.key === 'ArrowRight'
				? 1
				: event.key === 'ArrowUp' || event.key === 'ArrowLeft'
					? -1
					: 0;
		if (!step) return;
		const groupEl = event.currentTarget.closest('[role="radiogroup"]');
		const radios = Array.from(
			groupEl?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []
		).filter(
			(radio) => !radio.disabled && radio.closest('[role="radiogroup"]') === groupEl
		);
		const at = radios.indexOf(event.currentTarget);
		if (at < 0 || radios.length < 2) return;
		event.preventDefault();
		const next = radios[(at + step + radios.length) % radios.length];
		next.focus();
		next.click();
	}

	const dotScale = new Spring(untrack(() => (group.value === value ? 1 : 0)), {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	$effect(() => {
		dotScale.target = selected ? 1 : 0;
		if (reduce.current) void dotScale.set(selected ? 1 : 0, { instant: true });
	});

	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !disabled && !reduce.current ? 0.92 : 1;
	});
</script>

<label
	for={id}
	class={cn(
		'inline-flex gap-3',
		description ? 'items-start' : 'items-center',
		disabled ? 'cursor-not-allowed' : 'cursor-pointer',
		className
	)}
>
	<button
		{id}
		type="button"
		role="radio"
		aria-checked={selected}
		aria-labelledby={labelId}
		aria-describedby={descriptionId}
		{disabled}
		tabindex={reachable ? 0 : -1}
		onclick={() => !disabled && group.setValue(value)}
		onkeydown={onKeyDown}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		data-state={selected ? 'checked' : 'unchecked'}
		class={cn(
			'relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 outline-none transition-colors duration-200',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:cursor-not-allowed disabled:opacity-60',
			selected
				? 'border-primary'
				: 'border-muted-foreground/50 hover:border-muted-foreground'
		)}
		style="transform: scale({pressScale.current});"
	>
		{#if dotScale.current > 0.001}
			<span
				class="absolute inset-1 rounded-full bg-primary"
				style="transform: scale({dotScale.current}); opacity: {dotScale.current};"
			></span>
		{/if}
	</button>
	{#if label || description}
		<span class={cn('flex min-w-0 flex-col gap-0.5 select-none', disabled && 'opacity-60')}>
			{#if label}
				<span id={labelId} class={cn('text-sm text-foreground', description && 'leading-4')}>
					{label}
				</span>
			{/if}
			{#if description}
				<span id={descriptionId} class="text-xs text-muted-foreground">
					{description}
				</span>
			{/if}
		</span>
	{/if}
</label>
