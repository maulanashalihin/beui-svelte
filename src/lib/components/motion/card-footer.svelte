<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface CardFooterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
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

	let { class: className, children, ...rest }: CardFooterProps = $props();

	const getSize = getContext<() => string>(CARD_SIZE_KEY);
	const size = $derived(getSize?.() ?? 'default');
</script>

<div
	data-slot="card-footer"
	class={cn('flex items-center gap-2', INSET_CLASS[size], className)}
	{...rest}
>
	{@render children?.()}
</div>
