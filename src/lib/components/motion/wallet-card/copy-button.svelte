<script lang="ts" module>
	import { walletCardMessages, type WalletCardMessages } from './messages';

	export interface WalletCopyButtonProps {
		/** Text written to the clipboard on press. */
		value: string;
		/** Classes merged onto the root element. */
		class?: string;
		/** Override any built-in string. */
		labels?: Partial<WalletCardMessages>;
	}
</script>

<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Check, Copy } from 'lucide-svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { cn } from '../../../utils';
	import ActionSwapIcon from '../action-swap/action-swap-icon.svelte';

	let {
		value,
		class: className,
		labels
	}: WalletCopyButtonProps = $props();

	const t = useMessages('walletCard', walletCardMessages, () => labels);

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	onDestroy(() => {
		if (timer) clearTimeout(timer);
	});

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
		} catch {
			// clipboard may be unavailable (insecure context) - swap anyway
		}
		copied = true;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1400);
	}
</script>

{#snippet checkIcon()}
	<Check class="h-3.5 w-3.5 text-emerald-500" />
{/snippet}
{#snippet copyIcon()}
	<Copy class="h-3.5 w-3.5" />
{/snippet}

<button
	type="button"
	aria-label={copied ? t('copied') : t('copyAddress')}
	onclick={(event) => {
		event.stopPropagation();
		void copy();
	}}
	class={cn(
		'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground',
		className
	)}
>
	<ActionSwapIcon
		value={copied ? 'check' : 'copy'}
		animation="cascade"
		class="h-3.5 w-3.5"
		icon={copied ? checkIcon : copyIcon}
	/>
</button>
