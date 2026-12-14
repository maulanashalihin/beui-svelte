<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CardContentProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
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

	let { class: className, children, ...rest }: CardContentProps = $props();

	const getSize = getContext<() => string>(CARD_SIZE_KEY);
	const size = $derived(getSize?.() ?? 'default');
</script>

<div
	data-slot="card-content"
	class={cn('text-sm', INSET_CLASS[size], className)}
	{...rest}
>
	{@render children?.()}
</div>
