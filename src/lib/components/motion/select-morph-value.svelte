<script lang="ts" module>
	export interface MorphSelectValueProps {
		/** Text shown in the trigger and panel header before anything is picked. Default: "Select" */
		placeholder?: string;
		/** Classes merged onto the value text. */
		class?: string;
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { MORPH_SELECT_KEY, type MorphSelectContextValue } from './select-morph.svelte';

	let { placeholder, class: className }: MorphSelectValueProps = $props();

	const ctx = getContext<MorphSelectContextValue>(MORPH_SELECT_KEY);
	if (!ctx) throw new Error('MorphSelectValue must be used within <MorphSelect>');

	// Surface the placeholder so the morph header (rendered by content) matches.
	$effect(() => {
		if (placeholder) ctx.setPlaceholder(placeholder);
	});

	const label = $derived(ctx.labelFor(ctx.value));
	const text = $derived(label ?? placeholder ?? 'Select');
</script>

<span class={cn(label ? 'text-foreground' : 'text-muted-foreground', className)}>
	{text}
</span>
