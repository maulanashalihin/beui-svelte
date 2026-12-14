<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-svelte';

	export interface AlertIconProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const VARIANT_ICON = {
		default: Info,
		info: Info,
		success: CheckCircle2,
		warning: TriangleAlert,
		destructive: AlertCircle
	} as const;

	function iconTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 180 : 180,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * 4}px) scale(${0.9 + 0.1 * t});`
		};
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { cn } from '../../utils';
	import { ALERT_KEY, useAlert, type AlertContextValue } from './alert.svelte';

	let { class: className, children, ...rest }: AlertIconProps = $props();

	const ctx = getContext<AlertContextValue>(ALERT_KEY);
	if (!ctx) throw new Error('AlertIcon must be used within <Alert>');
	const Icon = $derived(VARIANT_ICON[ctx.variant]);
</script>

<span
	aria-hidden="true"
	data-slot="alert-icon"
	class={cn(
		'mt-0.5 inline-flex size-4 shrink-0 items-center justify-center',
		className
	)}
	{...rest}
>
	{#key ctx.variant}
		<span
			class="inline-flex [&>svg]:size-4"
			in:iconTransition={{ reduce: ctx.reduce }}
			out:iconTransition={{ reduce: ctx.reduce }}
		>
			{#if children}{@render children()}{:else}<Icon />{/if}
		</span>
	{/key}
</span>
