<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const holdActionButtonMessages = {
		holding: 'Keep holding',
		complete: 'Done'
	};

	export type HoldActionButtonMessages = typeof holdActionButtonMessages;

	export interface HoldActionButtonProps
		extends Omit<
			HTMLButtonAttributes,
			'class' | 'type' | 'onpointerdown' | 'onpointerup' | 'onpointercancel' | 'onpointerleave' | 'onpointermove' | 'onkeydown' | 'onkeyup' | 'onclick'
		> {
		/** Fill rises from the bottom or sweeps in from the left. Default: "vertical" */
		type?: 'vertical' | 'horizontal';
		/** Label shown while the button is held. Falls back to the holding message. */
		holdingLabel?: string | Snippet;
		/** Label shown once the hold completes. Falls back to the complete message. */
		completeLabel?: string | Snippet;
		/** How long the button must be held to complete (ms). Default: 1600 */
		holdDuration?: number;
		/** Called once when the fill finishes while still held. */
		onHoldComplete?: () => void;
		/** Classes merged onto the fill layer, e.g. to change its color. */
		fillClass?: string;
		/** Classes merged onto the label wrapper. */
		labelClass?: string;
		/** Override any built-in string. */
		labels?: Partial<HoldActionButtonMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** The button element itself, for `bind:this` consumers. */
		element?: HTMLButtonElement;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { capturePointer, releasePointer, TOUCH_GESTURE_CLASS } from '../../touch';
	import { cn } from '../../utils';

	let {
		children,
		type = 'vertical',
		holdingLabel,
		completeLabel,
		holdDuration = 1600,
		onHoldComplete,
		fillClass,
		labelClass,
		class: className,
		disabled = false,
		labels,
		element = $bindable(),
		onblur,
		...rest
	}: HoldActionButtonProps = $props();

	const t = useMessages('holdActionButton', holdActionButtonMessages, () => labels);
	const reduce = useReducedMotion();
	let holding = $state(false);
	let completed = $state(false);
	let completedRef = false;

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	$effect(() => {
		scale.target = holding && !reduce.current && !disabled ? 0.98 : 1;
	});

	function startHold() {
		if (disabled || holding) return;
		completedRef = false;
		completed = false;
		holding = true;
	}

	function cancelHold() {
		holding = false;
		completed = false;
	}

	function handlePointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		if (event.button !== 0) return;
		// Start first: capture is a convenience, and a browser that refuses it
		// must not take the hold down with it.
		startHold();
		capturePointer(event.currentTarget, event.pointerId);
	}

	function handlePointerUp(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		releasePointer(event.currentTarget, event.pointerId);
		cancelHold();
	}

	function handlePointerLeave(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		// Only reached when the capture below was refused: a captured pointer
		// gets no boundary events at all. A finger does not get this reading
		// either way — WebKit fires leave repeatedly for a touch that never
		// moved, which would cancel every hold on the frame it started.
		if (event.pointerType !== 'touch') cancelHold();
	}

	function handlePointerMove(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		// Leaving the button abandons the hold, and while the pointer is captured
		// nothing announces that. Measure it instead.
		if (!holding) return;
		const rect = event.currentTarget.getBoundingClientRect();
		const outside =
			event.clientX < rect.left ||
			event.clientX > rect.right ||
			event.clientY < rect.top ||
			event.clientY > rect.bottom;
		if (outside) cancelHold();
	}

	function handleKeyDown(event: KeyboardEvent) {
		if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
			event.preventDefault();
			startHold();
		}
	}

	function handleKeyUp(event: KeyboardEvent) {
		if (event.key === ' ' || event.key === 'Enter') {
			event.preventDefault();
			cancelHold();
		}
	}

	function handleFillComplete(event: TransitionEvent) {
		if (event.propertyName !== 'transform') return;
		if (!holding || completedRef) return;
		completedRef = true;
		completed = true;
		onHoldComplete?.();
	}

	const active = $derived(holding || completed);
	const activeTransform = $derived(type === 'horizontal' ? 'translateX(0%)' : 'translateY(0%)');
	const idleTransform = $derived(type === 'horizontal' ? 'translateX(-100%)' : 'translateY(115%)');
	const fillTransition = $derived(
		reduce.current
			? `opacity 150ms ${EASE_OUT_CSS}`
			: holding
				? `transform ${holdDuration}ms linear`
				: `transform 240ms ${EASE_OUT_CSS}`
	);
