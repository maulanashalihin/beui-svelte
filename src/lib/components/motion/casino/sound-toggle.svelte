<script lang="ts" module>
	export interface SoundToggleProps {
		/** Whether sound is on; drives the icon and `aria-pressed`. */
		on: boolean;
		/** Called when the toggle is pressed. */
		onToggle: () => void;
		/** The button's name and tooltip, e.g. "Sound". */
		label: string;
		/** Classes merged onto the root button. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Volume2, VolumeX } from 'lucide-svelte';
	import ActionSwapIcon from '../action-swap/action-swap-icon.svelte';
	import Button from '../button/button-base.svelte';
	import Tooltip from '../tooltip/tooltip.svelte';
	import { cn } from '../../../utils';

	let { on, onToggle, label, class: className }: SoundToggleProps = $props();
</script>

{#snippet tip()}
	{label}
{/snippet}

{#snippet iconOn()}
	<Volume2 aria-hidden="true" class="size-4" />
{/snippet}

{#snippet iconOff()}
	<VolumeX aria-hidden="true" class="size-4" />
{/snippet}

<!-- aria-label names the button; the tooltip shows the same label on hover and focus. -->
<Tooltip content={tip} side="top">
	<Button
		variant="ghost"
		onclick={onToggle}
		aria-label={label}
		aria-pressed={on}
		pressScale={0.96}
		class={cn('size-8 shrink-0 rounded-full px-0', on && 'text-foreground', className)}
	>
		<ActionSwapIcon value={on ? 'on' : 'off'} animation="cascade" icon={on ? iconOn : iconOff} class="size-4" />
	</Button>
</Tooltip>
