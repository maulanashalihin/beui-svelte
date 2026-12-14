<script lang="ts" module>
	export interface NumberTickerProps {
		/** Number to show. Digits roll to it when it changes. */
		value: number;
		/** Digits to pad to (left). */
		pad?: number;
		/**
		 * Fraction digits to keep. The value is rounded to this many places
		 * before `format` runs (default 0, whole numbers).
		 */
		decimals?: number;
		/** Per-digit roll duration in seconds. Default: 0.9 */
		duration?: number;
		/** Stagger between digits. Default: 0.04 */
		stagger?: number;
		/** Render only after the element enters the viewport. Default: true */
		startOnView?: boolean;
		/** Static text before the number, such as "$". */
		prefix?: string;
		/** Static text after the number, such as "%". */
		suffix?: string;
		/** Add a small blur during digit rolls. */
		blur?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes merged onto each rolling digit. */
		digitClass?: string;
		/**
		 * Insert locale group separators. `true` uses the `LocaleProvider` locale
		 * (or the runtime default without one); a BCP 47 tag such as `"de-DE"` pins it.
		 */
		locale?: boolean | string;
		/** Custom formatter. Client-only. */
		format?: (value: number) => string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useInView } from '../../hooks/use-in-view.svelte';
	import { useLocale } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import NumberTickerDigit from './number-ticker-digit.svelte';

	let {
		value,
		pad,
		decimals = 0,
		duration = 0.9,
		stagger = 0.04,
		startOnView = true,
		prefix,
		suffix,
		blur = false,
		class: className,
		digitClass,
		locale,
		format
	}: NumberTickerProps = $props();

	let containerEl = $state<HTMLElement | null>(null);
	const inView = useInView(() => containerEl, { once: true, amount: 0.6 });
	const { locale: contextLocale } = useLocale();

	let armed = $state(untrack(() => !startOnView));
	$effect(() => {
		if (startOnView && inView.current) armed = true;
	});

	const text = $derived.by(() => {
		const places = Math.max(0, Math.floor(decimals));
		const factor = 10 ** places;
		const rounded = Math.round(value * factor) / factor;
		const formatted = format
			? format(rounded)
			: locale
				? rounded.toLocaleString(typeof locale === 'string' ? locale : contextLocale, {
						minimumFractionDigits: places,
						maximumFractionDigits: places
					})
				: rounded.toFixed(places);
		return pad ? formatted.padStart(pad, '0') : formatted;
	});

	// Key by place value (position from the right): a changing digit keeps its
	// identity and rolls to the new value instead of remounting. Growing
	// numbers add glyphs on the left without re-keying the rest.
	const glyphs = $derived.by(() => {
		const chars = text.split('');
		return chars.map((char, i) => ({ char, id: `g-${chars.length - 1 - i}` }));
	});
	const readableText = $derived(`${prefix ?? ''}${text}${suffix ?? ''}`);

	// Stagger is an entrance flourish. Once the reveal has played, value
	// changes roll every digit immediately.
	let entered = $state(false);
	$effect(() => {
		if (!armed || entered) return;
		const total = (duration + glyphs.length * stagger) * 1000;
		const t = setTimeout(() => (entered = true), total);
		return () => clearTimeout(t);
	});
</script>

<span bind:this={containerEl} class={cn('inline-flex items-baseline tabular-nums', className)}>
	<span class="sr-only">{readableText}</span>
	<span aria-hidden="true" class="inline-flex items-baseline">
		{#if prefix}<span class="whitespace-pre">{prefix}</span>{/if}
		{#each glyphs as glyph, i (glyph.id)}
			{#if /\d/.test(glyph.char)}
				<NumberTickerDigit
					digit={armed ? Number(glyph.char) : 0}
					delay={entered ? 0 : i * stagger}
					{duration}
					{blur}
					class={digitClass}
				/>
			{:else}
				<span class="inline-block whitespace-pre">{glyph.char}</span>
			{/if}
		{/each}
		{#if suffix}<span class="whitespace-pre">{suffix}</span>{/if}
	</span>
</span>
