import { lockScroll, type ScrollLockOptions } from '../scroll-lock';

/** Locks page scroll while `locked` is true. Port of beUI React's `useScrollLock()`. */
export function useScrollLock(locked: () => boolean, options: ScrollLockOptions = {}) {
	$effect(() => {
		if (!locked()) return;
		return lockScroll(options);
	});
}
