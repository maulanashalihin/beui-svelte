<script lang="ts" module>
	import { walletCardMessages, type WalletCardMessages } from './messages';

	export interface WalletActionsProps {
		/** Called when the Send action is pressed. */
		onSend?: () => void;
		/** Called when the Deposit action is pressed. */
		onDeposit?: () => void;
		/** Called when the Swap action is pressed. */
		onSwap?: () => void;
		/** Called when the Buy action is pressed. */
		onBuy?: () => void;
		/** Override any built-in string. */
		labels?: Partial<WalletCardMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ArrowDownToLine, ArrowUp, CreditCard, Repeat } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../../ease';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';

	let {
		onSend,
		onDeposit,
		onSwap,
		onBuy,
		labels,
		class: className
	}: WalletActionsProps = $props();

	const reduce = useReducedMotion();
	const t = useMessages('walletCard', walletCardMessages, () => labels);

	type WalletAction = {
		key: string;
		label: string;
		icon: typeof ArrowUp;
		onClick?: () => void;
	};

	const actions = $derived<WalletAction[]>([
		{ key: 'send', label: t('send'), icon: ArrowUp, onClick: onSend },
		{ key: 'deposit', label: t('deposit'), icon: ArrowDownToLine, onClick: onDeposit },
		{ key: 'swap', label: t('swap'), icon: Repeat, onClick: onSwap },
		{ key: 'buy', label: t('buy'), icon: CreditCard, onClick: onBuy }
	]);

	const pressSpring = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressedKey = $state<string | null>(null);
	$effect(() => {
		pressSpring.target =
			pressedKey !== null && !reduce.current ? 0.94 : 1;
	});
</script>

<div class={cn('flex items-start justify-between gap-2', className)}>
	{#each actions as action (action.key)}
		{@const Icon = action.icon}
		<button
			type="button"
			onclick={() => action.onClick?.()}
			onpointerdown={() => (pressedKey = action.key)}
			onpointerup={() => (pressedKey = null)}
			onpointerleave={() => (pressedKey = null)}
			onpointercancel={() => (pressedKey = null)}
			style="transform: scale({pressedKey === action.key ? pressSpring.current : 1});"
			class="flex flex-1 flex-col items-center gap-2 outline-none"
		>
			<span
				class="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-foreground"
			>
				<Icon class="h-5 w-5" />
			</span>
			<span class="text-xs font-medium text-muted-foreground">
				{action.label}
			</span>
		</button>
	{/each}
</div>
