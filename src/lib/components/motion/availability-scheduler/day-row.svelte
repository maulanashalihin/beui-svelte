<script lang="ts" module>
	import type { AvailabilitySchedulerTranslate } from './messages';
	import type { DayAvailability, DayKey, TimeOption } from './types';

	export interface DayRowProps {
		/** The day this row edits. */
		day: DayKey;
		/** Shown weekday name. */
		label: string;
		/** The scheduler's translator. */
		t: AvailabilitySchedulerTranslate;
		/** The day's current availability. */
		dayValue: DayAvailability;
		/** Every selectable time for the step. */
		options: TimeOption[];
		/**
		 * True while this row holds the dropdown that opened last, which paints it
		 * above every other row. A time panel opens downward when there is room and
		 * upward when there isn't, so it has to clear the rows on either side of it
		 * - no fixed paint order can satisfy both directions. The flag stays on
		 * after the panel closes so the collapse animation stays on top too.
		 */
		elevated: boolean;
		/** Id of the one time panel the scheduler is holding open, if any. */
		openPanel: string | null;
		/** Called with the day's next availability. */
		onChange: (next: DayAvailability) => void;
		/** Called with the days to copy this day's hours to. */
		onCopy: (targets: DayKey[]) => void;
		/** Reports panel open/close so the scheduler holds exactly one open. */
		onPanelOpenChange: (panelId: string, open: boolean) => void;
	}
</script>

<script lang="ts">
	import { Plus, X } from 'lucide-svelte';
	import { useLocale } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import Switch from '../switch.svelte';
	import Tooltip from '../tooltip/tooltip.svelte';
	import CopyMenu from './copy-menu.svelte';
	import IconButton from './icon-button.svelte';
	import TimeSelect from './time-select.svelte';
	import {
		clampRange,
		endOptions,
		panelKey,
		startOptions,
		toMinutes,
		toValue,
		type TimeRange
	} from './types';

	let {
		day,
		label,
		t,
		dayValue,
		options,
		elevated,
		openPanel,
		onChange,
		onCopy,
		onPanelOpenChange
	}: DayRowProps = $props();

	const { locale } = useLocale();
	const reduce = useReducedMotion();
	let idCounter = 0;
	// The counter restarts per mount, so skip ids a saved value already holds.
	function nextId() {
		let id = `${day}-n${idCounter++}`;
		while (dayValue.ranges.some((r) => r.id === id)) {
			id = `${day}-n${idCounter++}`;
		}
		return id;
	}
	// Same rule one level down: ranges stack against each other inside the row.
	let openRangeId = $state<string | null>(null);

	const panelId = (rangeId: string, edge: 'start' | 'end') => panelKey(day, rangeId, edge);

	function onRangePanelOpenChange(rangeId: string, id: string, panelOpen: boolean) {
		if (panelOpen) openRangeId = rangeId;
		onPanelOpenChange(id, panelOpen);
	}

	function setEnabled(enabled: boolean) {
		if (enabled && dayValue.ranges.length === 0) {
			onChange({
				enabled,
				ranges: [{ id: nextId(), start: '09:00', end: '17:00' }]
			});
		} else {
			onChange({ ...dayValue, enabled });
		}
	}

	function updateRange(id: string, patch: Partial<TimeRange>) {
		const changed: 'start' | 'end' = patch.start !== undefined ? 'start' : 'end';
		onChange({
			...dayValue,
			ranges: dayValue.ranges.map((r) => {
				if (r.id !== id) return r;
				const next = { ...r, ...patch };
				return { ...next, ...clampRange(next.start, next.end, options, changed) };
			})
		});
	}

	function addRange() {
		const last = dayValue.ranges[dayValue.ranges.length - 1];
		const start = last ? Math.min(toMinutes(last.end) + 60, 24 * 60 - 60) : 540;
		onChange({
			enabled: true,
			ranges: [
				...dayValue.ranges,
				{ id: nextId(), start: toValue(start), end: toValue(start + 60) }
			]
		});
	}

	function removeRange(id: string) {
		const ranges = dayValue.ranges.filter((r) => r.id !== id);
		// Removing the last slot marks the day unavailable.
		onChange({ enabled: ranges.length > 0, ranges });
	}

	function rangeInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 240,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * -6}px); filter: blur(${(1 - tt) * 4}px);`
		};
	}

	function unavailableInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 240,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * -4}px);`
		};
	}
</script>

{#snippet addTimeTip()}{t('addTime')}{/snippet}
{#snippet removeTip()}{t('remove')}{/snippet}

{#snippet actions()}
	<Tooltip content={addTimeTip}>
		<IconButton label={t('addRange', { day: label })} onClick={addRange}>
			<Plus class="h-4 w-4" />
		</IconButton>
	</Tooltip>
	<CopyMenu from={day} fromLabel={label} {t} onApply={onCopy} />
{/snippet}

<div
	style="z-index: {elevated ? 1 : undefined};"
	class="relative flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:gap-4"
>
	<!-- toggle + label; actions ride along on mobile -->
	<div class="flex items-center justify-between sm:w-36 sm:shrink-0 sm:justify-start sm:pt-1">
		<div class="flex items-center gap-2.5">
			<Switch
				checked={dayValue.enabled}
				onCheckedChange={setEnabled}
				ariaLabel={t('toggleDay', { day: label })}
				class="scale-90"
			/>
			<span class="text-sm font-medium text-foreground">{label}</span>
		</div>
		<div class="flex items-center gap-1 sm:hidden">{@render actions()}</div>
	</div>

	<!-- ranges or unavailable -->
	<div class="flex min-w-0 flex-1 flex-col gap-2">
		{#if dayValue.enabled}
			{#each dayValue.ranges as range (range.id)}
				<div
					style="z-index: {openRangeId === range.id ? 1 : undefined};"
					in:rangeInOut={{ reduce: reduce.current }}
					out:rangeInOut={{ reduce: reduce.current }}
					class="relative flex items-center gap-2"
				>
					<div class="min-w-0 flex-1 sm:max-w-[132px]">
						<TimeSelect
							value={range.start}
							options={startOptions(options, range.end, range.start, locale)}
							onChange={(v) => updateRange(range.id, { start: v })}
							open={openPanel === panelId(range.id, 'start')}
							onOpenChange={(panelOpen) =>
								onRangePanelOpenChange(range.id, panelId(range.id, 'start'), panelOpen)}
						/>
					</div>
					<span class="text-muted-foreground">–</span>
					<div class="min-w-0 flex-1 sm:max-w-[132px]">
						<TimeSelect
							value={range.end}
							options={endOptions(options, range.start, range.end, locale)}
							onChange={(v) => updateRange(range.id, { end: v })}
							open={openPanel === panelId(range.id, 'end')}
							onOpenChange={(panelOpen) =>
								onRangePanelOpenChange(range.id, panelId(range.id, 'end'), panelOpen)}
						/>
					</div>
					<Tooltip content={removeTip}>
						<IconButton label={t('removeRange')} onClick={() => removeRange(range.id)}>
							<X class="h-4 w-4" />
						</IconButton>
					</Tooltip>
				</div>
			{/each}
		{:else}
			<span
				in:unavailableInOut={{ reduce: reduce.current }}
				out:unavailableInOut={{ reduce: reduce.current }}
				class="py-1 text-sm text-muted-foreground sm:py-2"
			>
				{t('unavailable')}
			</span>
		{/if}
	</div>

	<!-- actions (desktop) -->
	<div class="hidden shrink-0 items-center gap-1 pt-0.5 sm:flex">{@render actions()}</div>
</div>
