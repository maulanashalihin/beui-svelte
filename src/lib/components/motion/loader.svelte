<script lang="ts" module>
	export type LoaderVariant =
		| 'spinner'
		| 'dots'
		| 'bars'
		| 'dot-matrix'
		| 'dither'
		| 'ascii'
		| 'ascii-line'
		| 'ascii-braille'
		| 'ascii-blocks'
		| 'ascii-bounce'
		| 'morph'
		| 'comet'
		| 'scramble'
		| 'metaballs'
		| 'newton'
		| 'helix'
		| 'percent';

	// Terminal-style frame sets — the loaders CLI AI agents cycle through.
	const ASCII_SETS: Record<string, string[]> = {
		ascii: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
		'ascii-line': ['|', '/', '-', '\\'],
		'ascii-braille': ['⣾', '⣽', '⣻', '⢿', '⡿', '⣟', '⣯', '⣷'],
		'ascii-blocks': ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█', '▇', '▆', '▅', '▄', '▃', '▂'],
		'ascii-bounce': ['⠁', '⠂', '⠄', '⡀', '⢀', '⠠', '⠐', '⠈']
	};

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const loaderMessages = {
		label: 'Loading',
		/** The word the `scramble` variant resolves to. */
		scramble: 'LOADING'
	};

	export type LoaderMessages = typeof loaderMessages;

	export interface LoaderProps {
		/** Which animation to render. Default: "spinner" */
		variant?: LoaderVariant;
		/** Base square size in px. Everything scales from this. Default: 32 */
		size?: number;
		/** Seconds per animation cycle. Default: 1 */
		speed?: number;
		/** Accessible label announced to screen readers. */
		label?: string;
		/** Override any built-in string. */
		labels?: Partial<LoaderMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Morph shapes sampled at the same points so radii interpolate point-to-point.
	const MORPH_POINTS = 24;

	function ngonRadius(ang: number, n: number, phase = 0) {
		const seg = (2 * Math.PI) / n;
		const a = ang - phase;
		const local = (((a % seg) + seg) % seg) - seg / 2;
		return Math.cos(Math.PI / n) / Math.cos(local);
	}

	function morphRadii(radiusAt: (ang: number) => number) {
		return Array.from({ length: MORPH_POINTS }, (_, i) => {
			const ang = (i / MORPH_POINTS) * 2 * Math.PI - Math.PI / 2;
			return Math.min(1.05, radiusAt(ang));
		});
	}

	const MORPH_SHAPES = [
		morphRadii(() => 1),
		morphRadii((a) => ngonRadius(a, 4, Math.PI / 4)),
		morphRadii((a) => ngonRadius(a, 3)),
		morphRadii((a) => ngonRadius(a, 6)),
		morphRadii((a) => ngonRadius(a, 4))
	];
	// Each shape appears twice in a row so it fully forms and HOLDS before the
	// next morph; even keyframe spacing alternates hold / morph segments.
	const MORPH_SEQ = [...MORPH_SHAPES.flatMap((s) => [s, s]), MORPH_SHAPES[0]];
	const MORPH_ROT = [0, 0, 72, 72, 144, 144, 216, 216, 288, 288, 360];
	const MORPH_SCALE = [1, 1, 0.88, 0.88, 1, 1, 0.88, 0.88, 1, 1, 1];

	const COMET_TRAIL = [0, 1, 2, 3, 4, 5];
	const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/*#@';
	const NEWTON_BALLS = [0, 1, 2, 3, 4];
	// Ordered Bayer 4x4 matrix — cells light in this order.
	const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

	const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

	function keyframeAt(values: number[], t: number) {
		const clamped = Math.min(0.9999, Math.max(0, t));
		const seg = Math.floor(clamped * (values.length - 1));
		const local = clamped * (values.length - 1) - seg;
		return values[seg] + (values[seg + 1] - values[seg]) * easeInOut(local);
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		variant = 'spinner',
		size = 32,
		speed = 1,
		label: labelProp,
		labels,
		class: className
	}: LoaderProps = $props();

	const t = useMessages('loader', loaderMessages, () => labels);
	const label = $derived(labelProp ?? t('label'));
	const reduceHook = useReducedMotion();
	const reduce = $derived(reduceHook.current);

	// --- JS-driven variants (ascii, scramble, percent, morph, metaballs) ---
	let frame = $state(0);
	$effect(() => {
		const frames = ASCII_SETS[variant];
		if (!frames) return;
		const step = ((reduce ? speed * 2.5 : speed) / frames.length) * 1000;
		const id = setInterval(() => (frame = (frame + 1) % frames.length), step);
		return () => clearInterval(id);
	});

	let scrambleText = $state('');
	$effect(() => {
		const target = t('scramble');
		if (reduce) {
			scrambleText = target;
			return;
		}
		let tick = 0;
		const total = target.length + 4;
		const id = setInterval(
			() => {
				const reveal = tick % total;
				let s = '';
				for (let i = 0; i < target.length; i++) {
					s +=
						i < reveal
							? target[i]
							: SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
				}
				scrambleText = s;
				tick++;
			},
			(speed / target.length) * 1000 * 0.55
		);
		return () => clearInterval(id);
	});

	let percent = $state(0);
	$effect(() => {
		const dur = (reduce ? speed * 2 : speed) * 1000;
		let elapsed = 0;
		const id = setInterval(
			() => {
				elapsed += 40;
				const next = Math.min(100, Math.round((elapsed / dur) * 100));
				percent = next;
				if (next >= 100) elapsed = 0;
			},
			40
		);
		return () => clearInterval(id);
	});

	// Morph + metaballs share one rAF clock (0..1 phase).
	let phase = $state(0);
	$effect(() => {
		if (variant !== 'morph' && variant !== 'metaballs') return;
		if (reduce) return;
		let raf = 0;
		const start = performance.now();
		const period = variant === 'morph' ? speed * 5000 : speed * 1600;
		const loop = (now: number) => {
			// rAF timestamps can precede `start` by a frame; keep phase in [0, 1).
			phase = (((now - start) / period) % 1 + 1) % 1;
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});

	const morphD = $derived.by(() => {
		const radii = MORPH_SEQ.map((_, i) => i).map((i) => keyframeAt(MORPH_SEQ.map((s) => s[0] ?? 1), phase));
		// Interpolate full radii arrays segment-wise.
		const segFloat = Math.min(0.9999, Math.max(0, phase)) * (MORPH_SEQ.length - 1);
		const seg = Math.min(MORPH_SEQ.length - 2, Math.max(0, Math.floor(segFloat)));
		const local = easeInOut(segFloat - seg);
		const a = MORPH_SEQ[seg] ?? MORPH_SEQ[0];
		const b = MORPH_SEQ[seg + 1] ?? a;
		const parts: string[] = [];
		for (let i = 0; i < MORPH_POINTS; i++) {
			const r = a[i] + (b[i] - a[i]) * local;
			const ang = (i / MORPH_POINTS) * 2 * Math.PI - Math.PI / 2;
			parts.push(
				`${i === 0 ? 'M' : 'L'}${(50 + Math.cos(ang) * 46 * r).toFixed(2)} ${(50 + Math.sin(ang) * 46 * r).toFixed(2)}`
			);
		}
		void radii;
		return `${parts.join(' ')} Z`;
	});
	const morphRot = $derived(keyframeAt(MORPH_ROT, phase));
	const morphScale = $derived(keyframeAt(MORPH_SCALE, phase));
	const metaCx1 = $derived(50 - Math.cos(phase * Math.PI * 2) * 20);
	const metaCx2 = $derived(50 + Math.cos(phase * Math.PI * 2) * 20);

	const uid = untrack(() => Math.random().toString(36).slice(2, 10));
	const anim = (name: string, dur: number, delay = 0) =>
		`animation: ${name} ${dur}s cubic-bezier(0.42, 0, 0.58, 1) ${delay}s infinite;`;
</script>

<span
	role="status"
	aria-label={label}
	class={cn('inline-flex items-center justify-center text-foreground', className)}
>
	{#if variant === 'spinner'}
		{@const stroke = Math.max(2, size * 0.09)}
		{@const r = (size - stroke) / 2}
		<svg
			width={size}
			height={size}
			viewBox="0 0 {size} {size}"
			class="loader-spin"
			style={reduce ? '' : `animation-duration: ${speed}s;`}
			class:loader-reduced={reduce}
		>
			<circle cx={size / 2} cy={size / 2} {r} fill="none" stroke="currentColor" stroke-opacity="0.2" stroke-width={stroke} />
			<path
				d="M {size / 2} {size / 2 - r} A {r} {r} 0 0 1 {size / 2 + r} {size / 2}"
				fill="none"
				stroke="currentColor"
				stroke-width={stroke}
				stroke-linecap="round"
			/>
		</svg>
	{:else if variant === 'dots'}
		<span class="flex items-center" style="gap: {size * 0.14}px;">
			{#each [0, 1, 2] as i (i)}
				<span
					class="loader-dot rounded-full bg-current"
					style="width: {size * 0.24}px; height: {size * 0.24}px; --amp: {-size * 0.3}px; {anim(
						reduce ? 'beui-loader-pulse' : 'beui-loader-dots',
						speed,
						i * speed * 0.16
					)}"
				></span>
			{/each}
		</span>
	{:else if ASCII_SETS[variant]}
		<span class="font-mono leading-none tabular-nums" style="font-size: {size}px; line-height: 1;">
			{ASCII_SETS[variant][frame % ASCII_SETS[variant].length]}
		</span>
	{:else if variant === 'morph'}
		<svg
			width={size}
			height={size}
			viewBox="0 0 100 100"
			role="img"
			class="loader-pulse-svg"
			class:loader-reduced={reduce}
			style="transform: rotate({reduce ? 0 : morphRot}deg) scale({reduce ? 1 : morphScale});"
		>
			<title>{label}</title>
			<path fill="currentColor" d={morphD} />
		</svg>
	{:else if variant === 'comet'}
		{@const head = size * 0.2}
		{@const r = size / 2 - head / 2}
		<span class="relative" style="width: {size}px; height: {size}px;">
			<span
				class="loader-spin absolute inset-0"
				class:loader-reduced={reduce}
				style={reduce ? '' : `animation-duration: ${speed}s;`}
			>
				{#each COMET_TRAIL as i (i)}
					{@const scale = 1 - i * 0.13}
					{@const sz = head * scale}
					<span
						class="absolute top-1/2 left-1/2 rounded-full bg-current"
						style="width: {sz}px; height: {sz}px; margin-left: {-sz / 2}px; margin-top: {-sz / 2}px; opacity: {1 - i * 0.16}; transform: rotate({-i * 15}deg) translateY({-r}px);"
					></span>
				{/each}
			</span>
		</span>
	{:else if variant === 'scramble'}
		<span class="font-mono font-medium tracking-[0.2em] tabular-nums" style="font-size: {size * 0.42}px;">
			{reduce ? t('scramble') : scrambleText}
		</span>
	{:else if variant === 'metaballs'}
		<svg width={size} height={size} viewBox="0 0 100 100" role="img">
			<title>{label}</title>
			<defs>
				<filter id={uid}>
					<feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
					<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
				</filter>
			</defs>
			<g filter="url(#{uid})" fill="currentColor" class="loader-pulse-svg" class:loader-reduced={reduce}>
				<circle cy="50" r="15" cx={reduce ? 40 : metaCx1} />
				<circle cy="50" r="15" cx={reduce ? 60 : metaCx2} />
			</g>
		</svg>
	{:else if variant === 'newton'}
		{@const d = size * 0.2}
		{@const out = d * 1.1}
		<span class="flex items-center justify-center" style="height: {d}px;">
			{#each NEWTON_BALLS as i (i)}
				<span
					class="loader-newton rounded-full bg-current"
					style="width: {d}px; height: {d}px; --out: {out}px; {i === 0
						? anim('beui-loader-newton-left', speed * 1.5)
						: i === 4
							? anim('beui-loader-newton-right', speed * 1.5)
							: ''} {reduce ? 'animation: none;' : ''}"
				></span>
			{/each}
		</span>
	{:else if variant === 'helix'}
		{@const rows = 7}
		{@const dot = size * 0.14}
		{@const amp = size * 0.32}
		<span class="relative" style="width: {size}px; height: {size}px;">
			{#each Array.from({ length: rows }, (_, r) => r) as r (r)}
				{@const top = (r / (rows - 1)) * (size - dot)}
				{@const delay = (r / rows) * speed}
				<span
					class="loader-helix-a absolute rounded-full bg-current"
					style="width: {dot}px; height: {dot}px; left: {size / 2 - dot / 2}px; top: {top}px; --amp: {amp}px; {anim(reduce ? 'beui-loader-pulse' : 'beui-loader-helix-a', speed, delay)}"
				></span>
				<span
					class="loader-helix-b absolute rounded-full bg-current"
					style="width: {dot}px; height: {dot}px; left: {size / 2 - dot / 2}px; top: {top}px; --amp: {amp}px; {anim(reduce ? 'beui-loader-pulse' : 'beui-loader-helix-b', speed, delay)}"
				></span>
			{/each}
		</span>
	{:else if variant === 'percent'}
		<span class="flex flex-col items-center" style="gap: {size * 0.14}px; width: {size * 1.4}px;">
			<span class="font-mono font-medium tabular-nums" style="font-size: {size * 0.42}px; line-height: 1;">
				{percent}%
			</span>
			<span class="h-full w-full overflow-hidden rounded-full bg-current/15" style="height: {Math.max(3, size * 0.1)}px;">
				<span class="block h-full rounded-full bg-current" style="width: {percent}%;"></span>
			</span>
		</span>
	{:else if variant === 'bars'}
		<span class="flex items-center" style="gap: {size * 0.1}px; height: {size}px;">
			{#each [0, 1, 2, 3] as i (i)}
				<span
					class="loader-bar rounded-full bg-current"
					style="width: {size * 0.16}px; height: {size}px; transform-origin: 50% 100%; {anim(reduce ? 'beui-loader-pulse' : 'beui-loader-bars', speed, i * speed * 0.12)}"
				></span>
			{/each}
		</span>
	{:else if variant === 'dot-matrix'}
		{@const n = 3}
		{@const gap = size * 0.14}
		{@const dot = (size - gap * (n - 1)) / n}
		<span class="grid" style="gap: {gap}px; grid-template-columns: repeat({n}, {dot}px);">
			{#each Array.from({ length: n * n }, (_, idx) => idx) as idx (idx)}
				{@const x = idx % n}
				{@const y = Math.floor(idx / n)}
				{@const delay = ((x + y) / (2 * (n - 1))) * speed}
				<span
					class="loader-dotmatrix rounded-full bg-current"
					style="width: {dot}px; height: {dot}px; {anim(reduce ? 'beui-loader-pulse' : 'beui-loader-dotmatrix', speed, delay)}"
				></span>
			{/each}
		</span>
	{:else if variant === 'dither'}
		{@const n = 4}
		{@const gap = Math.max(1, size * 0.05)}
		{@const cell = (size - gap * (n - 1)) / n}
		<span class="grid" style="gap: {gap}px; grid-template-columns: repeat({n}, {cell}px);">
			{#each BAYER_4 as order, idx (idx)}
				<span
					class="loader-dither bg-current"
					style="width: {cell}px; height: {cell}px; {anim(reduce ? 'beui-loader-pulse' : 'beui-loader-dither', speed, (order / BAYER_4.length) * speed)}"
				></span>
			{/each}
		</span>
	{/if}
	<span class="sr-only">{label}</span>
</span>

<style>
	.loader-spin {
		animation: beui-loader-rotate 1s linear infinite;
	}
	.loader-reduced {
		animation: beui-loader-pulse 1.4s cubic-bezier(0.42, 0, 0.58, 1) infinite;
	}
	.loader-pulse-svg {
		animation: beui-loader-pulse 1.4s cubic-bezier(0.42, 0, 0.58, 1) infinite paused;
	}
	.loader-pulse-svg.loader-reduced {
		animation-play-state: running;
	}
	@keyframes beui-loader-rotate {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes beui-loader-pulse {
		0%,
		100% {
			opacity: 0.4;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes beui-loader-dots {
		0%,
		100% {
			transform: translateY(0);
			opacity: 0.5;
		}
		50% {
			transform: translateY(var(--amp, -9px));
			opacity: 1;
		}
	}
	@keyframes beui-loader-bars {
		0%,
		100% {
			transform: scaleY(0.3);
		}
		50% {
			transform: scaleY(1);
		}
	}
	@keyframes beui-loader-dotmatrix {
		0%,
		100% {
			opacity: 0.2;
			transform: scale(0.7);
		}
		50% {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes beui-loader-dither {
		0%,
		100% {
			opacity: 0.1;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes beui-loader-helix-a {
		0%,
		100% {
			transform: translateX(var(--amp, 10px)) scale(1);
			opacity: 1;
		}
		50% {
			transform: translateX(calc(var(--amp, 10px) * -1)) scale(0.5);
			opacity: 0.45;
		}
	}
	@keyframes beui-loader-helix-b {
		0%,
		100% {
			transform: translateX(calc(var(--amp, 10px) * -1)) scale(0.5);
			opacity: 0.45;
		}
		50% {
			transform: translateX(var(--amp, 10px)) scale(1);
			opacity: 1;
		}
	}
	@keyframes beui-loader-newton-left {
		0% {
			transform: translateX(0);
		}
		28% {
			transform: translateX(calc(var(--out, 7px) * -1));
		}
		50%,
		100% {
			transform: translateX(0);
		}
	}
	@keyframes beui-loader-newton-right {
		0%,
		50% {
			transform: translateX(0);
		}
		78% {
			transform: translateX(var(--out, 7px));
		}
		100% {
			transform: translateX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.loader-spin,
		.loader-dot,
		.loader-bar,
		.loader-dotmatrix,
		.loader-dither,
		.loader-helix-a,
		.loader-helix-b,
		.loader-newton {
			animation: beui-loader-pulse 1.4s cubic-bezier(0.42, 0, 0.58, 1) infinite;
		}
	}
</style>
