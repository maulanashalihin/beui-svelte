<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with a locale provider. */
	export const centerMorphModalMessages = {
		close: 'Close modal',
		dismiss: 'Dismiss modal'
	};

	export type CenterMorphModalMessages = typeof centerMorphModalMessages;

	export interface CenterMorphModalContextValue {
		open: boolean;
		setOpen: (open: boolean) => void;
		triggerId: string;
		contentId: string;
		/** Resolved strings, kept in the context so inline `labels` never re-run focus handling in the content. */
		t: (key: keyof CenterMorphModalMessages) => string;
	}

	export const CENTER_MORPH_MODAL_KEY = 'beui-center-morph-modal';

	export interface CenterMorphModalProps {
		children?: Snippet;
		/** Controlled open state (`bind:open`). */
		open?: boolean;
		/** Initial state when used uncontrolled. Default: false */
		defaultOpen?: boolean;
		/** Called with the new open state when the modal opens or closes. */
		onOpenChange?: (open: boolean) => void;
		/** Override any built-in string. */
		labels?: Partial<CenterMorphModalMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';

	let {
		children,
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		labels,
		class: className
	}: CenterMorphModalProps = $props();

	// Kept apart from the open state, whose identity drives the focus effect,
	// so inline `labels` never re-run focus handling (React does the same split).
	const t = useMessages('centerMorphModal', centerMorphModalMessages, () => labels);

	const uid = untrack(() => `beui-center-morph-${Math.random().toString(36).slice(2, 10)}`);
	let internalOpen = $state(untrack(() => defaultOpen));
	const open = $derived(openProp === undefined ? internalOpen : openProp);

	function setOpen(next: boolean) {
		if (openProp === undefined) internalOpen = next;
		else openProp = next;
		onOpenChange?.(next);
	}

	const ctx = $state<CenterMorphModalContextValue>(
		untrack(() => ({
			open: false,
			setOpen,
			triggerId: `${uid}-trigger`,
			contentId: `${uid}-content`,
			t
		}))
	);

	$effect(() => {
		ctx.open = open;
	});

	setContext(CENTER_MORPH_MODAL_KEY, ctx);
</script>

<!--
	The root may carry classes for layout around its trigger; the panel and
	backdrop carry their own `class` props on the content part.
-->
<div class={cn('contents', className)}>
	{@render children?.()}
</div>
