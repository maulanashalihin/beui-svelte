<script lang="ts" module>
	export interface ColorPickerAlphaProps {
		/** Accessible name for the opacity slider. Default: "Opacity" */
		label?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const CHECKERBOARD =
		'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%) 0 0 / 8px 8px';
</script>

<script lang="ts">
	import { useColorPickerContext } from './root.svelte';
	import ChannelSlider from './channel-slider.svelte';

	let { label, class: className }: ColorPickerAlphaProps = $props();

	const ctx = useColorPickerContext('ColorPickerAlpha');
</script>

{#if ctx.alpha}
	{@const rgb = `${ctx.rgba.r} ${ctx.rgba.g} ${ctx.rgba.b}`}
	<ChannelSlider
		value={ctx.hsva.a * 100}
		max={100}
		onValue={(next) => ctx.update({ ...ctx.hsva, a: Math.round(next) / 100 })}
		label={label ?? ctx.t('opacity')}
		valueText={ctx.t('opacityValue', { value: Math.round(ctx.hsva.a * 100) })}
		background={`linear-gradient(to right, rgb(${rgb} / 0), rgb(${rgb})), ${CHECKERBOARD}`}
		thumbColor={`rgb(${rgb} / ${ctx.hsva.a})`}
		class={className}
	/>
{/if}
