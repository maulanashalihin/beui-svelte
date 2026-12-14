<script lang="ts" module>
	export interface ColorPickerHueProps {
		/** Accessible name for the hue slider. Default: "Hue" */
		label?: string;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { useColorPickerContext } from './root.svelte';
	import ChannelSlider from './channel-slider.svelte';

	let { label, class: className }: ColorPickerHueProps = $props();

	const ctx = useColorPickerContext('ColorPickerHue');
</script>

<ChannelSlider
	value={ctx.hsva.h}
	max={360}
	onValue={(next) => ctx.update({ ...ctx.hsva, h: next })}
	label={label ?? ctx.t('hue')}
	valueText={ctx.t('hueValue', { value: Math.round(ctx.hsva.h) })}
	background="linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)"
	thumbColor={`hsl(${ctx.hsva.h} 100% 50%)`}
	class={className}
/>
