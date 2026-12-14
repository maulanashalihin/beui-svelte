<script lang="ts" module>
	export interface SwitchProps {
		/** Whether the switch is on (`bind:checked`). */
		checked?: boolean;
		/** Called with the new state when the switch is toggled. */
		onCheckedChange?: (checked: boolean) => void;
		/** Dims the switch and stops it from toggling. */
		disabled?: boolean;
		/** Visible text beside the switch, also its accessible name. */
		label?: string;
		/** Accessible name when there is no visible `label`. */
		ariaLabel?: string;
		/** Play a rising blip on, a falling one off. Off by default; a `SoundProvider` can mute it app-wide. */
		sound?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Heavy, deliberate thumb — high mass keeps the travel weighty without wobble.
	const THUMB_SPRING = { stiffness: 800, damping: 80, mass: 4 } as const;
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useSound } from '../../hooks/use-sound.svelte';
	import { toggleOffSound, toggleOnSound } from '../../sounds/toggle';
	import { cn } from '../../utils';

	let {
		checked = $bindable(false),
		onCheckedChange,
		disabled = false,
		label,
		ariaLabel,
		sound = false,
		class: className
	}: SwitchProps = $props();

	const playOn = useSound(toggleOnSound, { enabled: () => sound });
	const playOff = useSound(toggleOffSound, { enabled: () => sound });
	const reduce = useReducedMotion();
	let isPressed = $state(false);

	let thumbEl = $state<HTMLElement | null>(null);
	const switchId = `beui-switch-${Math.random().toString(36).slice(2, 10)}`;

	const x = new Spring(untrack(() => (checked ? 20 : 0)), {
		stiffness: THUMB_SPRING.stiffness / THUMB_SPRING.mass,
		damping: THUMB_SPRING.damping / THUMB_SPRING.mass
	});
	const scale = new Spring(1, {
		stiffness: THUMB_SPRING.stiffness / THUMB_SPRING.mass,
		damping: THUMB_SPRING.damping / THUMB_SPRING.mass
	});

	const squish = $derived(!disabled && isPressed && !reduce.current);

	$effect(() => {
		x.target = checked ? 20 : 0;
		if (reduce.current) void x.set(checked ? 20 : 0, { instant: true });
	});
	$effect(() => {
		scale.target = squish ? 0.9 : 1;
	});

	// Disabled shake feedback when pressed.
	let shakeKey = $state(0);
	$effect(() => {
		if (disabled && isPressed && !reduce.current) shakeKey++;
	});
</script>

<span class={cn('inline-flex items-center gap-3', className)}>
	<button
		id={switchId}
		type="button"
		role="switch"
		aria-checked={checked}
		aria-label={ariaLabel}
		{disabled}
		onclick={() => {
			if (disabled) return;
			if (checked) playOff();
			else playOn();
			checked = !checked;
			onCheckedChange?.(checked);
		}}
		onpointerdown={() => (isPressed = true)}
		onpointerup={() => (isPressed = false)}
		onpointerleave={() => (isPressed = false)}
		data-state={checked ? 'checked' : 'unchecked'}
		class={cn(
			'group peer inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full px-1 outline-none transition-colors duration-200',
			'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			'disabled:cursor-not-allowed disabled:opacity-60',
			checked ? 'bg-primary' : 'bg-muted-foreground/60'
		)}
	>
		<span
			bind:this={thumbEl}
			class="switch-thumb pointer-events-none block h-5 w-5 rounded-full bg-background shadow-md"
			class:switch-shake={disabled && isPressed && !reduce.current}
			style="--switch-shake-key: {shakeKey}; transform: translateX({x.current}px) scale({scale.current});"
		>
			<!-- Stretch toward the destination while active. -->
			<span class={cn('size-5', squish && (checked ? 'ml-1' : 'mr-1'))}></span>
		</span>
	</button>
	{#if label}
		<label for={switchId} class="cursor-pointer text-sm text-foreground">
			{label}
		</label>
	{/if}
</span>

<style>
	.switch-thumb {
		animation: beui-switch-shake 0.6s ease-out 0.2s;
		animation-play-state: paused;
	}
	.switch-shake {
		animation-play-state: running;
	}
	@keyframes beui-switch-shake {
		0% {
			margin-left: 0;
		}
		25% {
			margin-left: -2px;
		}
		50% {
			margin-left: 2px;
		}
		75% {
			margin-left: -1px;
		}
		100% {
			margin-left: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.switch-thumb {
			animation: none;
		}
	}
</style>
