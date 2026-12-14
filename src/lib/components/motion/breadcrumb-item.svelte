<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import type { TransitionConfig } from 'svelte/transition';
	import { easeOut } from '../../easing';

	export interface BreadcrumbItemProps extends Omit<HTMLAttributes<HTMLLIElement>, 'class'> {
		/** Classes merged onto the item element. */
		class?: string;
		/** The li element itself, for `bind:element` consumers. */
		element?: HTMLLIElement;
		children?: Snippet;
	}

	type ItemTransitionParams = { reduce: boolean; animateIn: boolean };

	function itemIn(_node: Element, params: ItemTransitionParams): TransitionConfig {
		return {
			duration: params.animateIn ? 200 : 0,
			easing: easeOut,
			css: (t) =>
				`opacity: ${t}; transform: translateY(${(1 - t) * (params.reduce ? 0 : 6)}px);`
		};
	}

	function itemOut(node: Element, params: ItemTransitionParams): TransitionConfig {
		// Retain the exact width so a fractional-pixel loss cannot wrap the
		// final character while the item leaves (React snapshots offsetWidth).
		const width = node.getBoundingClientRect().width;
		(node as HTMLElement).style.minWidth = `${width}px`;
		(node as HTMLElement).style.pointerEvents = 'none';
		return {
			duration: params.animateIn ? 200 : 0,
			easing: easeOut,
			css: (t) =>
				`opacity: ${t}; transform: translateY(${(1 - t) * (params.reduce ? 0 : 6)}px);`
		};
	}
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import {
		BREADCRUMB_LIST_PRESENCE_KEY,
		type BreadcrumbListPresence
	} from './breadcrumb.svelte';

	let {
		class: className,
		element = $bindable(),
		children,
		style,
		...rest
	}: BreadcrumbItemProps = $props();

	const presence = getContext<BreadcrumbListPresence>(BREADCRUMB_LIST_PRESENCE_KEY);
	const reduceHook = useReducedMotion();

	let exitWidth = $state(0);
	$effect(() => {
		const node = element;
		if (!node) return;
		const measure = () => {
			exitWidth = node.getBoundingClientRect().width;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});

	const transitionParams = $derived({
		reduce: reduceHook.current,
		animateIn: presence?.entered ?? true
	});
</script>

<li
	bind:this={element}
	in:itemIn={transitionParams}
	out:itemOut={transitionParams}
	{...rest}
	style="{style ? `${style};` : ''} --breadcrumb-exit-width: {exitWidth}px;"
	class={cn('relative inline-flex min-w-0 max-w-full items-center gap-1', className)}
>
	{@render children?.()}
</li>
