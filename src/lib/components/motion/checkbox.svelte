<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const checkboxMessages = {
		checked: 'Selected',
		indeterminate: 'Partially selected'
	};

	export type CheckboxMessages = typeof checkboxMessages;

	export interface CheckboxProps {
		/** Whether the box is checked (`bind:checked`). */
		checked?: boolean;
		/** Called with the new state when the box is toggled. */
		onCheckedChange?: (checked: boolean) => void;
		/** Blocks toggling and dims the control. */
		disabled?: boolean;
		/** Shows a dash for a partly selected group. Announced as mixed. */
		indeterminate?: boolean;
		/** Visible text beside the box, also its accessible name. */
		label?: string;
		/** Supporting text under the label, announced as the description rather than the name. */
		description?: string;
		/** Classes merged onto the root label element. */
		class?: string;
		/** Id for the checkbox button. Generated when omitted. */
		id?: string;
		/** Accessible name when there is no visible label. */
		'aria-label'?: string;
		/** Associates an external message (e.g. a form error) with the control. */
		'aria-describedby'?: string;
		/** Override any built-in string. */
		labels?: Partial<CheckboxMessages>;
	}

	const CHECK_PATH = 'M5 13l4 4L19 7';
	const INDETERMINATE_PATH = 'M6 12h12';

	function markTransition(_node: Element, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 160,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${0.5 + 0.5 * t}); filter: blur(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import { untrack } from 'svelte';

	let {
		checked = $bindable(false),
		onCheckedChange,
		disabled = false,
		indeterminate = false,
		label,
		description,
		class: className,
		id: idProp,
		'aria-label': ariaLabel,
		'aria-describedby': ariaDescribedBy,
		labels
	}: CheckboxProps = $props();

	const t = useMessages('checkbox', checkboxMessages, () => labels);
	const reduce = useReducedMotion();
	const autoId = untrack(() => `beui-checkbox-${Math.random().toString(36).slice(2, 10)}`);
	const id = $derived(idProp ?? autoId);
	const showMark = $derived(checked || indeterminate);
	const path = $derived(indeterminate ? INDETERMINATE_PATH : CHECK_PATH);
	const descriptionId = $derived(description ? `${id}-description` : undefined);
	// The wrapping <label> would fold the description into the name, so name from the label text alone.
	const labelId = $derived(description && label && !ariaLabel ? `${id}-label` : undefined);
	const describedBy = $derived(
		[ariaDescribedBy, descriptionId].filter(Boolean).join(' ') || undefined
	);

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !disabled && !reduce.current ? 0.92 : 1;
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
		role="checkbox"
		aria-checked={indeterminate ? 'mixed' : checked}
		aria-label={ariaLabel}
		aria-labelledby={labelId}
		aria-describedby={describedBy}
		{disabled}
		onclick={() => {
			if (disabled) return;
			checked = !checked;
			onCheckedChange?.(checked);
		}}
		onpointerdown={() => (pressed = true)}
		onpointerup={() => (pressed = false)}
		onpointerleave={() => (pressed = false)}
		data-state={checked ? 'checked' : indeterminate ? 'indeterminate' : 'unchecked'}
		class={cn(
			'relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 outline-none transition-colors duration-200',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:cursor-not-allowed disabled:opacity-60',
			showMark
				? 'border-primary bg-primary text-primary-foreground'
				: 'border-muted-foreground/50 bg-background hover:border-muted-foreground'
		)}
		style="transform: scale({scale.current});"
	>
		{#if showMark}
			{#key indeterminate ? 'indeterminate' : 'checked'}
				<svg
					class="absolute inset-0 m-auto"
					width="12"
					height="12"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="3"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					in:markTransition={{ reduce: reduce.current }}
					out:markTransition={{ reduce: reduce.current }}
				>
					<title>{t(indeterminate ? 'indeterminate' : 'checked')}</title>
					<path
						d={path}
						pathLength="1"
						class="checkbox-mark-path"
						style="animation-duration: {indeterminate ? 200 : 300}ms; animation-delay: 40ms;"
					/>
				</svg>
			{/key}
		{/if}
	</button>
	{#if label || description}
		<span class={cn('flex min-w-0 flex-col gap-0.5 select-none', disabled && 'opacity-60')}>
			{#if label}
				<span
					id={labelId}
					class={cn('text-sm text-foreground', description && 'leading-4')}
				>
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

<style>
	.checkbox-mark-path {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation-name: beui-checkbox-draw;
		animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
		animation-fill-mode: forwards;
	}
	@keyframes beui-checkbox-draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.checkbox-mark-path {
			animation-duration: 0ms !important;
		}
	}
</style>
