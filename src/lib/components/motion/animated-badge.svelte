<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { AlertTriangle, Check, Circle, Info, LoaderCircle, X } from 'lucide-svelte';

	export type AnimatedBadgeStatus = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'loading';
	export type AnimatedBadgeSize = 'sm' | 'md';

	export interface AnimatedBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'class'> {
		/** Sets the color and default icon; changing it rolls the icon. Default: "neutral" */
		status?: AnimatedBadgeStatus;
		/** Badge height, padding and text size. Default: "md" */
		size?: AnimatedBadgeSize;
		/** Custom icon in place of the status icon. */
		icon?: Snippet;
		/** Show the icon before the label. Default: true */
		showIcon?: boolean;
		/** Breathe the background to show ongoing work. Default: true while status is "loading" */
		pulse?: boolean;
		/**
		 * Key that triggers the label roll when it changes. Default: the status.
		 * Pass the label text (or a changing key) to roll on label-only changes —
		 * snippets cannot be introspected the way React string children can.
		 */
		contentKey?: string | number;
		/** Plain-text label snapshot; enables the text roll freeze. */
		labelText?: string;
		/** Classes merged onto the root element. */
		class?: string;
		children?: Snippet;
	}

	const STATUS_CLASS: Record<AnimatedBadgeStatus, string> = {
		neutral: 'border-border bg-card text-muted-foreground',
		info: 'border-primary/30 bg-muted text-primary',
		success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
		warning: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
		danger: 'border-destructive/30 bg-destructive/10 text-destructive',
		loading: 'border-primary/30 bg-muted text-primary'
	};

	const SIZE_CLASS: Record<AnimatedBadgeSize, string> = {
		sm: 'h-6 gap-1.5 px-2 text-[11px]',
		md: 'h-8 gap-2 px-3 text-xs'
	};

	const ICON_CLASS: Record<AnimatedBadgeSize, string> = {
		sm: 'h-3 w-3',
		md: 'h-3.5 w-3.5'
	};

	const ICONS = {
		neutral: Circle,
		info: Info,
		success: Check,
		warning: AlertTriangle,
		danger: X,
		loading: LoaderCircle
	} as const;
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { tick } from 'svelte';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import ActionSwapIcon from './action-swap/action-swap-icon.svelte';
	import ActionSwapText from './action-swap/action-swap-text.svelte';

	let {
		status = 'neutral',
		size = 'md',
		children,
		icon,
		showIcon = true,
		pulse,
		contentKey,
		labelText,
		class: className,
		...rest
	}: AnimatedBadgeProps = $props();

	const reduce = useReducedMotion();
	const isPulsing = $derived(pulse ?? status === 'loading');
	const Icon = $derived(ICONS[status]);
	const hasLabel = $derived(children !== undefined);
	const resolvedContentKey = $derived(contentKey ?? labelText ?? status);

	// Width glide when the label changes length (React layout projection).
	const widthTween = new Tween(0, { duration: 300, easing: easeOut });
	let widthOverride = $state<number | null>(null);
	let badgeEl = $state<HTMLElement | null>(null);
	let prevKey: string | number | undefined;
	let prevWidth = 0;

	$effect(() => {
		void resolvedContentKey;
		void status;
		if (prevKey === undefined) {
			prevKey = resolvedContentKey;
			return;
		}
		if (prevKey === resolvedContentKey) return;
		prevKey = resolvedContentKey;
		const from = prevWidth;
		void tick().then(() => {
			const to = badgeEl?.offsetWidth ?? from;
			prevWidth = to;
			if (!badgeEl || reduce.current || to === from || from === 0) return;
			widthOverride = from;
			widthTween.set(from, { duration: 0 });
			widthTween.target = to;
			setTimeout(() => (widthOverride = null), 320);
		});
	});
</script>

{#snippet statusIcon()}
	{#if status === 'loading' && !reduce.current && !icon}
		<span class="badge-spin inline-flex"><Icon class={ICON_CLASS[size]} /></span>
	{:else if icon}
		{@render icon()}
	{:else}
		<Icon class={ICON_CLASS[size]} />
	{/if}
{/snippet}

<span
	bind:this={badgeEl}
	class={cn(
		'relative inline-flex shrink-0 items-center overflow-hidden rounded-full border font-medium whitespace-nowrap tabular-nums',
		'transition-colors duration-300',
		STATUS_CLASS[status],
		SIZE_CLASS[size],
		className
	)}
	style={widthOverride !== null ? `width: ${widthTween.current}px;` : undefined}
	{...rest}
>
	<!-- The pulse breathes through opacity alone, so no ring opens between fill and border. -->
	{#if isPulsing && !reduce.current}
		<span
			aria-hidden="true"
			class="badge-pulse absolute inset-0 rounded-full bg-current"
		></span>
	{/if}
	{#if showIcon}
		<span class="relative z-10 inline-grid shrink-0 place-items-center overflow-hidden">
			<ActionSwapIcon value={status} animation="roll" icon={statusIcon} />
		</span>
	{/if}
	{#if hasLabel}
		<span
			class="relative z-10 inline-flex"
			style="clip-path: inset(0 -999px); -webkit-clip-path: inset(0 -999px);"
		>
			<ActionSwapText
				value={String(resolvedContentKey)}
				animation="roll"
				text={labelText}
			>
				{@render children?.()}
			</ActionSwapText>
		</span>
	{/if}
</span>

<style>
	.badge-pulse {
		animation: beui-badge-pulse 1.6s ease-in-out infinite;
	}
	@keyframes beui-badge-pulse {
		0%,
		100% {
			opacity: 0.06;
		}
		50% {
			opacity: 0.18;
		}
	}
	.badge-spin {
		animation: beui-badge-spin 1s linear infinite;
	}
	@keyframes beui-badge-spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.badge-pulse,
		.badge-spin {
			animation: none;
		}
	}
</style>
