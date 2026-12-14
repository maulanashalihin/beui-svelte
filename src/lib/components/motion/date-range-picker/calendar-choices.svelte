<script lang="ts" module>
	export interface DateRangePickerCalendarChoicesProps {
		/** Id of the choices fieldset. */
		id: string;
		/** Accessible name for the choices fieldset. */
		label: string;
		/** `label` is the full name; `short` is what the grid shows. */
		choices: { id: string; label: string; short: string; disabled: boolean }[];
		/** Id of the currently selected choice. */
		selected: string;
		/** Move focus to the active choice when this mounts. */
		focusOnMount: boolean;
		/** Whether motion is reduced. */
		reduce: boolean;
		/** Called when Escape returns to the days. */
		onClose: () => void;
		/** Called with the chosen id. */
		onSelect: (id: string) => void;
	}
</script>

<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { cn } from '../../../utils';

	let {
		id,
		label,
		choices,
		selected,
		focusOnMount,
		reduce,
		onClose,
		onSelect
	}: DateRangePickerCalendarChoicesProps = $props();

	let cursor = $state<string | null>(untrack(() => selected));
	const enabled = $derived(choices.filter((choice) => !choice.disabled));
	const active = $derived(
		enabled.find((choice) => choice.id === cursor)?.id ??
			enabled.find((choice) => choice.id === selected)?.id ??
			enabled[0]?.id
	);
	$effect(() => {
		if (cursor !== null && cursor !== active) cursor = active ?? null;
	});

	let rootEl = $state<HTMLFieldSetElement | null>(null);
	$effect(() => {
		if (!focusOnMount) return;
		void tick().then(() => {
			rootEl?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus({
				preventScroll: true
			});
		});
	});

	function onKey(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const buttons = Array.from(rootEl?.querySelectorAll<HTMLButtonElement>('button') ?? []);
		const index = buttons.indexOf(event.currentTarget);
		const offset =
			event.key === 'ArrowLeft'
				? -1
				: event.key === 'ArrowRight'
					? 1
					: event.key === 'ArrowUp'
						? -3
						: event.key === 'ArrowDown'
							? 3
							: null;
		let target =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? buttons.length - 1
					: offset === null
						? null
						: index + offset;
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			onClose();
			return;
		}
		if (target === null) return;
		event.preventDefault();
		const step = offset === null ? (event.key === 'Home' ? 1 : -1) : Math.sign(offset);
		while (target >= 0 && target < buttons.length && buttons[target].disabled) target += step;
		buttons[target]?.focus({ preventScroll: true });
	}
</script>

<!-- The month or year grid that replaces the days while choosing. -->
<fieldset
	bind:this={rootEl}
	{id}
	aria-label={label}
	class="grid min-h-[15.25rem] grid-cols-3 content-start gap-2 border-0 p-0 pt-1"
>
	{#each choices as choice (choice.id)}
		<button
			type="button"
			disabled={choice.disabled}
			aria-label={choice.label === choice.short ? undefined : choice.label}
			aria-pressed={choice.id === selected}
			tabindex={choice.id === active ? 0 : -1}
			onfocus={() => {
				cursor = choice.id;
			}}
			onkeydown={onKey}
			onclick={() => onSelect(choice.id)}
			class={cn(
				'group flex h-13 items-center justify-center text-sm tabular-nums outline-none disabled:opacity-25',
				!reduce && 'active:scale-96'
			)}
		>
			<!-- The cell stays a full-size tap target that fills the grid; only the
			     pill inside it carries the selection, hover and focus. -->
			<span
				class={cn(
					'inline-flex h-9 min-w-14 items-center justify-center rounded-full px-3 transition-colors group-focus-visible:ring-2 group-focus-visible:ring-muted-foreground group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background',
					choice.id === selected
						? 'bg-primary font-medium text-primary-foreground'
						: 'text-foreground group-hover:bg-muted group-disabled:group-hover:bg-transparent'
				)}
			>
				{choice.short}
			</span>
		</button>
	{/each}
</fieldset>
