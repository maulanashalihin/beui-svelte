<script lang="ts" module>
	import type { LoadingStatesMessages } from './messages';

	export interface AgentProgressProps {
		/** Verb describing the agent's current activity. */
		label?: string;
		/** Controlled elapsed time in seconds. */
		elapsedSeconds?: number;
		/** Starting time for the internal timer, in seconds. Default: 0 */
		initialSeconds?: number;
		/** Whether the internal timer should advance. Ignored when elapsedSeconds is provided. Default: true */
		running?: boolean;
		/** Override any built-in string. `{label}` fills `inProgress`. */
		labels?: Partial<LoadingStatesMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	const GRID_CELLS = [
		{ id: 'top-left', delay: 0 },
		{ id: 'top-center', delay: 0.14 },
		{ id: 'top-right', delay: 0.28 },
		{ id: 'middle-left', delay: 0.42 },
		{ id: 'middle-center', delay: 0.56 },
		{ id: 'middle-right', delay: 0.7 },
		{ id: 'bottom-left', delay: 0.84 },
		{ id: 'bottom-center', delay: 0.98 },
		{ id: 'bottom-right', delay: 1.12 }
	];

	function formatElapsed(totalSeconds: number, locale?: string) {
		const safeSeconds = Math.max(0, totalSeconds);
		const minutes = Math.floor(safeSeconds / 60);
		const remainder = safeSeconds % 60;

		// Without a locale keep the exact English text so server and client match.
		if (!locale) {
			const seconds = remainder.toFixed(1);
			return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
		}

		const seconds = new Intl.NumberFormat(locale, {
			style: 'unit',
			unit: 'second',
			unitDisplay: 'narrow',
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		}).format(remainder);
		if (minutes === 0) return seconds;
		const minuteText = new Intl.NumberFormat(locale, {
			style: 'unit',
			unit: 'minute',
			unitDisplay: 'narrow'
		}).format(minutes);
		return `${minuteText} ${seconds}`;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useLocale, useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { loadingStatesMessages } from './messages';

	let {
		label: labelProp,
		elapsedSeconds,
		initialSeconds = 0,
		running = true,
		labels,
		class: className
	}: AgentProgressProps = $props();

	const t = useMessages('loadingStates', loadingStatesMessages, () => labels);
	const locale = useLocale();
	const reduce = useReducedMotion();

	let internalSeconds = $state(untrack(() => initialSeconds));

	$effect(() => {
		if (elapsedSeconds !== undefined || !running) return;
		const startedAt = performance.now() - initialSeconds * 1000;
		const timer = window.setInterval(() => {
			internalSeconds = (performance.now() - startedAt) / 1000;
		}, 100);
		return () => window.clearInterval(timer);
	});

	const label = $derived(labelProp ?? t('churning'));
	const elapsed = $derived(elapsedSeconds ?? internalSeconds);
</script>

<span
	role="status"
	aria-label={t('inProgress', { label })}
	class={cn(
		'inline-flex items-center gap-3 font-mono text-sm text-muted-foreground',
		className
	)}
>
	<span aria-hidden="true" class="grid size-5 shrink-0 grid-cols-3 gap-[2px]">
		{#each GRID_CELLS as cell (cell.id)}
			<span
				class={cn(
					'rounded-[1px] bg-current',
					reduce.current ? 'beui-progress-reduced' : 'beui-progress-cell'
				)}
				style="animation-delay: {cell.delay}s;"
			></span>
		{/each}
	</span>
	<span class="font-sans font-medium">{label}</span>
	<span aria-hidden="true" class="tabular-nums text-muted-foreground/70">
		{formatElapsed(elapsed, locale.locale)}
	</span>
</span>

<style>
	.beui-progress-cell {
		animation: beui-progress-cell 1.55s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
	.beui-progress-reduced {
		animation: beui-progress-reduced 1.55s cubic-bezier(0.77, 0, 0.175, 1) infinite;
	}
	@keyframes beui-progress-cell {
		0%,
		100% {
			opacity: 0.28;
			transform: scale(0.72);
		}
		50% {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes beui-progress-reduced {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 0.8;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.beui-progress-cell {
			animation-name: beui-progress-reduced;
		}
	}
</style>
