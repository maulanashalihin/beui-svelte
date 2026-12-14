<script lang="ts" module>
	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const otpInputMessages = {
		label: 'One-time passcode',
		progress: '{entered} of {total} digits entered.',
		entered: '{digit}. {progress}',
		maskedDigit: 'Digit',
		deleted: 'Deleted. {progress}',
		position: '{slot}, digit {position} of {total}.',
		filled: 'Filled',
		empty: 'Empty',
		verified: 'Verified'
	};

	export type OTPInputMessages = typeof otpInputMessages;

	export type OTPStatus = 'idle' | 'error' | 'success';

	export interface OTPInputProps {
		/** Number of slots. Default 6. */
		length?: number;
		/** The entered digits (`bind:value`). */
		value?: string;
		/** The initial digits when uncontrolled. Default: "" */
		defaultValue?: string;
		/** Called with the entered digits whenever a slot changes. */
		onChange?: (value: string) => void;
		/** Fires once every slot is filled. */
		onComplete?: (value: string) => void;
		/** Optional label rendered above the slots. */
		label?: string;
		/** Helper text shown below the slots while idle. */
		hint?: string;
		/** Message shown below the slots when status is "success". */
		successMessage?: string;
		/** Message shown below the slots when status is "error". */
		errorMessage?: string;
		/** External validation feedback. "error" shakes, "success" draws a check. */
		status?: OTPStatus;
		/** Render dots instead of the typed digits. */
		mask?: boolean;
		/** Block typing and dim the slots. Default: false */
		disabled?: boolean;
		/** Focus the input on mount. Default: false */
		autoFocus?: boolean;
		/** Accessible label for the underlying input. */
		'aria-label'?: string;
		/** Override any built-in string. */
		labels?: Partial<OTPInputMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function sanitize(raw: string, length: number) {
		return raw.replace(/\D/g, '').slice(0, length);
	}

	function toSlots(raw: string, length: number) {
		const digits = sanitize(raw, length);
		return Array.from({ length }, (_, i) => digits[i] ?? '');
	}

	function digitRoll(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 220,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 14}px); filter: blur(${(1 - t) * 4}px);`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		length = 6,
		value: valueProp = $bindable(),
		defaultValue = '',
		onChange,
		onComplete,
		label,
		hint,
		successMessage,
		errorMessage,
		status = 'idle',
		mask = false,
		disabled = false,
		autoFocus = false,
		'aria-label': ariaLabelProp,
		labels,
		class: className
	}: OTPInputProps = $props();

	const t = useMessages('otpInput', otpInputMessages, () => labels);
	const ariaLabel = $derived(ariaLabelProp ?? t('label'));
	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const reduce = useReducedMotion();
	let inputEl = $state<HTMLInputElement | null>(null);
	let fieldsetEl = $state<HTMLFieldSetElement | null>(null);

	// Suppress the native click-caret; we drive the active slot ourselves.
	// Clamp to the first empty slot so a click can't jump ahead of progress.
	$effect(() => {
		const el = fieldsetEl;
		if (!el) return;
		const onMouseDown = (e: MouseEvent) => {
			if (disabled) return;
			e.preventDefault();
			const firstEmpty = slots.indexOf('');
			const cap = firstEmpty === -1 ? length - 1 : firstEmpty;
			active = Math.min(slotFromClientX(e.clientX), cap);
			inputEl?.focus();
		};
		el.addEventListener('mousedown', onMouseDown);
		return () => el.removeEventListener('mousedown', onMouseDown);
	});
	let slotsEl = $state<HTMLDivElement | null>(null);

	const controlled = $derived(valueProp !== undefined);

	// Source of truth is a fixed-length array, so a cleared middle slot stays
	// an in-place hole instead of collapsing the digits after it to the left.
	let slots = $state<string[]>(
		untrack(() => toSlots(valueProp === undefined ? defaultValue : valueProp, length))
	);
	let focused = $state(false);
	let active = $state(0);
	// The native input holds no value, so screen readers cannot echo what was
	// typed. This polite region speaks each change instead; the alternating
	// trailing space makes a repeated phrase count as new text.
	let announcement = $state('');
	function announce(text: string) {
		announcement = announcement === text ? `${text} ` : text;
	}
	const spokenSlot = (char: string) => (char ? (mask ? t('filled') : char) : t('empty'));

	const joined = $derived(slots.join(''));
	let joinedRef = untrack(() => joined);

	// Pull in external value changes; skip when the parent is just echoing our
	// own onChange, so internal holes survive the controlled round-trip.
	$effect(() => {
		joinedRef = joined;
	});
	$effect(() => {
		if (!controlled) return;
		const incoming = sanitize(valueProp ?? '', length);
		if (incoming !== joinedRef) slots = toSlots(incoming, length);
	});

	function commit(next: string[]) {
		const wasComplete = slots.every((c) => c !== '');
		const changed = next.flatMap((c, i) => (c !== slots[i] ? [i] : []));
		const progress = t('progress', {
			entered: next.filter(Boolean).length,
			total: length
		});
		if (changed.length === 1) {
			const char = next[changed[0]];
			announce(
				char
					? t('entered', { digit: mask ? t('maskedDigit') : char, progress })
					: t('deleted', { progress })
			);
		} else if (changed.length > 1) {
			announce(progress);
		}
		slots = next;
		const str = next.join('');
		if (valueProp !== undefined) valueProp = str;
		onChange?.(str);
		// Fire only on the empty→full transition, not on every edit of a full code.
		if (!wasComplete && next.every((c) => c !== '')) onComplete?.(str);
	}

	function clearSlot(idx: number) {
		const next = [...slots];
		next[idx] = '';
		commit(next);
	}

	function slotFromClientX(clientX: number) {
		const els = slotsEl?.children;
		if (!els) return 0;
		for (let i = 0; i < els.length; i++) {
			if (clientX < els[i].getBoundingClientRect().right) return i;
		}
		return length - 1;
	}

	// Single insertion path: one digit overwrites the active slot and advances;
	// a multi-digit chunk (paste / SMS autofill) fills forward from the active slot.
	function insert(raw: string, from = active) {
		const digits = raw.replace(/\D/g, '');
		if (!digits) return;
		const next = [...slots];
		let i = from;
		for (const ch of digits) {
			if (i >= length) break;
			next[i] = ch;
			i++;
		}
		commit(next);
		active = Math.min(i, length - 1);
	}

	// The keyboard is the single source of truth: preventDefault on keydown
	// reliably blocks native insertion, so the hidden input never accumulates
	// a competing string and slot holes survive.
	function onKeyDown(e: KeyboardEvent) {
		if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
		const k = e.key;
		if (/^[0-9]$/.test(k)) {
			e.preventDefault();
			insert(k);
		} else if (k === 'Backspace') {
			e.preventDefault();
			// A filled slot clears in place; an empty slot steps back and clears there.
			if (slots[active]) {
				clearSlot(active);
			} else if (active > 0) {
				clearSlot(active - 1);
				active = Math.max(active - 1, 0);
			}
		} else if (k === 'Delete') {
			e.preventDefault();
			clearSlot(active);
		} else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
			e.preventDefault();
			const to =
				k === 'ArrowLeft'
					? Math.max(active - 1, 0)
					: k === 'ArrowRight'
						? Math.min(active + 1, length - 1)
						: k === 'Home'
							? 0
							: length - 1;
			active = to;
			announce(
				t('position', {
					slot: spokenSlot(slots[to] ?? ''),
					position: to + 1,
					total: length
				})
			);
		}
	}

	function onPaste(e: ClipboardEvent) {
		if (disabled) return;
		// preventDefault suppresses the duplicate onChange, keeping that path autofill-only.
		e.preventDefault();
		insert(e.clipboardData?.getData('text') ?? '', active);
	}

	// Autofill path: SMS one-time-code arrives as a whole value in one shot.
	function onChangeNative(e: Event & { currentTarget: HTMLInputElement }) {
		const digits = sanitize(e.currentTarget.value, length);
		if (!digits) return;
		commit(toSlots(digits, length));
		active = Math.min(digits.length, length - 1);
	}

	// Error shake — replays on every transition into "error".
	let shakeKey = $state(0);
	let prevStatus = untrack(() => status);
	$effect(() => {
		if (status === 'error' && prevStatus !== 'error' && !reduce.current) shakeKey++;
		prevStatus = status;
	});

	const showSuccess = $derived(status === 'success');
	const activeIndex = $derived(focused ? active : -1);
	const message = $derived(
		showSuccess ? successMessage : status === 'error' ? errorMessage : hint
	);
</script>

<div class={cn('inline-flex flex-col gap-2', className)}>
	{#if label}
		<label for={`${uid}-input`} class="text-sm font-medium text-foreground">
			{label}
		</label>
	{/if}
	<fieldset bind:this={fieldsetEl} class="relative m-0 inline-flex w-max border-0 p-0">
		<!-- Transparent overlay owns focus, the soft keyboard, paste and autofill;
			the slots below are purely presentational. -->
		<!-- svelte-ignore a11y_autofocus -->
		<input
			bind:this={inputEl}
			id={`${uid}-input`}
			inputmode="numeric"
			autocomplete={autoFocus ? 'one-time-code' : 'one-time-code'}
			autofocus={autoFocus}
			{disabled}
			aria-label={ariaLabel}
			aria-invalid={status === 'error'}
			value=""
			maxlength={length}
			onkeydown={onKeyDown}
			oninput={onChangeNative}
			onpaste={onPaste}
			onfocus={() => (focused = true)}
			onblur={() => (focused = false)}
			class="absolute inset-0 z-20 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed"
		/>

		<div bind:this={slotsEl} class="flex items-center gap-2" class:otp-shake={shakeKey > 0 && !reduce.current} style={shakeKey > 0 ? `animation-delay: 0s;` : undefined}>
			{#key shakeKey}
				<div class="contents">
					{#each slots as char, i (i)}
						{@const isActive = i === activeIndex}
						<div
							data-active={isActive}
							data-filled={char !== ''}
							class={cn(
								'relative grid h-14 w-12 place-items-center overflow-hidden rounded-full border text-xl font-medium tabular-nums transition-colors duration-200',
								showSuccess
									? 'border-emerald-500/60 text-foreground'
									: status === 'error'
										? 'border-destructive/60 text-foreground'
										: char
											? 'border-border-strong text-foreground'
											: 'border-border text-muted-foreground',
								// Active slot reads stronger; twMerge lets this win the border.
								isActive && !showSuccess && status !== 'error' && 'border-foreground',
								disabled && 'opacity-50'
							)}
						>
							<!-- Blinking caret marks the active slot — centered when empty,
								trailing the digit when the slot is already filled. -->
							{#if isActive && !showSuccess}
								<span
									aria-hidden="true"
									class={cn(
										'otp-caret pointer-events-none absolute top-1/2 h-6 w-px -translate-y-1/2 bg-foreground',
										char ? 'right-3' : 'left-1/2 -translate-x-1/2'
									)}
								></span>
							{/if}

							<!-- Digits roll vertically. Each is absolutely centered so enter
								and exit overlap in place — no in-flow reflow. -->
							{#if char}
								{#key char}
									<span
										class="absolute inset-0 grid place-items-center leading-none"
										in:digitRoll={{ reduce: reduce.current }}
										out:digitRoll={{ reduce: reduce.current }}
									>
										{mask ? '•' : char}
									</span>
								{/key}
							{/if}
						</div>
					{/each}
				</div>
			{/key}
		</div>

		{#if showSuccess}
			<span
				class="pointer-events-none absolute top-1/2 -right-7 -translate-y-1/2 text-emerald-500"
				aria-hidden="true"
				transition:digitRoll={{ reduce: reduce.current }}
			>
				<svg
					width="20"
					height="20"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="3"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<title>{t('verified')}</title>
					<path
						d="M5 13l4 4L19 7"
						pathLength="1"
						class="otp-check-path"
						style={reduce.current ? 'animation-duration: 0ms;' : undefined}
					/>
				</svg>
			</span>
		{/if}
	</fieldset>

	<span aria-live="polite" aria-atomic="true" class="sr-only">
		{announcement}
	</span>

	{#if message}
		<p
			aria-live="polite"
			class={cn(
				'text-sm',
				showSuccess
					? 'text-emerald-500'
					: status === 'error'
						? 'text-destructive'
						: 'text-muted-foreground'
			)}
		>
			{message}
		</p>
	{/if}
</div>

<style>
	.otp-caret {
		animation: beui-otp-caret 1s linear infinite;
	}
	@keyframes beui-otp-caret {
		0%,
		49% {
			opacity: 1;
		}
		50%,
		100% {
			opacity: 0;
		}
	}
	.otp-check-path {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: beui-otp-draw 0.35s cubic-bezier(0.16, 1, 0.3, 1) 0.1s forwards;
	}
	@keyframes beui-otp-draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	.otp-shake {
		animation: beui-otp-shake 0.45s cubic-bezier(0.16, 1, 0.3, 1);
	}
	@keyframes beui-otp-shake {
		0% {
			transform: translateX(0);
		}
		19% {
			transform: translateX(-5px);
		}
		38% {
			transform: translateX(5px);
		}
		57% {
			transform: translateX(-3px);
		}
		76% {
			transform: translateX(3px);
		}
		90% {
			transform: translateX(-1px);
		}
		100% {
			transform: translateX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.otp-caret {
			animation: none;
		}
		.otp-check-path {
			animation-duration: 0ms;
		}
		.otp-shake {
			animation: none;
		}
	}
</style>
