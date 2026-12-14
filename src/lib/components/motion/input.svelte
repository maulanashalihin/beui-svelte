<script lang="ts" module>
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type InputClassNames = {
		/** Classes for the outer wrapper. */
		root?: string;
		/** Classes for the label above the field. */
		label?: string;
		/** Classes for the bordered box around the input and icons. */
		field?: string;
		/** Classes for the input element. */
		input?: string;
		/** Classes for the wrapper of the icon before the text. */
		leftIcon?: string;
		/** Classes for the wrapper of the icon after the text. */
		rightIcon?: string;
		/** Classes for the check mark shown while `success` is set. */
		successIcon?: string;
		/** Classes for the error message under the field. */
		errorMessage?: string;
	};

	export interface InputProps extends Omit<HTMLInputAttributes, 'class' | 'value'> {
		/** Text shown above the field and tied to it as its label. */
		label?: string;
		/** The field text, for controlled use (`bind:value`). */
		value?: string;
		/** The initial field text when uncontrolled. */
		defaultValue?: string;
		/** Called with the new text on every edit. */
		onChange?: (value: string) => void;
		/** Truthy error triggers a shake, red border and (if a string) a message. */
		error?: string | boolean;
		/** Reserve one message line so validation does not shift nearby content. */
		reserveErrorLine?: boolean;
		/** Shows a green check in place of `rightIcon`. */
		success?: boolean;
		/** Icon inside the field, before the text. */
		leftIcon?: Snippet;
		/** Icon inside the field, after the text. Hidden while `success` is set. */
		rightIcon?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for the root, label, field, input, icons and error message. */
		classNames?: InputClassNames;
		/** The input element itself, for `bind:this` consumers. */
		element?: HTMLInputElement;
	}

	function errorTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: 200,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -4}px); filter: blur(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		label,
		value: valueProp = $bindable(),
		defaultValue,
		onChange,
		onfocus,
		onblur,
		error,
		reserveErrorLine = false,
		success = false,
		leftIcon,
		rightIcon,
		class: className,
		classNames,
		disabled = false,
		id: idProp,
		type,
		element = $bindable(),
		...rest
	}: InputProps = $props();

	const autoId = untrack(() => `beui-input-${Math.random().toString(36).slice(2, 10)}`);
	const id = $derived(idProp ?? autoId);
	const reduce = useReducedMotion();

	let internal = $state(untrack(() => defaultValue ?? ''));
	const value = $derived(valueProp === undefined ? internal : valueProp);

	let focused = $state(false);
	let fieldEl = $state<HTMLDivElement | null>(null);

	const hasError = $derived(Boolean(error));
	const errorMessage = $derived(typeof error === 'string' ? error : null);
	const rightSlot = $derived(success ? undefined : rightIcon);

	// Shake the field when an error appears.
	let shaking = $state(false);
	let prevHasError = false;
	$effect(() => {
		if (hasError && !prevHasError && !reduce.current) {
			shaking = true;
			setTimeout(() => (shaking = false), 460);
		}
		prevHasError = hasError;
	});

	function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
		const next = event.currentTarget.value;
		if (valueProp === undefined) internal = next;
		else valueProp = next;
		onChange?.(next);
	}
</script>

<div class={cn('flex flex-col gap-1.5', className, classNames?.root)}>
	{#if label}
		<label for={id} class={cn('px-1 text-sm font-medium text-foreground', classNames?.label)}>
			{label}
		</label>
	{/if}

	<div
		bind:this={fieldEl}
		data-state={hasError ? 'error' : success ? 'success' : focused ? 'focused' : 'idle'}
		class={cn(
			'relative h-11 overflow-hidden rounded-full border transition-colors duration-200',
			'border-border',
			focused && !hasError && 'border-foreground/40 ring-2 ring-ring/40',
			hasError && 'border-destructive ring-2 ring-destructive/25',
			disabled && 'opacity-60',
			shaking && 'input-shake',
			classNames?.field
		)}
	>
		{#if leftIcon}
			<span
				class={cn(
					'pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2 items-center text-muted-foreground [&_svg]:h-4 [&_svg]:w-4',
					classNames?.leftIcon
				)}
			>
				{@render leftIcon()}
			</span>
		{/if}

		<input
			bind:this={element}
			{id}
			{type}
			{value}
			{disabled}
			aria-invalid={hasError || undefined}
			aria-describedby={errorMessage ? `${id}-error` : undefined}
			oninput={handleInput}
			onfocus={(e) => {
				focused = true;
				onfocus?.(e);
			}}
			onblur={(e) => {
				focused = false;
				onblur?.(e);
			}}
			class={cn(
				'peer h-full w-full bg-transparent text-base leading-6 text-foreground caret-foreground outline-none',
				'placeholder:text-muted-foreground/60',
				leftIcon ? 'pl-10' : 'pl-3.5',
				rightSlot || success ? 'pr-10' : 'pr-3.5',
				disabled && 'cursor-not-allowed',
				classNames?.input
			)}
			{...rest}
		/>

		{#if success}
			<svg
				viewBox="0 0 24 24"
				fill="none"
				class={cn(
					'absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 text-(--color-success)',
					classNames?.successIcon
				)}
			>
				<path
					d="M5 12.5l4.5 4.5L19 7.5"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					pathLength="1"
					class="input-success-path"
					style={reduce.current ? 'animation-duration: 0ms;' : undefined}
				/>
			</svg>
		{:else if rightSlot}
			<span
				class={cn(
					'absolute top-0 right-0 flex h-full items-center text-muted-foreground [&_button]:grid [&_button]:size-11 [&_button]:place-items-center [&_svg]:h-4 [&_svg]:w-4',
					classNames?.rightIcon
				)}
			>
				{@render rightSlot()}
			</span>
		{/if}
	</div>

	<div class={reserveErrorLine ? 'min-h-4' : 'contents'}>
		{#if errorMessage}
			<p
				id={`${id}-error`}
				role="alert"
				transition:errorTransition={{ reduce: reduce.current }}
				class={cn('px-1 text-xs text-destructive', classNames?.errorMessage)}
			>
				{errorMessage}
			</p>
		{/if}
	</div>
</div>

<style>
	.input-success-path {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: beui-input-draw 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
	}
	@keyframes beui-input-draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	.input-shake {
		animation: beui-input-shake 0.45s ease-out;
	}
	@keyframes beui-input-shake {
		0% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-6px);
		}
		40% {
			transform: translateX(6px);
		}
		60% {
			transform: translateX(-4px);
		}
		80% {
			transform: translateX(4px);
		}
		100% {
			transform: translateX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.input-success-path {
			animation-duration: 0ms;
		}
		.input-shake {
			animation: none;
		}
	}
</style>
