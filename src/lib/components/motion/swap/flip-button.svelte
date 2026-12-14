<script lang="ts" module>
	import { swapMessages, type SwapMessages } from './messages';

	export interface FlipButtonProps {
		/** Accumulated flip rotation in degrees; grows by 180 per flip. */
		rotation: number;
		/** Called when the button is pressed. */
		onClick: () => void;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { ArrowDownUp } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { SPRING_LAYOUT, SPRING_PRESS } from '../../../ease';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import Tooltip from '../tooltip/tooltip.svelte';

	let {
		rotation,
		onClick,
		labels,
		class: className
	}: FlipButtonProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);
	const reduce = useReducedMotion();

	const rotateSpring = new Spring(0, {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	});
	const pressSpring = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});

	let pressed = $state(false);
	$effect(() => {
		rotateSpring.target = reduce.current ? 0 : rotation;
		pressSpring.target = pressed && !reduce.current ? 0.9 : 1;
	});
</script>

{#snippet reverseTip()}
	{t('reverse')}
{/snippet}

<div class={cn('relative -my-4 flex justify-center', className)} style="z-index: 1;">
	<Tooltip content={reverseTip} side="right">
		<button
			type="button"
			onclick={onClick}
			aria-label={t('reverse')}
			onpointerdown={() => (pressed = true)}
			onpointerup={() => (pressed = false)}
			onpointerleave={() => (pressed = false)}
			onpointercancel={() => (pressed = false)}
			style="transform: rotate({rotateSpring.current}deg) scale({pressSpring.current});"
			class="inline-flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-card bg-muted text-foreground backdrop-blur"
		>
			<ArrowDownUp class="h-3.5 w-3.5" />
		</button>
	</Tooltip>
</div>
