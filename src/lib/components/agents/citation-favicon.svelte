<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface CitationFaviconProps {
		/** Page whose site favicon is shown. A globe icon shows when absent or broken. */
		url?: string;
		/** Drawn instead of the favicon when truthy. */
		icon?: string | Snippet;
		/** Classes merged onto the root element. */
		class?: string;
	}

	/** Resolve a website URL to its conventional root favicon location. */
	function getFaviconUrl(value: string) {
		try {
			return new URL('/favicon.ico', value).toString();
		} catch {
			return null;
		}
	}
</script>

<script lang="ts">
	import { Globe2 } from 'lucide-svelte';
	import { cn } from '../../utils';

	let { url, icon, class: className }: CitationFaviconProps = $props();

	// A site may answer /favicon.ico with a 403 or 404, and onError is not
	// enough: an image the browser starts loading from server-rendered HTML
	// usually fails before a handler attaches. `decode()` settles on the
	// image's final state instead, and a failure drops the glyph to a globe.
	let failedSrc = $state<string | null>(null);
	let imgEl = $state<HTMLImageElement | null>(null);
	const resolved = $derived(url ? getFaviconUrl(url) : null);
	const src = $derived(resolved && resolved !== failedSrc ? resolved : null);
	const hasIcon = $derived(icon !== undefined && icon !== '' && icon !== null);

	$effect(() => {
		const img = imgEl;
		const current = src;
		if (!img || !current || hasIcon) return;
		let released = false;
		img.decode().catch(() => {
			if (!released) failedSrc = current;
		});
		return () => {
			released = true;
		};
	});
</script>

{#snippet nodeOrText(node: string | Snippet | undefined)}
	{#if typeof node === 'string'}{node}
	{:else if typeof node === 'function'}{@render node()}
	{/if}
{/snippet}

<span
	aria-hidden="true"
	class={cn(
		'grid size-5 shrink-0 place-items-center text-muted-foreground [&>svg]:size-3.5',
		className
	)}
>
	{#if hasIcon}
		{@render nodeOrText(icon)}
	{:else if src}
		<img
			bind:this={imgEl}
			{src}
			alt=""
			width={16}
			height={16}
			referrerpolicy="no-referrer"
			class="size-4 rounded-sm object-contain"
		/>
	{:else}
		<Globe2 class="size-3.5" />
	{/if}
</span>
