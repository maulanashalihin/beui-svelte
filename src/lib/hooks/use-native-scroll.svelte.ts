type ScrollSource = Window | HTMLElement;

function readMetrics(target: ScrollSource) {
	if (target instanceof Window) {
		const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
		return { y: window.scrollY, max };
	}
	return {
		y: target.scrollTop,
		max: Math.max(0, target.scrollHeight - target.clientHeight)
	};
}

/**
 * Live scroll state (offset, 0..1 progress, px/frame velocity) for a window
 * or element source, from native scroll events. The getter returning null
 * disables tracking (e.g. while Lenis owns the scroll).
 */
export function useNativeScroll(getTarget: () => ScrollSource | null) {
	let scrollY = $state(0);
	let progress = $state(0);
	let velocity = $state(0);

	$effect(() => {
		const target = getTarget();
		if (!target) return;
		let lastY = readMetrics(target).y;
		let lastT = performance.now();
		const onScroll = () => {
			const { y, max } = readMetrics(target);
			const now = performance.now();
			const dt = now - lastT || 16;
			scrollY = y;
			progress = max > 0 ? y / max : 0;
			velocity = ((y - lastY) / dt) * 16;
			lastY = y;
			lastT = now;
		};
		onScroll();
		target.addEventListener('scroll', onScroll, { passive: true });
		return () => target.removeEventListener('scroll', onScroll);
	});

	return {
		scrollY: {
			get current() {
				return scrollY;
			}
		},
		progress: {
			get current() {
				return progress;
			}
		},
		velocity: {
			get current() {
				return velocity;
			}
		}
	};
}
