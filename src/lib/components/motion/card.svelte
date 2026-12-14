<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	export type CardVariant = 'outlined' | 'muted';
	export type CardSize = 'default' | 'compact';

	export const CARD_SIZE_KEY = 'beui-card-size';

	/**
	 * Spread onto the one control that owns a card (a Checkbox or RadioGroupItem
	 * root, or a link or button) to stretch its hit area over the whole card. Any
	 * other interactive element inside that card needs `relative z-10` to stay on top.
	 */
	export const CARD_TARGET_CLASS = 'after:absolute after:inset-0';

	export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Default "outlined". */
		variant?: CardVariant;
		/** Spacing for every part. Default "default". */
		size?: CardSize;
		/**
		 * Hover and press feedback, for a card that is one target as a whole.
		 * Visual only: the card never takes focus, so put the control that owns
		 * it inside and stretch it with `CARD_TARGET_CLASS`.
		 */
		interactive?: boolean;
		/** Marks a selectable card as chosen. Visual only; the control inside carries the state. */
		selected?: boolean;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const VARIANT_CLASS: Record<CardVariant, string> = {
		outlined: 'border-border bg-background',
		muted: 'border-transparent bg-muted'
	};

	// Each part pads itself on the inline axis, so a part can be left out
	// without the others losing their edges. The root owns block padding/gap.
	const ROOT_SIZE_CLASS: Record<CardSize, string> = {
		default: 'gap-6 py-6',
		compact: 'gap-4 py-4'
	};
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { setContext } from 'svelte';
	import { SPRING_PRESS } from '../../ease';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		variant = 'outlined',
		size = 'default',
		interactive = false,
		selected = false,
		class: className,
		children,
		style,
		onpointerdown,
		...rest
	}: CardProps = $props();

	const reduce = useReducedMotion();
	setContext(CARD_SIZE_KEY, () => size);

	// The press is driven by hand: it must never make the card a tab stop
	// ahead of the control that owns it.
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let release: (() => void) | null = null;

	function press(event: PointerEvent & { currentTarget: HTMLDivElement }) {
		onpointerdown?.(event);
		if (!interactive || reduce.current || release) return;
		if (!event.isPrimary || event.button !== 0) return;

		// Capture phase, so a descendant that stops pointerup propagation
		// cannot leave the card pressed.
		const releasePress = () => {
			window.removeEventListener('pointerup', releasePress, true);
			window.removeEventListener('pointercancel', releasePress, true);
			release = null;
			scale.target = 1;
		};
		window.addEventListener('pointerup', releasePress, true);
		window.addEventListener('pointercancel', releasePress, true);
		release = releasePress;
		scale.target = 0.985;
	}

	$effect(() => {
		if (interactive) return;
		release?.();
	});
</script>

<div
	onpointerdown={press}
	style="{interactive ? `transform: scale(${scale.current});` : ''} {style ?? ''}"
	data-slot="card"
	data-selected={selected || undefined}
	class={cn(
		'relative flex flex-col rounded-2xl border text-card-foreground',
		'transition-[border-color,box-shadow,background-color] duration-200',
		VARIANT_CLASS[variant],
		ROOT_SIZE_CLASS[size],
		interactive &&
			'cursor-pointer hover:border-border-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
		selected && 'border-primary shadow-[0_0_0_1px_var(--primary)] hover:border-primary',
		className
	)}
	{...rest}
>
	{@render children?.()}
</div>
