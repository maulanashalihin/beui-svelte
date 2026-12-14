<script lang="ts" module>
	import type { Hsva } from '../../../color';

	export interface ColorPickerChannelSpec {
		/** Stable field key within the format. */
		key: string;
		/** Short label under the field ("R", "G", ...). */
		short: string;
		/** Accessible name for the field. */
		name: string;
		/** Channel maximum. */
		max: number;
		/** Current channel value. */
		value: number;
		/** Maps a typed value to the next picker color. */
		set: (n: number) => Hsva;
	}

	export interface ColorPickerChannelFieldProps {
		/** The channel this field edits. */
		spec: ColorPickerChannelSpec;
	}

	const FIELD_CLASS =
		'h-9 w-full min-w-0 rounded-full border border-border bg-background text-sm text-foreground tabular-nums outline-none transition-colors focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed';
</script>

<script lang="ts">
	import { clamp } from '../../../color';
	import { cn } from '../../../utils';
	import { useColorPickerContext } from './root.svelte';

	let { spec }: ColorPickerChannelFieldProps = $props();

	const ctx = useColorPickerContext('ColorPickerChannels');
	let draft = $state<string | null>(null);
	const shown = $derived(Math.round(spec.value));
</script>

<label class="flex min-w-0 flex-1 flex-col items-center gap-1">
	<input
		type="text"
		inputmode="numeric"
		autocomplete="off"
		disabled={ctx.disabled}
		aria-label={spec.name}
		value={draft ?? String(shown)}
		oninput={(event) => {
			const next = event.currentTarget.value.replace(/[^\d]/g, '').slice(0, 3);
			draft = next;
			if (next !== '') ctx.update(spec.set(clamp(Number(next), 0, spec.max)));
		}}
		onblur={() => {
			if (draft !== null) ctx.commit();
			draft = null;
		}}
		onkeydown={(event) => {
			const delta = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
			if (delta) {
				event.preventDefault();
				draft = null;
				ctx.update(spec.set(clamp(shown + delta * (event.shiftKey ? 10 : 1), 0, spec.max)));
				ctx.commit();
			} else if (event.key === 'Enter') {
				draft = null;
				ctx.commit();
			}
		}}
		class={cn(FIELD_CLASS, 'px-1 text-center')}
	/>
	<span aria-hidden="true" class="text-[11px] font-medium text-muted-foreground">
		{spec.short}
	</span>
</label>
