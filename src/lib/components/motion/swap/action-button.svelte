<script lang="ts" module>
	import { easeOut } from '../../../easing';
	import { swapMessages, type SwapMessages } from './messages';
	import type { Token } from './types';

	export interface ActionButtonProps {
		/** Token being sold; its balance and symbol drive the disabled and label states. */
		from: Token;
		/** Token being bought; its symbol names the swap label. */
		to: Token;
		/** Amount being sold, as a number. Zero and over-balance amounts disable the button. */
		amount: number;
		/** Optional destination address; a valid one turns the label into Swap + Send. */
		destAddress: string;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function labelTransition(_node: HTMLElement) {
		return {
			duration: 140,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}`
		};
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { isValidAddress, truncateAddress } from './utils';

	let {
		from,
		to,
		amount,
		destAddress,
		labels,
		class: className
	}: ActionButtonProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);
	const reduce = useReducedMotion();

	const noAmount = $derived(amount <= 0);
	const overBalance = $derived(from.balance !== undefined && amount > from.balance);
	const validDest = $derived(Boolean(destAddress) && isValidAddress(destAddress));
	const label = $derived(
		noAmount
			? t('enterAmount')
			: overBalance
				? t('insufficient', { symbol: from.symbol })
				: validDest
					? t('swapAndSend', { address: truncateAddress(destAddress) })
					: t('swapTokens', { from: from.symbol, to: to.symbol })
	);
	const disabled = $derived(noAmount || overBalance);

	const pressSpring = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressSpring.target = pressed && !disabled && !reduce.current ? 0.97 : 1;
	});
</script>

<button
	type="button"
	{disabled}
	onpointerdown={() => (pressed = true)}
	onpointerup={() => (pressed = false)}
	onpointerleave={() => (pressed = false)}
	onpointercancel={() => (pressed = false)}
	style="transform: scale({pressSpring.current});"
	class={cn(
		'relative mt-3 inline-flex h-12 w-full items-center justify-center rounded-full text-sm font-medium transition-colors',
		disabled
			? 'cursor-not-allowed bg-muted text-muted-foreground'
			: 'bg-primary text-primary-foreground hover:bg-primary/90',
		className
	)}
>
	{#key label}
		<span
			transition:labelTransition
			class="absolute inset-0 flex items-center justify-center"
		>
			{label}
		</span>
	{/key}
</button>