</script>

{#snippet labelNode(node: string | Snippet | undefined, fallback: string)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{:else}{fallback}{/if}
{/snippet}

<button
	bind:this={element}
	type="button"
	{disabled}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={cancelHold}
	onpointerleave={handlePointerLeave}
	onkeydown={handleKeyDown}
	onkeyup={handleKeyUp}
	onblur={(e) => {
		// A key held while focus leaves never delivers its keyup here.
		cancelHold();
		onblur?.(e);
	}}
	oncontextmenu={(e) => e.preventDefault()}
	class={cn(
		'relative inline-grid h-16 min-w-72 touch-none place-items-center overflow-hidden rounded-[var(--hold-radius)] bg-primary px-8 text-primary-foreground',
		'[--hold-radius:9999px]',
		TOUCH_GESTURE_CLASS,
		'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
		'disabled:pointer-events-none disabled:opacity-50',
		className
	)}
	style="transform: scale({scale.current}); outline: none;"
	{...rest}
>
	<!--
		Safari hands the fill its own compositing layer and then stops applying
		the button's rounded overflow clip to it, so the liquid bleeds past the
		corners. clip-path survives compositing. It lives on this static layer
		rather than the button so it never cuts the focus ring, and reads the
		same radius so the two cannot drift apart.
	-->
	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 [clip-path:inset(0_round_var(--hold-radius))]"
	>
		<span
			aria-hidden="true"
			ontransitionend={handleFillComplete}
			class={cn('absolute inset-0 bg-sky-400 will-change-[opacity,transform]', fillClass)}
			style="opacity: {reduce.current ? (active ? 1 : 0) : 1}; transform: {reduce.current
				? 'none'
				: active
					? activeTransform
					: idleTransform}; transition: {fillTransition};"
		>
			{#if !reduce.current}
				{#if type === 'horizontal'}
					<svg
						viewBox="0 0 24 240"
						preserveAspectRatio="none"
						aria-hidden="true"
						class="hold-wave-y absolute top-0 -right-5 h-[200%] w-6 text-sky-400"
						style={active ? 'animation: beui-hold-wave-y 1.1s linear infinite;' : ''}
					>
						<path
							d="M0 0h12C2 20 2 40 12 60s10 40 0 60-10 40 0 60 10 40 0 60H0Z"
							fill="currentColor"
						/>
					</svg>
				{:else}
					<svg
						viewBox="0 0 240 24"
						preserveAspectRatio="none"
						aria-hidden="true"
						class="hold-wave-x absolute top-[-1.25rem] left-0 h-6 w-[200%] text-sky-400"
						style={active ? 'animation: beui-hold-wave-x 1.1s linear infinite;' : ''}
					>
						<path
							d="M0 12C20 2 40 2 60 12s40 10 60 0 40-10 60 0v12H0Z"
							fill="currentColor"
						/>
					</svg>
				{/if}
			{/if}
		</span>
	</span>

	<span
		class={cn(
			'relative z-10 grid place-items-center text-base font-medium tracking-[-0.01em]',
			labelClass
		)}
	>
		<span
			class="col-start-1 row-start-1"
			style="opacity: {active ? 0 : 1}; transition: opacity {reduce.current ? 0 : 120}ms {EASE_OUT_CSS};"
		>
			{@render children?.()}
		</span>
		<span
			aria-hidden={!holding || completed}
			class="col-start-1 row-start-1"
			style="opacity: {holding && !completed ? 1 : 0}; transition: opacity {reduce.current
				? 0
				: 120}ms {EASE_OUT_CSS};"
		>
			{@render labelNode(holdingLabel, t('holding'))}
		</span>
		<span
			aria-hidden={!completed}
			class="col-start-1 row-start-1"
			style="opacity: {completed ? 1 : 0}; transition: opacity {reduce.current ? 0 : 120}ms {EASE_OUT_CSS};"
		>
			{@render labelNode(completeLabel, t('complete'))}
		</span>
	</span>
</button>

<style>
	@keyframes beui-hold-wave-x {
		from {
			transform: translateX(0%);
		}
		to {
			transform: translateX(-50%);
		}
	}
	@keyframes beui-hold-wave-y {
		from {
			transform: translateY(0%);
		}
		to {
			transform: translateY(-50%);
		}
	}
</style>
