<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';

	export type AvatarSize = 'sm' | 'md' | 'lg';

	export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'title'> {
		/** Person's name, used for alt text and the initials fallback. */
		name: string;
		/** Image URL. Initials show when missing or when it fails to load. */
		src?: string;
		/** Avatar size: 28, 36 or 44 px. Default: "md" */
		size?: AvatarSize;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const SIZES: Record<AvatarSize, { box: string; px: number }> = {
		sm: { box: 'size-7 text-[11px]', px: 28 },
		md: { box: 'size-9 text-xs', px: 36 },
		lg: { box: 'size-11 text-sm', px: 44 }
	};

	function initials(name: string) {
		const parts = name.trim().split(/\s+/).filter(Boolean);
		const letters =
			parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2);
		return letters.toUpperCase();
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';

	let { name, src, size = 'md', class: className, ...rest }: AvatarProps = $props();

	let failedSrc = $state<string | undefined>(undefined);
	const showImage = $derived(src && failedSrc !== src);
</script>

<!-- One avatar: the image, or initials when there is no image or it fails. -->
<span
	class={cn(
		'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-card font-medium text-muted-foreground ring-2 ring-background select-none',
		SIZES[size].box,
		className
	)}
	{...rest}
>
	{#if showImage}
		<img
			{src}
			alt={name}
			draggable={false}
			onerror={() => (failedSrc = src)}
			class="size-full object-cover"
		/>
	{:else}
		<span aria-hidden="true">{initials(name)}</span>
		<span class="sr-only">{name}</span>
	{/if}
</span>
