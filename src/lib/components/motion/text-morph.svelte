<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface TextMorphProps {
		/** The text to show. Changing it morphs from the previous string. */
		text?: string;
		/** Fallback rich content when no `text` is given (rendered without a per-glyph morph). */
		children?: Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { SPRING_LAYOUT, SPRING_SWAP } from '../../ease';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	type GlyphState = {
		id: number;
		char: string;
		x: Spring<number>;
		y: Spring<number>;
		opacity: Tween<number>;
	};

	type LeavingState = {
		id: number;
		char: string;
		left: number;
		anchor: number | undefined;
		x: Spring<number>;
		y: Spring<number>;
		opacity: Tween<number>;
	};

	type GlyphData = { id: number; char: string };

	// Letters arrive one at a time and spring up into place. This spring is a
	// little looser than SPRING_SWAP on purpose: a small settle on each letter is
	// what makes the sequence read as letters landing rather than a fade.
	const SPRING_LETTER = { stiffness: 520, damping: 22, mass: 0.6 } as const;
	const STAGGER_IN = 0.035;
	// Leaving letters go faster than new ones arrive, so the exit never holds up the entry.
	const STAGGER_OUT = 0.02;
	const RISE = 8;

	/** Index pairs (old, new) of the longest common subsequence of two lists. */
	function lcsPairs(a: string[], b: string[]): [number, number][] {
		const cols = b.length + 1;
		const table = new Uint16Array((a.length + 1) * cols);
		for (let i = a.length - 1; i >= 0; i--) {
			for (let j = b.length - 1; j >= 0; j--) {
				table[i * cols + j] =
					a[i] === b[j]
						? table[(i + 1) * cols + j + 1] + 1
						: Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
			}
		}
		const pairs: [number, number][] = [];
		let i = 0;
		let j = 0;
		while (i < a.length && j < b.length) {
			if (a[i] === b[j]) {
				pairs.push([i, j]);
				i++;
				j++;
			} else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i++;
			else j++;
		}
		return pairs;
	}

	/** The nearest id in `ids` that is kept, searching one way first and then the other. */
	function nearestKept(
		index: number,
		ids: number[],
		kept: Set<number>,
		forwardFirst: boolean
	): number | undefined {
		const scan = (step: number) => {
			for (let k = index + step; k >= 0 && k < ids.length; k += step) {
				if (kept.has(ids[k]!)) return ids[k];
			}
			return undefined;
		};
		return forwardFirst ? (scan(1) ?? scan(-1)) : (scan(-1) ?? scan(1));
	}

	let { text, children, class: className }: TextMorphProps = $props();

	const reduce = useReducedMotion();

	const letterOpts = {
		stiffness: SPRING_LETTER.stiffness / SPRING_LETTER.mass,
		damping: SPRING_LETTER.damping / SPRING_LETTER.mass
	};
	const layoutOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const swapOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};

	function shownGlyph(id: number, char: string): GlyphState {
		return {
			id,
			char,
			x: new Spring(0, layoutOpts),
			y: new Spring(0, letterOpts),
			opacity: new Tween(1, { duration: 160, easing: easeOut })
		};
	}

	let nextId = 0;
	let glyphs = $state<GlyphState[]>(
		untrack(() => [...(text ?? '')].map((char) => shownGlyph(nextId++, char)))
	);
	let leaving = $state<LeavingState[]>([]);
	let prevText = untrack(() => text ?? '');
	let layout = new Map<number, number>();
	let innerEl = $state<HTMLElement | null>(null);

	const widthSpring = new Spring(0, swapOpts);
	let widthReady = $state(false);

	let enterTimers: ReturnType<typeof setTimeout>[] = [];
	let removeTimers: ReturnType<typeof setTimeout>[] = [];

	function measure(): Map<number, number> {
		const next = new Map<number, number>();
		if (!innerEl) return next;
		for (const el of innerEl.querySelectorAll<HTMLElement>('[data-glyph-id]')) {
			next.set(Number(el.dataset.glyphId), el.offsetLeft);
		}
		return next;
	}

	// On mount: pin the box to its measured width so the first morph springs
	// from the real width instead of zero.
	$effect(() => {
		void tick().then(() => {
			if (!innerEl) return;
			layout = measure();
			widthSpring.set(innerEl.offsetWidth, { instant: true });
			widthReady = true;
		});
	});

	// Unmount cleanup for every pending timer.
	$effect(() => {
		return () => {
			for (const t of enterTimers) clearTimeout(t);
			for (const t of removeTimers) clearTimeout(t);
		};
	});

	$effect(() => {
		const nextText = text ?? '';
		const isReduce = reduce.current;
		untrack(() => {
			if (nextText === prevText) return;
			for (const t of enterTimers) clearTimeout(t);
			enterTimers = [];

			if (isReduce) {
				glyphs = [...nextText].map((char) => shownGlyph(nextId++, char));
				leaving = [];
				prevText = nextText;
				void tick().then(() => {
					if (!innerEl) return;
					layout = measure();
					widthSpring.set(innerEl.offsetWidth, { instant: true });
					widthReady = true;
				});
				return;
			}

			// Pair the old glyphs with the new string by their longest common
			// subsequence: paired glyphs keep their id (and their element), the
			// rest leave or arrive, each tied to the nearest glyph that stays.
			const prevData: GlyphData[] = glyphs.map((g) => ({ id: g.id, char: g.char }));
			const chars = [...nextText];
			const pairs = lcsPairs(
				prevData.map((g) => g.char),
				chars
			);
			const reuse = new Map(pairs.map(([o, n]) => [n, prevData[o]!.id]));
			const newData: GlyphData[] = chars.map((char, index) => {
				const id = reuse.get(index) ?? nextId++;
				return { id, char };
			});
			const kept = new Set(reuse.values());
			const oldIds = prevData.map((g) => g.id);
			const newIds = newData.map((g) => g.id);
			const leaveAnchor = new Map<number, number>();
			oldIds.forEach((id, index) => {
				if (kept.has(id)) return;
				const anchor = nearestKept(index, oldIds, kept, true);
				if (anchor !== undefined) leaveAnchor.set(id, anchor);
			});
			const enterAnchor = new Map<number, number>();
			newIds.forEach((id, index) => {
				if (kept.has(id)) return;
				const anchor = nearestKept(index, newIds, kept, false);
				if (anchor !== undefined) enterAnchor.set(id, anchor);
			});
			const enterOrder = new Map(
				newIds.filter((id) => !kept.has(id)).map((id, order) => [id, order])
			);
			const leaveOrder = new Map(
				oldIds
					.filter((id) => !kept.has(id))
					.reverse()
					.map((id, order) => [id, order])
			);

			const oldById = new Map(glyphs.map((g) => [g.id, g]));
			const newGlyphs: GlyphState[] = newData.map((gd) => {
				const old = oldById.get(gd.id);
				if (old) {
					old.char = gd.char;
					return old;
				}
				const delay = (enterOrder.get(gd.id) ?? 0) * STAGGER_IN * 1000;
				const g: GlyphState = {
					id: gd.id,
					char: gd.char,
					x: new Spring(0, layoutOpts),
					y: new Spring(RISE, letterOpts),
					opacity: new Tween(0, { duration: 160, easing: easeOut })
				};
				enterTimers.push(
					setTimeout(() => {
						g.y.target = 0;
					}, delay)
				);
				g.opacity.set(1, { duration: 160, delay, easing: easeOut });
				return g;
			});

			const newLeaving: LeavingState[] = prevData
				.filter((gd) => !kept.has(gd.id))
				.map((gd) => {
					const delay = (leaveOrder.get(gd.id) ?? 0) * STAGGER_OUT * 1000;
					const l: LeavingState = {
						id: gd.id,
						char: gd.char,
						left: layout.get(gd.id) ?? 0,
						anchor: leaveAnchor.get(gd.id),
						x: new Spring(0, layoutOpts),
						y: new Spring(0, letterOpts),
						opacity: new Tween(1, { duration: 120, easing: easeOut })
					};
					enterTimers.push(
						setTimeout(() => {
							l.y.target = RISE;
						}, delay)
					);
					l.opacity.set(0, { duration: 120, delay, easing: easeOut });
					return l;
				});

			glyphs = newGlyphs;
			leaving = [...leaving, ...newLeaving];
			prevText = nextText;

			void tick().then(() => {
				if (!innerEl) return;
				const nextLayout = measure();
				const travel = (id: number) => {
					const from = layout.get(id);
					const to = nextLayout.get(id);
					return from === undefined || to === undefined ? 0 : to - from;
				};
				for (const g of glyphs) {
					if (layout.has(g.id)) {
						// Kept: jump back to where it is drawn, then spring to the new place.
						const from = g.x.current - travel(g.id);
						if (Math.abs(from) > 0.5) {
							g.x.set(from, { instant: true });
							g.x.target = 0;
						}
					} else if (enterAnchor.has(g.id)) {
						// New: start where its anchor came from and travel in with it.
						const from = -travel(enterAnchor.get(g.id)!);
						if (Math.abs(from) > 0.5) {
							g.x.set(from, { instant: true });
							g.x.target = 0;
						}
					}
				}
				// Leaving: pinned where they were; ride the anchor out.
				for (const l of newLeaving) {
					if (l.anchor !== undefined) l.x.target = travel(l.anchor);
				}
				layout = nextLayout;
				const w = innerEl.offsetWidth;
				if (!widthReady) {
					widthSpring.set(w, { instant: true });
					widthReady = true;
				} else {
					widthSpring.target = w;
				}
				if (newLeaving.length > 0) {
					const maxDelay = Math.max(
						...newLeaving.map((l) => (leaveOrder.get(l.id) ?? 0) * STAGGER_OUT * 1000)
					);
					const ids = new Set(newLeaving.map((l) => l.id));
					removeTimers.push(
						setTimeout(() => {
							leaving = leaving.filter((l) => !ids.has(l.id));
						}, maxDelay + 650)
					);
				}
			});
		});
	});
