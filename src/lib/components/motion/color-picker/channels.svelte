<script lang="ts" module>
	export interface ColorPickerChannelsProps {
		/** Which channels to edit. Default "rgb". */
		format?: 'rgb' | 'hsl';
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { hsvToHsl, hslToHsv, rgbaToHsva, type Rgba } from '../../../color';
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';
	import ChannelField, { type ColorPickerChannelSpec } from './channel-field.svelte';

	let { format = 'rgb', class: className }: ColorPickerChannelsProps = $props();

	const ctx = useColorPickerContext('ColorPickerChannels');

	const specs = $derived.by(() => {
		const fromRgb = (patch: Partial<Rgba>) => rgbaToHsva({ ...ctx.rgba, ...patch }, ctx.hsva);
		let list: ColorPickerChannelSpec[];
		if (format === 'hsl') {
			const hsl = hsvToHsl(ctx.hsva);
			list = [
				{ key: 'h', short: 'H', name: ctx.t('hue'), max: 360, value: hsl.h, set: (n) => hslToHsv(n, hsl.s, hsl.l, ctx.hsva, ctx.hsva.a) },
				{ key: 's', short: 'S', name: ctx.t('saturation'), max: 100, value: hsl.s, set: (n) => hslToHsv(hsl.h, n, hsl.l, ctx.hsva, ctx.hsva.a) },
				{ key: 'l', short: 'L', name: ctx.t('lightness'), max: 100, value: hsl.l, set: (n) => hslToHsv(hsl.h, hsl.s, n, ctx.hsva, ctx.hsva.a) }
			];
		} else {
			list = [
				{ key: 'r', short: 'R', name: ctx.t('red'), max: 255, value: ctx.rgba.r, set: (n) => fromRgb({ r: n }) },
				{ key: 'g', short: 'G', name: ctx.t('green'), max: 255, value: ctx.rgba.g, set: (n) => fromRgb({ g: n }) },
				{ key: 'b', short: 'B', name: ctx.t('blue'), max: 255, value: ctx.rgba.b, set: (n) => fromRgb({ b: n }) }
			];
		}
		if (ctx.alpha) {
			list.push({ key: 'a', short: 'A', name: ctx.t('opacityPercent'), max: 100, value: ctx.hsva.a * 100, set: (n) => ({ ...ctx.hsva, a: n / 100 }) });
		}
		return list;
	});
</script>

<div class={cn('flex min-w-0 flex-1 gap-1.5', className)}>
	{#each specs as spec (`${format}-${spec.key}`)}
		<ChannelField {spec} />
	{/each}
</div>
