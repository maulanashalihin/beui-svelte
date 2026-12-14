<script lang="ts">
	import { Moon, Send, Sparkles, Sun } from 'lucide-svelte';
	import ActionSwapRollButton from '$lib/components/motion/action-swap/action-swap-roll-button.svelte';
	import ActionSwapRollText from '$lib/components/motion/action-swap/action-swap-roll-text.svelte';
	import type { ActionSwapItem } from '$lib/components/motion/action-swap/types';

	const TEXT_ITEMS: ActionSwapItem[] = [
		{ id: 'idle', label: 'Save' },
		{ id: 'done', label: 'Saved' }
	];

	const ICON_ITEMS: ActionSwapItem[] = [
		{ id: 'light', label: 'Light', icon: sunIcon, ariaLabel: 'Use light theme' },
		{ id: 'dark', label: 'Dark', icon: moonIcon, ariaLabel: 'Use dark theme' }
	];

	const CTA_ITEMS: ActionSwapItem[] = [
		{ id: 'send', label: 'Send invite', icon: sendIcon, ariaLabel: 'Send invite' },
		{ id: 'sent', label: 'Invite sent', icon: sparklesIcon, ariaLabel: 'Invite sent' }
	];

	let textValue = $state<string | undefined>(TEXT_ITEMS[0]?.id);
	let iconValue = $state<string | undefined>(ICON_ITEMS[0]?.id);
	let ctaValue = $state<string | undefined>(CTA_ITEMS[0]?.id);

	let standalone = $state('idle');
</script>

{#snippet sunIcon()}
	<Sun class="h-4 w-4" />
{/snippet}
{#snippet moonIcon()}
	<Moon class="h-4 w-4" />
{/snippet}
{#snippet sendIcon()}
	<Send class="h-4 w-4" />
{/snippet}
{#snippet sparklesIcon()}
	<Sparkles class="h-4 w-4" />
{/snippet}

<svelte:head><title>Action swap roll — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Action swap roll</h1>
<p class="mt-2 text-sm text-neutral-500">
	Press a button and the label rolls to the next state; the button width glides to fit.
</p>

<div class="mt-10 flex flex-col items-center gap-10">
	<div class="flex flex-wrap items-center justify-center gap-3">
		<ActionSwapRollButton
			items={TEXT_ITEMS}
			bind:value={textValue}
			variant="secondary"
		/>
		<ActionSwapRollButton
			items={ICON_ITEMS}
			bind:value={iconValue}
			variant="outline"
			size="icon"
			iconOnly
		/>
		<ActionSwapRollButton items={CTA_ITEMS} bind:value={ctaValue} variant="primary" />
	</div>

	<div class="flex flex-col items-center gap-3">
		<div class="text-lg font-medium text-neutral-800">
			<ActionSwapRollText
				value={standalone}
				text={standalone === 'idle' ? 'Rolling text' : 'Rolled'}
			/>
		</div>
		<ActionSwapRollButton
			items={TEXT_ITEMS}
			bind:value={standalone}
			variant="ghost"
			size="sm"
		/>
		<p class="text-xs text-neutral-400">Standalone ActionSwapRollText driven by the ghost button.</p>
	</div>
</div>
