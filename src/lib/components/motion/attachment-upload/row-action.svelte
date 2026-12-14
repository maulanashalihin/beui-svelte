<script lang="ts" module>
	import type { Translate } from './messages';

	export type RowActionState = 'idle' | 'uploading' | 'complete' | 'failed' | 'removing';

	export interface RowActionProps {
		/** The attachment name used in its labels. */
		label: string;
		/** The attachment-upload translator. */
		t: Translate;
		/** Called when the row's action button is pressed (retry or remove). */
		onClick: () => void;
		/** Which action the row shows. */
		actionState: RowActionState;
		/** Whether a failed row offers retry. Default: false */
		retryable?: boolean;
	}
</script>

<script lang="ts">
	import { AlertCircle, Check, LoaderCircle, RotateCcw, X } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { SPRING_PRESS } from '../../../ease';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import Tooltip from '../tooltip/tooltip.svelte';
	import { ITEM_DURATION_MS } from './utils';

	let { label, t, onClick, actionState, retryable = false }: RowActionProps = $props();

	const reduce = useReducedMotion();
	const scale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		scale.target = pressed && !reduce.current ? 0.92 : 1;
	});

	function completeIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : ITEM_DURATION_MS,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: scale(${0.75 + 0.25 * tt});`
		};
	}
</script>

{#snippet completeTip()}{t('uploadComplete')}{/snippet}
{#snippet removingTip()}{t('removingAttachment')}{/snippet}
{#snippet failedTip()}{t('uploadFailed')}{/snippet}
{#snippet retryTip()}{t('retryUpload')}{/snippet}
{#snippet removeTip()}{t('removeAttachment')}{/snippet}

{#if actionState === 'uploading'}
	<span aria-hidden="true" class="size-9 shrink-0"></span>
{:else if actionState === 'complete'}
	<Tooltip content={completeTip} side="top" delay={100}>
		<span
			role="status"
			aria-label={t('uploadCompleteFor', { name: label })}
			in:completeIn={{ reduce: reduce.current }}
			class="grid size-9 shrink-0 place-items-center rounded-full text-emerald-600 dark:text-emerald-400"
		>
			<Check class="size-4" />
		</span>
	</Tooltip>
{:else if actionState === 'removing'}
	<Tooltip content={removingTip} side="top" delay={100}>
		<span
			role="status"
			aria-label={t('removing', { name: label })}
			class="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground"
		>
			<span class="grid place-items-center">
				<LoaderCircle
					class={cn('size-4', !reduce.current && 'animate-spin')}
					style="animation-duration: 700ms;"
				/>
			</span>
		</span>
	</Tooltip>
{:else if actionState === 'failed' && !retryable}
	<Tooltip content={failedTip} side="top" delay={100}>
		<span
			role="status"
			aria-label={t('uploadFailedFor', { name: label })}
			class="grid size-9 shrink-0 place-items-center rounded-full text-destructive"
		>
			<AlertCircle class="size-4" />
		</span>
	</Tooltip>
{:else if actionState === 'failed'}
	<Tooltip content={retryTip} side="top" delay={100}>
		<button
			type="button"
			aria-label={t('retry', { name: label })}
			onclick={onClick}
			onpointerdown={() => (pressed = true)}
			onpointerup={() => (pressed = false)}
			onpointerleave={() => (pressed = false)}
			onpointercancel={() => (pressed = false)}
			class="grid size-9 shrink-0 place-items-center rounded-full text-destructive outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring"
			style="transform: scale({scale.current});"
		>
			<RotateCcw class="size-4" />
		</button>
	</Tooltip>
{:else}
	<Tooltip content={removeTip} side="top" delay={100}>
		<button
			type="button"
			aria-label={t('remove', { name: label })}
			onclick={onClick}
			onpointerdown={() => (pressed = true)}
			onpointerup={() => (pressed = false)}
			onpointerleave={() => (pressed = false)}
			onpointercancel={() => (pressed = false)}
			class="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			style="transform: scale({scale.current});"
		>
			<X class="size-4" />
		</button>
	</Tooltip>
{/if}
