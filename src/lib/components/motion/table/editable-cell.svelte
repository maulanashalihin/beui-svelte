<script lang="ts" module>
	export interface EditableCellProps {
		/** The cell's current text (`bind:value`). */
		value?: string;
		/** Accessible name for the input. */
		label: string;
		/** Shown while the cell is empty. */
		placeholder: string;
		/** Called with the next text on every keystroke. */
		onChange?: (next: string) => void;
	}
</script>

<script lang="ts">
	let { value = $bindable(''), label, placeholder, onChange }: EditableCellProps = $props();
</script>

<input
	bind:value
	aria-label={label}
	size={1}
	oninput={() => onChange?.(value)}
	{placeholder}
	class="-mx-2 w-full min-w-0 appearance-none rounded-md border-0 bg-transparent px-2 py-1 text-foreground outline-none transition-colors placeholder:text-muted-foreground/40 focus:bg-muted focus:ring-1 focus:ring-ring"
/>
