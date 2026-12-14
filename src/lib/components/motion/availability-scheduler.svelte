<script lang="ts" module>
	import type { AvailabilitySchedulerMessages as SchedulerMessagesAlias } from './availability-scheduler/messages';
	import type { WeekAvailability as WeekAvailabilityAlias } from './availability-scheduler/types';

	export {
		availabilitySchedulerMessages,
		type AvailabilitySchedulerMessages
	} from './availability-scheduler/messages';
	export type { DayAvailability, DayKey, TimeRange, WeekAvailability } from './availability-scheduler/types';
	export { defaultWeek } from './availability-scheduler/types';

	export interface AvailabilitySchedulerProps {
		/** The weekly hours (`bind:value`). */
		value?: WeekAvailabilityAlias;
		/** The initial weekly hours when uncontrolled. Defaults to weekdays 09:00 to 17:00. */
		defaultValue?: WeekAvailabilityAlias;
		/** Called with the whole week when any day or time range changes. */
		onChange?: (value: WeekAvailabilityAlias) => void;
		/** Minutes between selectable times. Default 30. */
		step?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<SchedulerMessagesAlias>;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useLocale, useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import DayRow from './availability-scheduler/day-row.svelte';
	import { availabilitySchedulerMessages as schedulerMessages } from './availability-scheduler/messages';
	import {
		buildOptions,
		defaultWeek as makeDefaultWeek,
		panelKey,
		WEEKDAYS,
		weekdayLabel,
		type DayAvailability as DayAvailabilityValue,
		type DayKey as DayKeyValue,
		type WeekAvailability as WeekAvailabilityValue
	} from './availability-scheduler/types';

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onChange,
		step = 30,
		class: className,
		labels
	}: AvailabilitySchedulerProps = $props();

	const loc = useLocale();
	const t = useMessages('availabilityScheduler', schedulerMessages, () => labels);

	const options = $derived(buildOptions(step, loc.locale));
	let copyCounter = 0;

	let internalWeek = $state<WeekAvailabilityValue>(
		untrack(() => defaultValue ?? makeDefaultWeek())
	);
	// The row that last opened a dropdown paints above the rest - see DayRow.
	let openDay = $state<DayKeyValue | null>(null);
	// Exactly one time panel is open at a time, and the scheduler is the one that
	// knows which. A panel is absolutely positioned inside its own field, so two
	// open at once paint over each other's options.
	let openPanel = $state<string | null>(null);
	const week = $derived(valueProp === undefined ? internalWeek : valueProp);

	// Which panels the week currently puts on screen. A field that leaves - its
	// day switched off, its range removed - never reports its panel closed.
	const livePanels = $derived.by(() => {
		const ids = new Set<string>();
		for (const { key } of WEEKDAYS) {
			if (!week[key].enabled) continue;
			for (const range of week[key].ranges) {
				ids.add(panelKey(key, range.id, 'start'));
				ids.add(panelKey(key, range.id, 'end'));
			}
		}
		return ids;
	});

	$effect(() => {
		if (openPanel !== null && !livePanels.has(openPanel)) openPanel = null;
	});

	function commit(next: WeekAvailabilityValue) {
		if (valueProp === undefined) internalWeek = next;
		else valueProp = next;
		onChange?.(next);
	}

	function setDay(day: DayKeyValue, next: DayAvailabilityValue) {
		commit({ ...week, [day]: next });
	}

	function panelOpenChange(day: DayKeyValue, id: string, panelOpen: boolean) {
		openPanel = panelOpen ? id : openPanel === id ? null : openPanel;
		// Elevation stays on the row that opened last so the panel's collapse
		// animation finishes above its neighbours.
		if (panelOpen) openDay = day;
	}

	function copyDay(from: DayKeyValue, targets: DayKeyValue[]) {
		const source = week[from];
		const next = { ...week };
		for (const target of targets) {
			next[target] = {
				enabled: source.enabled,
				ranges: source.ranges.map((r) => ({
					...r,
					id: `${target}-c${copyCounter++}`
				}))
			};
		}
		commit(next);
	}
</script>

<div class={cn('w-full max-w-xl divide-y divide-border', className)}>
	{#each WEEKDAYS as weekday, index (weekday.key)}
		<DayRow
			day={weekday.key}
			label={weekdayLabel(index, loc.locale)}
			{t}
			dayValue={week[weekday.key]}
			{options}
			elevated={openDay === weekday.key}
			{openPanel}
			onChange={(next) => setDay(weekday.key, next)}
			onCopy={(targets) => copyDay(weekday.key, targets)}
			onPanelOpenChange={(id, panelOpen) => panelOpenChange(weekday.key, id, panelOpen)}
		/>
	{/each}
</div>