</script>

<!--
	Morphs one string into another. Letters the two strings share (paired by
	their longest common subsequence) glide on a spring from where they are
	drawn to their new place. Letters that leave ride along with their nearest
	neighbour that stays while they drop and fade; new letters spring up from
	below; the box springs to the new width.
-->
<span
	class={cn('inline-block whitespace-pre', className)}
	style={widthReady ? `width: ${widthSpring.current}px;` : undefined}
>
	<span class="sr-only">{text ?? ''}</span>
	<span bind:this={innerEl} aria-hidden="true" class="relative inline-flex whitespace-pre">
		{#if text !== undefined}
			{#each leaving as l (l.id)}
				<span
					class="absolute top-0 inline-block will-change-[opacity,transform]"
					style="left: {l.left}px; transform: translate({l.x.current}px, {l.y
						.current}px); opacity: {l.opacity.current};"
				>
					{l.char}
				</span>
			{/each}
			{#each glyphs as g (g.id)}
				<span
					data-glyph-id={g.id}
					class="inline-block will-change-[opacity,transform]"
					style="transform: translate({g.x.current}px, {g.y.current}px); opacity: {g
						.opacity.current};"
				>
					{g.char}
				</span>
			{/each}
		{:else}
			{@render children?.()}
		{/if}
	</span>
</span>
