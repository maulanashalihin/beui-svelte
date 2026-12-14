<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export interface ColorPickerHexInputProps extends Omit<HTMLAttributes<HTMLInputElement>, 'class' | 'value' | 'type'> {
		/** Classes merged onto the wrapper element. */
		class?: string;
	}

	const FIELD_CLASS =
		'h-9 w-full min-w-0 rounded-full border border-border bg-background text-sm text-foreground tabular-nums outline-none transition-colors focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed';
</script>

<script lang="ts">
	import { parseHex, rgbaToHsva } from '../../../color';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';

	let {
		class: className,
		oninput,
		onblur,
		onkeydown,
		'aria-label': ariaLabel,
		...rest
	}: ColorPickerHexInputProps = $props();

	const ctx = useColorPickerContext('ColorPickerHexInput');
	const reduceHook = useReducedMotion();

	let draft = $state<string | null>(null);
	let scopeEl = $state<HTMLDivElement | null>(null);
	let shakeRaf = 0;

	/** A horizontal shake for rejected input; dropped under reduced motion. */
	function shake() {
		if (reduceHook.current || !scopeEl) return;
		cancelAnimationFrame(shakeRaf);
		const el = scopeEl;
		const keys = [0, -5, 5, -3, 3, 0];
		const start = performance.now();
		const step = (now: number) => {
			const p = Math.min(1, (now - start) / 300);
			const seg = p * (keys.length - 1);
			const i = Math.floor(seg);
			const frac = seg - i;
			const x = keys[i] + (keys[Math.min(i + 1, keys.length - 1)] - keys[i]) * frac;
			el.style.transform = `translateX(${x}px)`;
			if (p < 1) shakeRaf = requestAnimationFrame(step);
			else el.style.transform = '';
		};
		shakeRaf = requestAnimationFrame(step);
	}

	function settle() {
		if (draft === null) return;
		const parsed = parseHex(draft);
		if (parsed) {
			ctx.update(rgbaToHsva(parsed, ctx.hsva));
			ctx.commit();
		} else shake();
		draft = null;
	}

	$effect(() => {
		return () => cancelAnimationFrame(shakeRaf);
	});
</script>

<div bind:this={scopeEl} class={cn('relative min-w-0 flex-1', className)}>
	<span
		aria-hidden="true"
		class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
	>
		#
	</span>
	<input
		{...rest}
		type="text"
		inputmode="text"
		autocomplete="off"
		spellcheck={false}
		maxlength={9}
		disabled={ctx.disabled}
		aria-label={ariaLabel ?? ctx.t('hex')}
		value={draft ?? ctx.hex.slice(1).toUpperCase()}
		oninput={(event) => {
			oninput?.(event);
			const next = event.currentTarget.value.replace(/^#/, '');
			draft = next;
			// Live preview only for full-length entries, so "abc" mid-way to
			// "abcdef" does not flash a short-form color.
			if (next.length === 6 || next.length === 8) {
				const parsed = parseHex(next);
				if (parsed) ctx.update(rgbaToHsva(parsed, ctx.hsva));
			}
		}}
		onblur={(event) => {
			onblur?.(event);
			settle();
		}}
		onkeydown={(event) => {
			onkeydown?.(event);
			if (event.key === 'Enter') settle();
			if (event.key === 'Escape' && draft !== null) {
				event.preventDefault();
				draft = null;
			}
		}}
		class={cn(FIELD_CLASS, 'pr-3 pl-6 font-mono uppercase')}
	/>
</div>
