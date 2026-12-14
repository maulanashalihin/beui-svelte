<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export type SignUpStatus = 'idle' | 'loading' | 'success' | 'error';

	export type SignUpValues = {
		/** Text in the name field. */
		name: string;
		/** Text in the email field. */
		email: string;
		/** Text in the password field. */
		password: string;
		/** Text in the confirm password field, which must match `password`. */
		confirmPassword: string;
		/** Whether the terms checkbox is checked. */
		terms: boolean;
	};

	export type SignUpErrors = Partial<Record<keyof SignUpValues, string>>;

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const signUpFormMessages = {
		title: 'Create your account',
		description: 'Start building in under a minute.',
		submit: 'Create account',
		submitting: 'Creating account',
		submitted: 'Account created',
		retry: 'Try again',
		nameLabel: 'Name',
		namePlaceholder: 'Ada Lovelace',
		emailLabel: 'Email',
		emailPlaceholder: 'you@example.com',
		passwordLabel: 'Password',
		passwordPlaceholder: 'At least {count} characters',
		showPassword: 'Show password',
		hidePassword: 'Hide password',
		confirmPasswordLabel: 'Confirm password',
		confirmPasswordPlaceholder: 'Re-enter your password',
		terms: 'I agree to the Terms and Privacy Policy',
		strength: 'Password strength: {level}',
		strengthTooShort: 'Too short',
		strengthWeak: 'Weak',
		strengthFair: 'Fair',
		strengthGood: 'Good',
		strengthStrong: 'Strong',
		nameRequired: 'Enter your name.',
		emailRequired: 'Enter your email.',
		emailInvalid: "That doesn't look like an email address.",
		passwordRequired: 'Choose a password.',
		passwordTooShort: 'Use at least {count} characters.',
		confirmPasswordRequired: 'Confirm your password.',
		passwordMismatch: "Passwords don't match.",
		termsRequired: 'Accept the terms to continue.'
	};

	export type SignUpFormMessages = typeof signUpFormMessages;

	type Translate = (
		key: keyof SignUpFormMessages,
		values?: Record<string, string | number>
	) => string;

	export type SignUpFormClassNames = {
		/** Classes for the form element. */
		root?: string;
		/** Classes for the wrapper around the title and description. */
		header?: string;
		/** Classes for the heading. */
		title?: string;
		/** Classes for the line under the heading. */
		description?: string;
		/** Classes for the column that holds the input fields. */
		fields?: string;
		/** Classes for the password strength meter. */
		strength?: string;
		/** Classes for the terms checkbox and its error. */
		terms?: string;
		/** Classes for the submit button. */
		submit?: string;
		/** Classes for the content below the submit button. */
		footer?: string;
	};

	export interface SignUpFormProps {
		/** Controlled values (`bind:values`). Omit for uncontrolled. */
		values?: SignUpValues;
		/** Initial field values when uncontrolled. Missing fields start empty. */
		defaultValues?: Partial<SignUpValues>;
		/** Called with all field values whenever a field changes. */
		onValuesChange?: (values: SignUpValues) => void;
		/** Called with valid values only. Return a promise to drive the button status. */
		onSubmit?: (values: SignUpValues) => void | Promise<void>;
		/** Replace the built-in rules - return a message per invalid field. */
		validate?: (values: SignUpValues) => SignUpErrors;
		/** Controlled submit status (`bind:status`). Omit to let the form track it. */
		status?: SignUpStatus;
		/** Form-level failure message, shown above the submit button. */
		errorMessage?: string;
		/** Heading above the fields, as text or a snippet. Pass null to hide it. Default: "Create your account" */
		title?: string | Snippet | null;
		/** Line under the heading, as text or a snippet. Pass null to hide it. Default: "Start building in under a minute." */
		description?: string | Snippet | null;
		/** Submit button text. Default: "Create account" */
		submitLabel?: string;
		/** Content below the submit button, e.g. a sign-in link. */
		footer?: Snippet;
		/** Show the password strength meter. Default: true */
		strengthMeter?: boolean;
		/** Override any built-in string. */
		labels?: Partial<SignUpFormMessages>;
		/** Classes merged onto the form element. */
		class?: string;
		/** Classes for inner parts: root, header, title, description, fields, strength, terms, submit, footer. */
		classNames?: SignUpFormClassNames;
	}

	const EMPTY_VALUES: SignUpValues = {
		name: '',
		email: '',
		password: '',
		confirmPassword: '',
		terms: false
	};

	// Deliberately permissive. Full RFC 5322 matching is impractical in a regex and
	// rejects addresses that deliver fine; the only real check is sending mail.
	const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

	const MIN_PASSWORD_LENGTH = 8;

	/** Message key per `passwordStrength` score. */
	const STRENGTH_LABELS = [
		'strengthTooShort',
		'strengthWeak',
		'strengthFair',
		'strengthGood',
		'strengthStrong'
	] as const satisfies readonly (keyof SignUpFormMessages)[];

	const STRENGTH_COLORS = [
		'bg-destructive',
		'bg-destructive',
		'bg-amber-500',
		'bg-amber-400',
		'bg-(--color-success)'
	] as const;

	/**
	 * Length-weighted strength score, 0-4. NIST SP 800-63B advises against
	 * composition requirements and treats length as the dominant factor, so extra
	 * character classes only nudge the score - they can't rescue a short password.
	 * This is a heuristic for feedback, not entropy estimation; pair it with a
	 * breach-list check server-side for anything real.
	 */
	export function passwordStrength(password: string): number {
		if (password.length < MIN_PASSWORD_LENGTH) return 0;

		let score = 1;
		if (password.length >= 12) score += 1;
		if (password.length >= 16) score += 1;

		const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
			pattern.test(password)
		).length;
		if (classes >= 3) score += 1;

		return Math.min(score, 4);
	}

	function defaultValidate(values: SignUpValues, t: Translate): SignUpErrors {
		const errors: SignUpErrors = {};

		if (!values.name.trim()) {
			errors.name = t('nameRequired');
		}

		if (!values.email.trim()) {
			errors.email = t('emailRequired');
		} else if (!EMAIL_PATTERN.test(values.email)) {
			errors.email = t('emailInvalid');
		}

		if (!values.password) {
			errors.password = t('passwordRequired');
		} else if (values.password.length < MIN_PASSWORD_LENGTH) {
			errors.password = t('passwordTooShort', { count: MIN_PASSWORD_LENGTH });
		}

		if (!values.confirmPassword) {
			errors.confirmPassword = t('confirmPasswordRequired');
		} else if (values.confirmPassword !== values.password) {
			errors.confirmPassword = t('passwordMismatch');
		}

		if (!values.terms) {
			errors.terms = t('termsRequired');
		}

		return errors;
	}

	function riseFade(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: 180,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -4}px)`
		};
	}

	function errorRise(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: 200,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -4}px); filter: blur(${(1 - t) * 4}px)`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Eye, EyeOff, Lock, Mail, User } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import StatefulButton from './button/stateful-button.svelte';
	import Checkbox from './checkbox.svelte';
	import Input from './input.svelte';

	let {
		values: valuesProp = $bindable(),
		defaultValues,
		onValuesChange,
		onSubmit,
		validate,
		status: statusProp = $bindable(),
		errorMessage,
		title: titleProp,
		description: descriptionProp,
		submitLabel,
		footer,
		strengthMeter = true,
		labels,
		class: className,
		classNames
	}: SignUpFormProps = $props();

	const t = useMessages('signUpForm', signUpFormMessages, () => labels);
	// `null` still hides the header text; only an omitted prop falls back.
	const reduce = useReducedMotion();
	const baseId = untrack(
		() => `beui-signup-${Math.random().toString(36).slice(2, 10)}`
	);

	let internalValues = $state<SignUpValues>(
		untrack(() => ({ ...EMPTY_VALUES, ...defaultValues }))
	);
	const currentValues = $derived(
		valuesProp === undefined ? internalValues : valuesProp
	);
	const controlledValues = $derived(valuesProp !== undefined);

	let internalStatus = $state<SignUpStatus>('idle');
	const status = $derived(statusProp ?? internalStatus);

	let revealPassword = $state(false);

	// "Reward early, punish late": errors are computed on every change, but a
	// field only *shows* its error once it has been blurred (or submit touched
	// everything). So a first entry is never flagged mid-typing, while a field
	// already in error clears the moment it becomes valid.
	let touched = $state<Partial<Record<keyof SignUpValues, boolean>>>({});

	const errors = $derived(
		validate ? validate(currentValues) : defaultValidate(currentValues, t)
	);

	function setValue<K extends keyof SignUpValues>(
		key: K,
		next: SignUpValues[K]
	) {
		const nextValues = { ...currentValues, [key]: next };
		if (!controlledValues) {
			internalValues = nextValues;
			if (statusProp === undefined) {
				internalStatus =
					internalStatus === 'success' || internalStatus === 'error'
						? 'idle'
						: internalStatus;
			}
		} else {
			valuesProp = nextValues;
		}
		onValuesChange?.(nextValues);
	}

	function touch(key: keyof SignUpValues) {
		if (!touched[key]) touched = { ...touched, [key]: true };
	}

	/** Error to render for a field - hidden until the field has been touched. */
	function shownError(key: keyof SignUpValues) {
		return touched[key] ? errors[key] : undefined;
	}

	/** Success check draws only once a touched field is non-empty and valid. */
	function isValid(key: keyof SignUpValues) {
		return Boolean(touched[key]) && !errors[key] && Boolean(currentValues[key]);
	}

	const strength = $derived(passwordStrength(currentValues.password));
	const showStrength = $derived(
		strengthMeter && currentValues.password.length > 0
	);
	const isSubmitting = $derived(status === 'loading');

	const barSprings = Array.from(
		{ length: 4 },
		() =>
			new Spring(0, {
				stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
				damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
			})
	);

	$effect(() => {
		barSprings.forEach((spring, index) => {
			const target = index < strength ? 1 : 0;
			if (reduce.current) void spring.set(target, { instant: true });
			else spring.target = target;
		});
	});

	function setStatus(next: SignUpStatus) {
		if (statusProp === undefined) internalStatus = next;
		else statusProp = next;
	}

	async function handleSubmit() {
		touched = {
			name: true,
			email: true,
			password: true,
			confirmPassword: true,
			terms: true
		};

		if (Object.keys(errors).length > 0) return;
		if (!onSubmit) return;

		setStatus('loading');
		try {
			await onSubmit(currentValues);
			setStatus('success');
		} catch {
			setStatus('error');
		}
	}

	const termsErrorId = `${baseId}-terms-error`;
	const formErrorId = `${baseId}-form-error`;

	const titlePresent = $derived(
		titleProp === undefined ? true : titleProp !== null
	);
	const descriptionPresent = $derived(
		descriptionProp === undefined ? true : descriptionProp !== null
	);
