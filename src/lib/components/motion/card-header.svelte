<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CardHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const INSET_CLASS: Record<string, string> = {
		default: 'px-6',
		compact: 'px-4'
	};
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { CARD_SIZE_KEY } from './card.svelte';

	let { class: className, children, ...rest }: CardHeaderProps = $props();

	const getSize = getContext<() => string>(CARD_SIZE_KEY);
	const size = $derived(getSize?.() ?? 'default');
</script>

<!-- Title and description, with an optional CardAction pinned to the top right. -->
<div
	data-slot="card-header"
	class={cn(
		'grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5',
		'has-data-[slot=card-action]:grid-cols-[1fr_auto]',
		INSET_CLASS[size],
		className
	)}
	{...rest}
>
	{@render children?.()}
</div>
