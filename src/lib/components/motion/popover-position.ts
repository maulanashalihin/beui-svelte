// Port of beUI React's `usePopoverPortalPosition` (components/motion/popover-position.ts).
//
// The React hook measures a trigger and a portalled panel in viewport
// coordinates and re-measures on resize/scroll. Svelte has no hook lifecycle
// here, so the measurement loop lives in a small tracker: the consumer owns
// reactive layout state and bridges `onLayout` into a `$state` variable.

export type PortalLayout = {
	trigger: {
		left: number;
		top: number;
		width: number;
		height: number;
	};
	content: {
		width: number;
		height: number;
	};
};

function sameLayout(a: PortalLayout | null, b: PortalLayout) {
	return (
		a?.trigger.left === b.trigger.left &&
		a.trigger.top === b.trigger.top &&
		a.trigger.width === b.trigger.width &&
		a.trigger.height === b.trigger.height &&
		a.content.width === b.content.width &&
		a.content.height === b.content.height
	);
}

/** Measures a trigger and portalled panel in viewport coordinates. */
export class PopoverPositionTracker {
	#observer: ResizeObserver | null = null;
	#layout: PortalLayout | null = null;
	#started = false;

	constructor(
		private readonly getTrigger: () => HTMLElement | null,
		private readonly getContent: () => HTMLElement | null,
		private readonly onLayout: (layout: PortalLayout) => void
	) {}

	/** Re-measure now; reports only when the layout actually changed. */
	update = () => {
		const trigger = this.getTrigger();
		const content = this.getContent();
		if (!trigger || !content) return;

		const rect = trigger.getBoundingClientRect();
		const next: PortalLayout = {
			trigger: {
				left: rect.left,
				top: rect.top,
				width: rect.width,
				height: rect.height
			},
			content: {
				width: content.offsetWidth,
				height: content.offsetHeight
			}
		};
		if (!sameLayout(this.#layout, next)) {
			this.#layout = next;
			this.onLayout(next);
		}
	};

	/**
	 * Measure once, then keep measuring on resize/scroll while `active`.
	 * Call `stop()` from the owner's cleanup.
	 */
	start(active: boolean) {
		this.stop();
		this.update();
		if (!active) return;
		this.#started = true;

		const observer = new ResizeObserver(this.update);
		const trigger = this.getTrigger();
		const content = this.getContent();
		if (trigger) observer.observe(trigger);
		if (content) observer.observe(content);
		this.#observer = observer;

		window.addEventListener('scroll', this.update, true);
		window.addEventListener('resize', this.update);
	}

	stop() {
		if (!this.#started && !this.#observer) return;
		this.#started = false;
		this.#observer?.disconnect();
		this.#observer = null;
		window.removeEventListener('scroll', this.update, true);
		window.removeEventListener('resize', this.update);
	}
}
