<script lang="ts" module>
	import type { AvailabilitySchedulerTranslate } from './messages';
	import type { DayKey } from './types';

	export interface CopyMenuProps {
		/** The day whose hours are copied. */
		from: DayKey;
		/** Shown name of the source day. */
		fromLabel: string;
		/** The scheduler's translator. */
		t: AvailabilitySchedulerTranslate;
		/** Called with the target days to copy the source hours to. */
		onApply: (targets: DayKey[]) => void;
	}
</script>

<script lang="ts">
	import { Check, Copy } from 'lucide-svelte';
	import { useLocale } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import Checkbox from '../checkbox.svelte';
	import MorphPopover from '../popover-morph.svelte';
	import MorphPopoverContent from '../popover-morph-content.svelte';
	import CopyTrigger from './copy-trigger.svelte';
	import { WEEKDAYS, weekdayLabel } from './types';

	let { from, fromLabel, t, onApply }: CopyMenuProps = $props();

	const reduce = useReducedMotion();
	const { locale } = useLocale();

	let open = $state(false);
	let copied = $state(false);
	let picked = $state(new Set<DayKey>());
	let copiedTimer: ReturnType<typeof setTimeout> | undefined = undefined;

	$effect(() => {
		return () => {
			if (copiedTimer) clearTimeout(copiedTimer);
		};
	});

	const others = $derived(
		WEEKDAYS.flatMap((d, index) =>
			d.key === from ? [] : [{ key: d.key, label: weekdayLabel(index, locale) }]
		)
	);

	function toggle(k: DayKey) {
		const next = new Set(picked);
		if (next.has(k)) next.delete(k);
		else next.add(k);
		picked = next;
	}

	function apply(targets: DayKey[]) {
		if (!targets.length) return;
		onApply(targets);
		open = false;
		picked = new Set();
		copied = true;
		if (copiedTimer) clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = false), 1200);
	}

	function swapInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: scale(${0.5 + 0.5 * tt});`
		};
	}
</script>

{#snippet copyTimesTip()}{t('copyTimes')}{/snippet}

<!-- Copy this day's hours to other days: a morph popover with a day picker. -->
<MorphPopover bind:open>
	<CopyTrigger label={t('copyDay', { day: fromLabel })} tooltip={copyTimesTip}>
		{#key copied ? 'done' : 'copy'}
			<span
				class="text-foreground"
				in:swapInOut={{ reduce: reduce.current }}
				out:swapInOut={{ reduce: reduce.current }}
			>
				{#if copied}
					<Check class="h-4 w-4" />
				{:else}
					<Copy class="h-4 w-4" />
				{/if}
			</span>
		{/key}
	</CopyTrigger>

	<MorphPopoverContent align="end" class="w-52 p-2">
		<p class="px-2 py-1.5 text-xs font-medium text-muted-foreground">
			{t('copyTo')}
		</p>
		<div class="flex flex-col">
			{#each others as other (other.key)}
				<Checkbox
					checked={picked.has(other.key)}
					onCheckedChange={() => toggle(other.key)}
					label={other.label}
					class="w-full flex-row-reverse justify-between rounded-full px-3 py-1.5 transition-colors hover:bg-muted [&_button]:size-4 [&_button]:rounded-[5px] [&_button]:border [&_button[data-state=unchecked]]:border-border-strong"
				/>
			{/each}
		</div>
		<div class="mt-1 flex items-center gap-2 border-t border-border px-1 pt-2">
			<button
				type="button"
				onclick={() => apply(others.map((d) => d.key))}
				class="flex-1 rounded-full px-2 py-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted"
			>
				{t('everyDay')}
			</button>
			<button
				type="button"
				onclick={() => apply([...picked])}
				disabled={picked.size === 0}
				class="flex-1 rounded-full bg-primary px-2 py-1.5 text-xs font-medium text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
			>
				{t('apply')}
			</button>
		</div>
	</MorphPopoverContent>
</MorphPopover>
