import { onDestroy, untrack } from 'svelte';
import type { AnimatedToast, ToastInput, UseAnimatedToastStackOptions } from './types.svelte';

let idSeed = 0;

function createToast(input: ToastInput, defaultDuration: number): AnimatedToast {
	return {
		duration: defaultDuration,
		dismissible: true,
		...input,
		id: input.id ?? `toast-${Date.now()}-${idSeed++}`,
		createdAt: Date.now()
	};
}

type ToastTimer = {
	/** createdAt and duration: a change restarts the countdown. */
	signature: string;
	/** Time left when not running. */
	remaining: number;
	/** When it fires, while running. */
	deadline: number;
	timer: ReturnType<typeof setTimeout> | null;
};

/**
 * Toast list + auto-dismiss countdowns. Port of beUI React's
 * `useAnimatedToastStack()`: countdowns stop while the stack is held (hover /
 * focus / open island via `pause`) or the tab is hidden.
 */
export function useAnimatedToastStack(options: UseAnimatedToastStackOptions = {}) {
	const { initialToasts = [], defaultDuration = 4200, limit } = untrack(() => options);
	const toastTimers = new Map<string, ToastTimer>();
	// Countdowns stop while the stack is hovered or focused, and while the tab
	// is hidden, so a toast never runs out while someone is reading it or away.
	const hold = { hovered: false, hidden: false };
	let toasts = $state<AnimatedToast[]>(
		initialToasts.map((toast) => createToast(toast, defaultDuration))
	);

	function dismissToast(id: string) {
		toasts = toasts.filter((toast) => toast.id !== id);
	}

	function clearToasts() {
		toasts = [];
	}

	function showToast(input: ToastInput): string {
		const toast = createToast(input, defaultDuration);
		const next = [...toasts, toast];
		toasts = typeof limit === 'number' ? next.slice(-limit) : next;
		return toast.id;
	}

	function updateToast(id: string, patch: Partial<ToastInput>) {
		toasts = toasts.map((toast) =>
			toast.id === id
				? {
						...toast,
						...patch,
						id,
						createdAt: patch.duration === undefined ? toast.createdAt : Date.now()
					}
				: toast
		);
	}

	function setToasts(next: AnimatedToast[] | ((current: AnimatedToast[]) => AnimatedToast[])) {
		toasts = typeof next === 'function' ? next(toasts) : next;
	}

	function run(id: string, entry: ToastTimer) {
		entry.deadline = Date.now() + entry.remaining;
		entry.timer = setTimeout(() => {
			toastTimers.delete(id);
			dismissToast(id);
		}, entry.remaining);
	}

	function stopAll() {
		toastTimers.forEach((entry) => {
			if (entry.timer === null) return;
			clearTimeout(entry.timer);
			entry.timer = null;
			entry.remaining = Math.max(entry.deadline - Date.now(), 0);
		});
	}

	function startAll() {
		if (hold.hovered || hold.hidden) return;
		toastTimers.forEach((entry, id) => {
			if (entry.timer === null) run(id, entry);
		});
	}

	$effect(() => {
		const list = toasts;
		const activeIds = new Set(list.map((toast) => toast.id));

		toastTimers.forEach((entry, id) => {
			if (!activeIds.has(id)) {
				if (entry.timer !== null) clearTimeout(entry.timer);
				toastTimers.delete(id);
			}
		});

		list.forEach((toast) => {
			const duration = toast.duration ?? defaultDuration;
			const existing = toastTimers.get(toast.id);

			if (duration <= 0) {
				if (existing) {
					if (existing.timer !== null) clearTimeout(existing.timer);
					toastTimers.delete(toast.id);
				}
				return;
			}

			const createdAt = toast.createdAt ?? Date.now();
			const signature = `${createdAt}:${duration}`;

			if (existing?.signature === signature) {
				return;
			}

			if (existing?.timer != null) {
				clearTimeout(existing.timer);
			}

			const entry: ToastTimer = {
				signature,
				remaining: Math.max(duration - (Date.now() - createdAt), 0),
				deadline: 0,
				timer: null
			};
			toastTimers.set(toast.id, entry);
			// A toast that arrives while the stack is held waits its full time.
			if (!hold.hovered && !hold.hidden) run(toast.id, entry);
		});
	});

	$effect(() => {
		const onVisibility = () => {
			hold.hidden = document.hidden;
			if (document.hidden) stopAll();
			else startAll();
		};
		hold.hidden = document.hidden;
		document.addEventListener('visibilitychange', onVisibility);
		return () => document.removeEventListener('visibilitychange', onVisibility);
	});

	onDestroy(() => {
		toastTimers.forEach((entry) => {
			if (entry.timer !== null) clearTimeout(entry.timer);
		});
		toastTimers.clear();
	});

	/** Stop every countdown, e.g. while the stack is open. Pass to the stack's `onPause`. */
	function pause() {
		hold.hovered = true;
		stopAll();
	}

	/** Restart them with the time each had left. Pass to the stack's `onResume`. */
	function resume() {
		hold.hovered = false;
		startAll();
	}

	return {
		get toasts() {
			return toasts;
		},
		showToast,
		updateToast,
		dismissToast,
		clearToasts,
		setToasts,
		pause,
		resume
	};
}
