<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AlertCloseProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { X } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { getContext } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { cn } from '../../utils';
	import { ALERT_KEY, type AlertContextValue } from './alert.svelte';

	let {
		class: className,
		children,
		onclick,
		tabindex,
		...rest
	}: AlertCloseProps = $props();

	const ctx = getContext<AlertContextValue>(ALERT_KEY);
	if (!ctx) throw new Error('AlertClose must be used within <Alert>');

	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !ctx.reduce ? 0.94 : 1;
	});
</script>

<button
	type="button"
	aria-label={ctx.t('dismiss')}
	tabindex={tabindex ?? 0}
	data-slot="alert-close"
	onclick={(event) => {
		onclick?.(event);
		if (!event.defaultPrevented) ctx.dismiss();
	}}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	class={cn(
		'-m-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
		className
	)}
	style="transform: scale({scale.current});"
	{...rest}
>
	{#if children}{@render children()}{:else}<X aria-hidden="true" class="size-4" />{/if}
</button>
