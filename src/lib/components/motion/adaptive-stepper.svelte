<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { getContext, untrack } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const adaptiveStepperMessages = {
		label: 'Quantity',
		summary: '{label}. Current value: {value}',
		decrease: 'Decrease value',
		increase: 'Increase value'
	};

	export type AdaptiveStepperMessages = typeof adaptiveStepperMessages;

	export type StepDirection = -1 | 0 | 1;

	export interface AdaptiveStepperContextValue {
		value: number;
		valueText: string;
		direction: StepDirection;
		atMin: boolean;
		atMax: boolean;
		disabled: boolean;
		reduce: boolean;
		t: (key: keyof AdaptiveStepperMessages & string) => string;
		decrement: (restoreFocus: boolean) => void;
		increment: (restoreFocus: boolean) => void;
		decrementEl: HTMLButtonElement | null;
		incrementEl: HTMLButtonElement | null;
	}

	export const ADAPTIVE_STEPPER_KEY = 'beui-adaptive-stepper';

	/** Shared state and actions for custom children inside an AdaptiveStepper root. */
	export function useAdaptiveStepper(): AdaptiveStepperContextValue {
		const ctx = getContext<AdaptiveStepperContextValue>(ADAPTIVE_STEPPER_KEY);
		if (!ctx) throw new Error('useAdaptiveStepper must be used within <AdaptiveStepper>');
		return ctx;
	}

	export interface AdaptiveStepperProps {
		/** The current value (`bind:value`). */
		value?: number;
		/** The initial value when uncontrolled. Default: 0 */
		defaultValue?: number;
		/** Called with the new value when a button steps it. */
		onValueChange?: (value: number) => void;
		/** Lowest allowed value. Default: 0 */
		min?: number;
		/** Highest allowed value. Default: 10 */
		max?: number;
		/** Amount each press adds or removes. Default: 1 */
		step?: number;
		/** Disables both buttons. Default: false */
		disabled?: boolean;
		/** Form field name. Renders a hidden input carrying the value. */
		name?: string;
		/** Formats the value read to screen readers. Defaults to a locale number. */
		formatValueText?: (value: number) => string;
		/** Classes merged onto the root fieldset. */
		class?: string;
		/** Accessible name for the stepper. Default: "Quantity" */
		'aria-label'?: string;
		/** Override any built-in string. `{label}` and `{value}` fill `summary`. */
		labels?: Partial<AdaptiveStepperMessages>;
		children?: Snippet;
	}

	// The deliberately elastic separation curve from the liquid email reference.
	export const STEPPER_LIQUID_TRANSITION = {
		duration: 600,
		ease: [0.22, 1.3, 0.71, 1]
	} as const;

	function clamp(value: number, min: number, max: number) {
		return Math.min(max, Math.max(min, value));
	}

	function cleanNumber(value: number) {
		return Number(value.toFixed(10));
	}

	function nextStep(value: number, direction: -1 | 1, min: number, max: number, step: number) {
		if (direction === 1) {
			const nextIndex = Math.floor((value - min) / step + 1e-10) + 1;
			return cleanNumber(Math.min(max, min + nextIndex * step));
		}
		const previousIndex = Math.ceil((value - min) / step - 1e-10) - 1;
		return cleanNumber(Math.max(min, min + previousIndex * step));
	}
</script>

<script lang="ts">
	import { setContext } from 'svelte';
	import { formatNumber } from '../../i18n';
	import { useMessages, useLocale } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import Liquid from './liquid.svelte';

	let {
		children,
		value: valueProp = $bindable(),
		defaultValue = 0,
		onValueChange,
		min = 0,
		max = 10,
		step = 1,
		disabled = false,
		name,
		formatValueText,
		class: className,
		'aria-label': ariaLabelProp,
		labels
	}: AdaptiveStepperProps = $props();

	const t = useMessages('adaptiveStepper', adaptiveStepperMessages, () => labels);
	const { locale } = useLocale();
	const ariaLabel = $derived(ariaLabelProp ?? t('label'));
	const reduceHook = useReducedMotion();

	const lower = $derived(Number.isFinite(min) ? min : 0);
	const suppliedMax = $derived(Number.isFinite(max) ? max : lower);
	const upper = $derived(suppliedMax > lower ? suppliedMax : lower);
	const stride = $derived(Number.isFinite(step) && step > 0 ? step : 1);

	let internalValue = $state(
		untrack(() => clamp(Number.isFinite(defaultValue) ? defaultValue : lower, lower, upper))
	);
	const suppliedValue = $derived(valueProp === undefined ? internalValue : valueProp);
	const currentValue = $derived(
		clamp(Number.isFinite(suppliedValue) ? suppliedValue : lower, lower, upper)
	);

	let previousValue = $state(untrack(() => currentValue));
	let directionState = $state<StepDirection>(0);
	$effect(() => {
		if (currentValue !== previousValue) {
			directionState = currentValue > previousValue ? 1 : -1;
			previousValue = currentValue;
		}
	});

	// Latest-value refs for the focus-restore rAF (React parity).
	let currentRef = untrack(() => currentValue);
	$effect(() => {
		currentRef = currentValue;
	});

	function commit(nextValue: number, restoreFocus: boolean) {
		const next = clamp(cleanNumber(nextValue), lower, upper);
		if (next === currentValue) return;
		if (valueProp === undefined) internalValue = next;
		else valueProp = next;
		onValueChange?.(next);
		if (!restoreFocus) return;
		requestAnimationFrame(() => {
			if (next === upper && currentRef === upper) {
				ctx.decrementEl?.focus();
			} else if (next === lower && currentRef === lower) {
				ctx.incrementEl?.focus();
			}
		});
	}

	function decrement(restoreFocus: boolean) {
		if (disabled || currentValue <= lower) return;
		commit(nextStep(currentValue, -1, lower, upper, stride), restoreFocus);
	}

	function increment(restoreFocus: boolean) {
		if (disabled || currentValue >= upper) return;
		commit(nextStep(currentValue, 1, lower, upper, stride), restoreFocus);
	}

	const valueText = $derived(formatValueText?.(currentValue) ?? formatNumber(currentValue, locale));

	const ctx = $state<AdaptiveStepperContextValue>({
		value: 0,
		valueText: '',
		direction: 0,
		atMin: false,
		atMax: false,
		disabled: false,
		reduce: false,
		t: (key) => t(key),
		decrement,
		increment,
		decrementEl: null,
		incrementEl: null
	});
	$effect(() => {
		ctx.value = currentValue;
		ctx.valueText = valueText;
		ctx.direction = directionState;
		ctx.atMin = currentValue <= lower;
		ctx.atMax = currentValue >= upper;
		ctx.disabled = disabled;
		ctx.reduce = reduceHook.current;
	});
	setContext(ADAPTIVE_STEPPER_KEY, ctx);
</script>

<fieldset
	{disabled}
	class={cn('relative isolate m-0 inline-block h-12 w-[13.5rem] border-0 p-0', className)}
>
	<legend class="sr-only">
		{t('summary', { label: ariaLabel, value: valueText })}
	</legend>
	<Liquid blur={8} contrast={22} fill="var(--background)" class="size-full">
		{@render children?.()}
	</Liquid>
	{#if name}
		<input type="hidden" {name} value={currentValue} />
	{/if}
</fieldset>
