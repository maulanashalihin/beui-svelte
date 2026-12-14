<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export interface AgentDisclosureProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Whether the content is shown. */
		open: boolean;
		/** Height taken while open. Default: "auto" */
		openHeight?: string | number;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		open,
		openHeight = 'auto',
		class: className,
		style,
		children,
		...rest
	}: AgentDisclosureProps = $props();

	const reduce = useReducedMotion();

	// Kept mounted through the closing reveal, then collapsed to height 0 so
	// the exit is seen and mirrors the entrance (React's `collapsed` state).
	let collapsed = $state(untrack(() => !open));

	const progress = new Tween(untrack(() => (open ? 1 : 0)), {
		duration: 220,
		easing: easeOut
	});

	$effect(() => {
		const isOpen = open;
		if (isOpen) collapsed = false;
		const duration = reduce.current ? 0 : isOpen ? 220 : 140;
		void progress
			.set(isOpen ? 1 : 0, { duration, easing: easeOut })
			.then(() => {
				if (!isOpen) collapsed = true;
			});
	});

	const heightStyle = $derived(
		collapsed ? '0' : typeof openHeight === 'number' ? `${openHeight}px` : openHeight
	);
	const clip = $derived(
		reduce.current ? undefined : `inset(0 0 ${(1 - progress.current) * 100}% 0)`
	);
	const shiftY = $derived(reduce.current ? 0 : -4 * (1 - progress.current));
</script>

<div
	{...rest}
	aria-hidden={!open || undefined}
	inert={!open}
	data-state={open ? 'open' : 'closed'}
	class={cn('overflow-hidden', className)}
	style={`opacity: ${progress.current}; height: ${heightStyle}; pointer-events: ${open ? 'auto' : 'none'}; transform-origin: top; transform: translateY(${shiftY}px); ${clip ? `clip-path: ${clip};` : ''} ${style ?? ''}`}
>
	{@render children?.()}
</div>
