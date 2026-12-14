<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';

	export interface AvatarGroupMember {
		/** Unique key for the avatar in the list. */
		id: string;
		/** Shown in the tooltip, used as alt text and for the initials. */
		name: string;
		/** Image URL. Without one, or if it fails to load, initials show. */
		src?: string;
	}

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const avatarGroupMessages = {
		label: 'Members',
		showFewer: 'Show fewer members',
		showMore: 'Show {count} more members'
	};

	export type AvatarGroupMessages = typeof avatarGroupMessages;

	export interface AvatarGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** People to show, each with a name and optional image. */
		members: AvatarGroupMember[];
		/** Avatars shown before the rest collapse into a +N count. */
		max?: number;
		/** Avatar size: 28, 36 or 44 px. Default: "md" */
		size?: 'sm' | 'md' | 'lg';
		/** Whether every member is shown (`bind:expanded`). */
		expanded?: boolean;
		/** Whether every member starts shown when uncontrolled. Default: false */
		defaultExpanded?: boolean;
		/** Called with the next state when the +N count expands or collapses. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Accessible name for the list, such as "Project members". */
		label?: string;
		/** Override any built-in string. `{count}` fills `showMore`. */
		labels?: Partial<AvatarGroupMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const SIZES = {
		sm: { box: 'size-7 text-[11px]', px: 28 },
		md: { box: 'size-9 text-xs', px: 36 },
		lg: { box: 'size-11 text-sm', px: 44 }
	} as const;

	function avatarInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 180 : 180,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number) =>
				`opacity: ${t}; transform: translateX(${params.reduce ? 0 : (1 - t) * 0}px) scale(${params.reduce ? 1 : 0.6 + 0.4 * t});`
		};
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { SPRING_PRESS } from '../../ease';
	import { formatNumber } from '../../i18n';
	import { useHoverCapable } from '../../hooks/use-hover-capable.svelte';
	import { useMessages, useLocale } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import Tooltip from './tooltip/tooltip.svelte';
	import TooltipProvider from './tooltip/tooltip-provider.svelte';
	import Avatar from './avatar.svelte';

	let {
		members,
		max = 4,
		size = 'md',
		expanded: expandedProp = $bindable(),
		defaultExpanded = false,
		onExpandedChange,
		label,
		labels,
		class: className,
		onpointerleave,
		...rest
	}: AvatarGroupProps = $props();

	const t = useMessages('avatarGroup', avatarGroupMessages, () => labels);
	const { locale } = useLocale();
	const reduce = useReducedMotion();
	const canHover = useHoverCapable();
	let internalExpanded = $state(untrack(() => defaultExpanded));
	const isExpanded = $derived(expandedProp === undefined ? internalExpanded : expandedProp);
	let hovered = $state<number | null>(null);

	const limit = $derived(Math.max(1, max));
	const overflow = $derived(Math.max(0, members.length - limit));
	const visible = $derived(isExpanded ? members : members.slice(0, limit));
	const px = $derived(SIZES[size].px);
	// Avatars overlap by a third of their width. Hovering one parts the row
	// around it: everything before slides back, everything after slides on.
	const overlap = $derived(Math.round(px / 3));
	const push = $derived(Math.round(overlap * 0.75));
	const parting = $derived(!reduce.current && canHover.current && hovered !== null);
	const offset = (index: number) =>
		!parting || index === hovered ? 0 : index < (hovered ?? 0) ? -push : push;

	function toggle() {
		const next = !isExpanded;
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	// Pointer tracking attaches imperatively: the slots are decorative
	// wrappers around (possibly interactive) avatars, not controls themselves.
	let rootEl = $state<HTMLDivElement | null>(null);
	$effect(() => {
		if (!rootEl) return;
		const cleanups: (() => void)[] = [];
		for (const el of rootEl.querySelectorAll<HTMLElement>('[data-avatar-index]')) {
			const index = Number(el.dataset.avatarIndex);
			const onEnter = (e: PointerEvent) => {
				if (e.pointerType === 'mouse') hovered = index;
			};
			el.addEventListener('pointerenter', onEnter);
			cleanups.push(() => el.removeEventListener('pointerenter', onEnter));
		}
		return () => cleanups.forEach((fn) => fn());
	});

	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.92 : 1;
	});
</script>

<TooltipProvider skipDelay={400}>
	<div
		bind:this={rootEl}
		onpointerleave={(e) => {
			onpointerleave?.(e);
			hovered = null;
		}}
		class={cn('inline-flex items-center', className)}
		{...rest}
	>
		<ul aria-label={label ?? t('label')} class="relative flex items-center">
			{#each visible as member, index (member.id)}
				<li
					style="margin-left: {index === 0 ? 0 : -overlap}px; z-index: {parting && hovered === index
						? visible.length + 1
						: index}; position: relative;"
					in:avatarInOut={{ reduce: reduce.current }}
					out:avatarInOut={{ reduce: reduce.current }}
				>
					{#snippet tip()}
						{member.name}
					{/snippet}
					<Tooltip content={tip} side="top">
						<span
							class="block rounded-full"
							data-avatar-index={index}
							style="transform: translate({offset(index)}px, {parting && hovered === index
								? -3
								: 0}px) scale({parting && hovered === index ? 1.06 : 1}); transition: transform 300ms cubic-bezier(0.34, 1.3, 0.64, 1);"
						>
							<Avatar name={member.name} src={member.src} {size} />
						</span>
					</Tooltip>
				</li>
			{/each}
			{#if overflow > 0}
				<li
					style="margin-left: {-overlap}px; z-index: {visible.length}; position: relative;"
				>
					<span
						class="block"
						data-avatar-index={visible.length}
						style="transform: translateX({offset(visible.length)}px); transition: transform 300ms cubic-bezier(0.34, 1.3, 0.64, 1);"
					>
						<button
							type="button"
							aria-expanded={isExpanded}
							aria-label={isExpanded
								? t('showFewer')
								: t('showMore', { count: overflow })}
							onclick={toggle}
							onpointerdown={() => (pressed = true)}
							onpointerup={() => (pressed = false)}
							onpointerleave={() => (pressed = false)}
							class={cn(
								'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-foreground tabular-nums ring-2 ring-background outline-none focus-visible:ring-ring',
								SIZES[size].box
							)}
							style="transform: scale({pressScale.current});"
						>
							{#key isExpanded ? 'less' : 'more'}
								<span
									aria-hidden="true"
									in:avatarInOut={{ reduce: reduce.current }}
									out:avatarInOut={{ reduce: reduce.current }}
								>
									{isExpanded ? '−' : `+${formatNumber(overflow, locale)}`}
								</span>
							{/key}
						</button>
					</span>
				</li>
			{/if}
		</ul>
	</div>
</TooltipProvider>
