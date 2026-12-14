<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { cubicBezier, easeOut } from '../../easing';

	export interface FeedbackData {
		/** Text from the message field, as typed. Never blank. */
		message: string;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const feedbackWidgetMessages = {
		title: 'Help us improve',
		placeholder: 'Share an idea or report a bug',
		close: 'Close',
		cancel: 'Cancel',
		submit: 'Submit',
		sending: 'Sending',
		sentTitle: 'Thanks!',
		sentDescription: 'Your feedback helps us build something better.',
		errorTitle: 'Something went wrong',
		errorDescription: "We couldn't send your feedback. Please try again.",
		retry: 'Try again'
	};

	export type FeedbackWidgetMessages = typeof feedbackWidgetMessages;

	export interface FeedbackWidgetProps {
		/** Called on submit. May be async; the button shows a sending status until it resolves. */
		onSubmit?: (data: FeedbackData) => void | Promise<void>;
		/** Corner the widget sits in and grows from. Default: "bottom-right" */
		position?: 'bottom-right' | 'bottom-left';
		/** Heading of the open form. Default: "Help us improve" */
		title?: string;
		/** Placeholder of the message field. Default: "Share an idea or report a bug" */
		placeholder?: string;
		/** Icon on the closed trigger button. Defaults to a message icon. */
		icon?: Snippet;
		/** Override any built-in string. */
		labels?: Partial<FeedbackWidgetMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	type Status = 'idle' | 'open' | 'sending' | 'sent' | 'error';

	const SUCCESS_DURATION_MS = 1600;

	// The trigger grows into the panel with a slight overshoot on open, then uses
	// a calmer curve on close so dismissing feels faster and less prominent.
	const MORPH_OPEN_EASE = cubicBezier(0.34, 1.25, 0.64, 1);
	const MORPH_CLOSE_EASE = cubicBezier(0.22, 1, 0.36, 1);
	const MORPH_OPEN_DURATION = 400;
	const MORPH_CLOSE_DURATION = 280;
	const MORPH_SLIDE = 40;
	const MORPH_SCALE = 0.97;

	// Celebration sprinkles that burst from the success icon.
	const SPRINKLES = Array.from({ length: 8 }, (_, i) => {
		const angle = (i / 8) * Math.PI * 2;
		return {
			x: Math.cos(angle) * 26,
			y: Math.sin(angle) * 26,
			color: i % 2 === 0 ? 'var(--color-success)' : 'var(--accent)'
		};
	});

	function viewIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 180 : 240,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 8}px); filter: blur(${(1 - t) * 4}px)`
		};
	}

</script>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { AlertCircle, MessageSquare, X } from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { SPRING_PRESS } from '../../ease';
	import { EASE_OUT_CSS } from '../../ease-css';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { usePresence } from '../../hooks/use-presence.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import StatefulButton from './button/stateful-button.svelte';
	import Button from './button/button-base.svelte';

	let {
		onSubmit,
		position = 'bottom-right',
		title: titleProp,
		placeholder: placeholderProp,
		icon,
		labels,
		class: className
	}: FeedbackWidgetProps = $props();

	const t = useMessages('feedbackWidget', feedbackWidgetMessages, () => labels);
	const title = $derived(titleProp ?? t('title'));
	const placeholder = $derived(placeholderProp ?? t('placeholder'));
	const reduce = useReducedMotion();
	const titleId = untrack(
		() => `beui-feedback-${Math.random().toString(36).slice(2, 10)}-title`
	);

	let rootEl = $state<HTMLDivElement | null>(null);
	let textareaEl = $state<HTMLTextAreaElement | null>(null);
	let contentEl = $state<HTMLDivElement | null>(null);
	let contentH = $state(0);

	let status = $state<Status>('idle');
	let message = $state('');

	const openPanel = $derived(status !== 'idle');
	const busy = $derived(status === 'sending');
	const view = $derived<'form' | 'sent' | 'error'>(
		status === 'sent' ? 'sent' : status === 'error' ? 'error' : 'form'
	);
	const left = $derived(position === 'bottom-left');
	const contentOffset = $derived(left ? -MORPH_SLIDE : MORPH_SLIDE);

	let closeTimer: ReturnType<typeof setTimeout> | null = null;

	function clearCloseTimer() {
		if (closeTimer === null) return;
		clearTimeout(closeTimer);
		closeTimer = null;
	}

	function close() {
		clearCloseTimer();
		status = 'idle';
		message = '';
	}

	onDestroy(clearCloseTimer);

	// Dismiss on escape or outside click while open (but not mid-send).
	useDismiss({
		open: () => openPanel,
		onDismiss: () => {
			if (!busy) close();
		},
		layerEl: () => rootEl
	});

	// Match the wallet account switcher's staged interaction: focusing while
	// the surface is still expanding makes the caret and focus state appear
	// inside a scaled panel. Arm the field once the open morph has settled.
	$effect(() => {
		if (status !== 'open') return;
		const timer = setTimeout(
			() => textareaEl?.focus(),
			reduce.current ? 0 : MORPH_OPEN_DURATION
		);
		return () => clearTimeout(timer);
	});

	function scheduleSuccessClose() {
		clearCloseTimer();
		closeTimer = setTimeout(close, SUCCESS_DURATION_MS);
	}

	async function submit() {
		if (busy || message.trim().length === 0) return;
		status = 'sending';
		try {
			await onSubmit?.({ message });
			status = 'sent';
			scheduleSuccessClose();
		} catch {
			// Preserve the message so a rejected submission can be retried.
			status = 'error';
		}
	}

	// One persistent shell grows out of the corner trigger. The shell tweens
	// width/height/radius on the morph curves; the contents crossfade inside it
	// on their own shorter timing so the surface leads the reveal.
	const presence = usePresence(
		() => openPanel,
		() => (reduce.current ? 0 : MORPH_CLOSE_DURATION + 20)
	);

	const morphProg = new Tween(0, {
		duration: MORPH_OPEN_DURATION,
		easing: MORPH_OPEN_EASE
	});
	const heightTween = new Tween(48, {
		duration: MORPH_OPEN_DURATION,
		easing: MORPH_OPEN_EASE
	});

	let openWidth = $state(320);

	$effect(() => {
		if (openPanel && typeof window !== 'undefined') {
			openWidth = Math.min(320, window.innerWidth * 0.86);
		}
		const duration = reduce.current
			? 0
			: openPanel
				? MORPH_OPEN_DURATION
				: MORPH_CLOSE_DURATION;
		const easing = openPanel ? MORPH_OPEN_EASE : MORPH_CLOSE_EASE;
		void morphProg.set(openPanel ? 1 : 0, { duration, easing });
	});

	$effect(() => {
		const node = contentEl;
		if (!node) return;
		const measure = () => (contentH = node.offsetHeight);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});

	const panelH = $derived(contentH > 0 ? contentH + 16 : 48);

	$effect(() => {
		const duration = reduce.current
			? 0
			: openPanel
				? MORPH_OPEN_DURATION
				: MORPH_CLOSE_DURATION;
		const easing = openPanel ? MORPH_OPEN_EASE : MORPH_CLOSE_EASE;
		void heightTween.set(openPanel ? panelH : 48, { duration, easing });
	});

	const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
	const shellW = $derived(48 + (openWidth - 48) * morphProg.current);
	const shellRadius = $derived(40 - 20 * clamp01(morphProg.current));
	const shellPad = $derived(8 * clamp01(morphProg.current));
	const contentProg = $derived(clamp01(morphProg.current));
	const contentX = $derived((1 - morphProg.current) * contentOffset);
	const contentScale = $derived(
		MORPH_SCALE + (1 - MORPH_SCALE) * morphProg.current
	);
	const contentBlur = $derived(2 * (1 - contentProg));

	// Trigger icon settles in from a slight rotation each time it reappears.
	const iconProg = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	const pressSpring = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let triggerPressed = $state(false);

	$effect(() => {
		if (openPanel) {
			void iconProg.set(0, { instant: true });
		} else {
			iconProg.target = 1;
		}
		pressSpring.target =
			triggerPressed && !reduce.current ? 0.92 : 1;
	});

	const successSpring = new Spring(0, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});

	$effect(() => {
		successSpring.target = view === 'sent' && status === 'sent' ? 1 : 0;
	});
</script>

<div
	bind:this={rootEl}
	class={cn(
		'pointer-events-none absolute bottom-4 z-30',
		left ? 'left-4' : 'right-4',
		className
	)}
>
	<div
		style="width: {shellW}px; height: {heightTween.current}px; border-radius: {shellRadius}px; padding: {shellPad}px; transform-origin: {left
			? 'bottom left'
			: 'bottom right'};"
		class={cn(
			'pointer-events-auto absolute bottom-0 overflow-hidden border border-border bg-background text-foreground shadow-lg',
			left ? 'left-0' : 'right-0'
		)}
	>
		{#if presence.present}
			<div
				inert={!openPanel}
				style="opacity: {contentProg}; transform: translateX({contentX}px) scale({contentScale}); filter: blur({contentBlur}px);"
			>
				<div bind:this={contentEl}>
					{#key view}
						{#if view === 'sent'}
							<div in:viewIn={{ reduce: reduce.current }}>
								<div
									class="flex flex-col items-center justify-center gap-1.5 rounded-[20px] bg-border/60 px-4 py-6 text-center"
								>
									<div
										class="relative mb-1 flex h-12 w-12 items-center justify-center"
									>
										{#if !reduce.current}
											{#each SPRINKLES as sprinkle, i (i)}
												<span
													class="feedback-sprinkle absolute h-1.5 w-1.5 rounded-full"
													style="--sx: {sprinkle.x}px; --sy: {sprinkle.y}px; background-color: {sprinkle.color}; animation-delay: {0.18 +
														i * 0.02}s; animation-timing-function: {EASE_OUT_CSS};"
												></span>
											{/each}
										{/if}
										<div
											style="transform: scale({reduce.current ? 1 : successSpring.current});"
											class="flex h-12 w-12 items-center justify-center rounded-full bg-(--color-success)"
										>
											<svg
												viewBox="0 0 24 24"
												fill="none"
												class="h-5 w-5 text-white"
											>
												<path
													d="M5 12.5l4.5 4.5L19 7.5"
													stroke="currentColor"
													stroke-width="2.5"
													stroke-linecap="round"
													stroke-linejoin="round"
													pathLength="1"
													class="feedback-check-path"
													style={reduce.current
														? 'animation-duration: 0ms;'
														: undefined}
												/>
											</svg>
										</div>
									</div>
									<h3 class="text-sm font-medium text-foreground">
										{t('sentTitle')}
									</h3>
									<p
										class="text-xs leading-relaxed text-muted-foreground"
									>
										{t('sentDescription')}
									</p>
								</div>
							</div>
						{:else if view === 'error'}
							<div in:viewIn={{ reduce: reduce.current }}>
								<div
									role="alert"
									class="rounded-[20px] bg-border/60 px-4 py-5 text-center"
								>
									<div
										class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"
									>
										<AlertCircle class="h-5 w-5" />
									</div>
									<h3
										class="mt-3 text-sm font-medium text-foreground"
									>
										{t('errorTitle')}
									</h3>
									<p
										class="mt-1 text-xs leading-relaxed text-muted-foreground"
									>
										{t('errorDescription')}
									</p>
									<Button size="sm" onclick={() => void submit()} class="mt-4">
										{t('retry')}
									</Button>
								</div>
							</div>
						{:else}
							<div in:viewIn={{ reduce: reduce.current }}>
								<div
									class="min-h-[150px] rounded-[20px] bg-border/60 px-4 py-3.5"
								>
									<div
										class="flex items-start justify-between gap-3"
									>
										<h3
											id={titleId}
											class="text-sm font-medium text-foreground"
										>
											{title}
										</h3>
										<button
											type="button"
											onclick={close}
											aria-label={t('close')}
											class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foreground/[0.07] text-muted-foreground transition-colors hover:text-foreground"
										>
											<X class="h-3 w-3" />
										</button>
									</div>
									<textarea
										bind:this={textareaEl}
										aria-labelledby={titleId}
										value={message}
										oninput={(event) =>
											(message = event.currentTarget.value)}
										placeholder={placeholder}
										disabled={busy}
										rows={3}
										class="mt-2 w-full resize-none bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/60 md:text-sm"
									></textarea>
								</div>

								<div class="flex items-center gap-2 px-1 pt-2 pb-1">
									<Button
										variant="secondary"
										size="md"
										onclick={close}
										disabled={busy}
										class="flex-1 bg-border text-muted-foreground hover:text-foreground"
									>
										{t('cancel')}
									</Button>
									<StatefulButton
										state={busy ? 'loading' : 'idle'}
										loadingText={t('sending')}
										size="md"
										onclick={() => void submit()}
										disabled={busy || message.trim().length === 0}
										class="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
									>
										{t('submit')}
									</StatefulButton>
								</div>
							</div>
						{/if}
					{/key}
				</div>
			</div>
		{:else}
			<button
				type="button"
				onclick={() => {
					clearCloseTimer();
					status = 'open';
				}}
				aria-label={title}
				aria-haspopup="dialog"
				onpointerdown={() => (triggerPressed = true)}
				onpointerup={() => (triggerPressed = false)}
				onpointerleave={() => (triggerPressed = false)}
				onpointercancel={() => (triggerPressed = false)}
				style="transform: scale({pressSpring.current});"
				class={cn(
					'absolute bottom-0 flex h-12 w-12 items-center justify-center bg-transparent text-foreground',
					left ? 'left-0' : 'right-0'
				)}
			>
				<span
					style="transform: rotate({45 * (1 - iconProg.current)}deg) scale({0.97 +
						0.03 * iconProg.current});"
					class="grid h-5 w-5 shrink-0 place-items-center [&>svg]:h-full [&>svg]:w-full"
				>
					{#if icon}
						{@render icon()}
					{:else}
						<MessageSquare class="h-5 w-5" />
					{/if}
				</span>
			</button>
		{/if}
	</div>
</div>

<style>
	.feedback-sprinkle {
		animation: beui-feedback-sprinkle 0.6s both;
	}
	@keyframes beui-feedback-sprinkle {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx), var(--sy)) scale(0.4);
		}
	}
	.feedback-check-path {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: beui-feedback-draw 0.35s cubic-bezier(0.16, 1, 0.3, 1) 0.15s forwards;
	}
	@keyframes beui-feedback-draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.feedback-check-path {
			animation-duration: 0ms !important;
		}
		.feedback-sprinkle {
			animation-duration: 0ms !important;
		}
	}
</style>