</script>

{#snippet userIcon()}
	<User />
{/snippet}
{#snippet mailIcon()}
	<Mail />
{/snippet}
{#snippet lockIcon()}
	<Lock />
{/snippet}
{#snippet passwordToggle()}
	<button
		type="button"
		disabled={isSubmitting}
		onclick={() => (revealPassword = !revealPassword)}
		aria-label={t(revealPassword ? 'hidePassword' : 'showPassword')}
		class="text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground"
	>
		{#if revealPassword}
			<EyeOff />
		{:else}
			<Eye />
		{/if}
	</button>
{/snippet}

<form
	novalidate
	onsubmit={(event) => {
		event.preventDefault();
		void handleSubmit();
	}}
	class={cn(
		'flex w-full max-w-sm flex-col gap-5 rounded-3xl border border-border p-6',
		className,
		classNames?.root
	)}
>
	{#if titlePresent || descriptionPresent}
		<div class={cn('flex flex-col gap-1', classNames?.header)}>
			{#if titlePresent}
				<h2
					class={cn(
						'text-xl font-medium tracking-tight text-foreground',
						classNames?.title
					)}
				>
					{#if titleProp === undefined}
						{t('title')}
					{:else if typeof titleProp === 'string'}
						{titleProp}
					{:else if typeof titleProp === 'function'}
						{@render titleProp()}
					{/if}
				</h2>
			{/if}
			{#if descriptionPresent}
				<p
					class={cn(
						'text-sm text-muted-foreground',
						classNames?.description
					)}
				>
					{#if descriptionProp === undefined}
						{t('description')}
					{:else if typeof descriptionProp === 'string'}
						{descriptionProp}
					{:else if typeof descriptionProp === 'function'}
						{@render descriptionProp()}
					{/if}
				</p>
			{/if}
		</div>
	{/if}

	<div class={cn('flex flex-col gap-1', classNames?.fields)}>
		<Input
			label={t('nameLabel')}
			autocomplete="name"
			placeholder={t('namePlaceholder')}
			leftIcon={userIcon}
			disabled={isSubmitting}
			value={currentValues.name}
			onChange={(next) => setValue('name', next)}
			onblur={() => touch('name')}
			error={shownError('name')}
			reserveErrorLine
			success={isValid('name')}
		/>

		<Input
			label={t('emailLabel')}
			type="email"
			inputmode="email"
			autocomplete="email"
			placeholder={t('emailPlaceholder')}
			leftIcon={mailIcon}
			disabled={isSubmitting}
			value={currentValues.email}
			onChange={(next) => setValue('email', next)}
			onblur={() => touch('email')}
			error={shownError('email')}
			reserveErrorLine
			success={isValid('email')}
		/>

		<div class="flex flex-col gap-2">
			<Input
				label={t('passwordLabel')}
				type={revealPassword ? 'text' : 'password'}
				autocomplete="new-password"
				placeholder={t('passwordPlaceholder', { count: MIN_PASSWORD_LENGTH })}
				leftIcon={lockIcon}
				rightIcon={passwordToggle}
				disabled={isSubmitting}
				value={currentValues.password}
				onChange={(next) => setValue('password', next)}
				onblur={() => touch('password')}
				error={shownError('password')}
				reserveErrorLine
			/>

			{#if showStrength}
				<div
					transition:riseFade={{ reduce: reduce.current }}
					class={cn('flex flex-col gap-1.5 px-1', classNames?.strength)}
				>
					<div class="flex gap-1.5" aria-hidden="true">
						{#each barSprings as bar, index (index)}
							<span
								class="h-1 flex-1 overflow-hidden rounded-full bg-muted-foreground/20"
							>
								<!-- scaleX rather than width - transforms only, per the
									 motion conventions, and it keeps the bar off layout. -->
								<span
									class={cn(
										'block h-full w-full origin-left rounded-full',
										STRENGTH_COLORS[strength]
									)}
									style="transform: scaleX({bar.current});"
								></span>
							</span>
						{/each}
					</div>
					<p aria-live="polite" class="text-xs text-muted-foreground">
						{t('strength', { level: t(STRENGTH_LABELS[strength]) })}
					</p>
				</div>
			{/if}
		</div>

		<Input
			label={t('confirmPasswordLabel')}
			type={revealPassword ? 'text' : 'password'}
			autocomplete="new-password"
			placeholder={t('confirmPasswordPlaceholder')}
			leftIcon={lockIcon}
			disabled={isSubmitting}
			value={currentValues.confirmPassword}
			onChange={(next) => setValue('confirmPassword', next)}
			onblur={() => touch('confirmPassword')}
			error={shownError('confirmPassword')}
			reserveErrorLine
			success={isValid('confirmPassword')}
		/>
	</div>

	<div class={cn('flex flex-col gap-1.5', classNames?.terms)}>
		<Checkbox
			checked={currentValues.terms}
			disabled={isSubmitting}
			onCheckedChange={(next) => {
				setValue('terms', next);
				touch('terms');
			}}
			label={t('terms')}
			aria-describedby={shownError('terms') ? termsErrorId : undefined}
		/>
		{#if shownError('terms')}
			<p
				id={termsErrorId}
				role="alert"
				transition:errorRise={{ reduce: reduce.current }}
				class="px-1 text-xs text-destructive"
			>
				{shownError('terms')}
			</p>
		{/if}
	</div>

	{#if errorMessage}
		<p
			id={formErrorId}
			role="alert"
			transition:riseFade={{ reduce: reduce.current }}
			class="rounded-2xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
		>
			{errorMessage}
		</p>
	{/if}

	<StatefulButton
		type="submit"
		size="lg"
		state={status}
		loadingText={t('submitting')}
		successText={t('submitted')}
		errorText={t('retry')}
		aria-describedby={errorMessage ? formErrorId : undefined}
		class={cn('w-full', classNames?.submit)}
	>
		{submitLabel ?? t('submit')}
	</StatefulButton>

	{#if footer}
		<div
			class={cn(
				'text-center text-sm text-muted-foreground',
				classNames?.footer
			)}
		>
			{@render footer()}
		</div>
	{/if}
</form>
