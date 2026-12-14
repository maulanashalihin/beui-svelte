<script lang="ts" module>
	import type { WalletAccount } from './types';

	export interface AccountAvatarProps {
		/** Account to depict; a custom `avatar` snippet wins over the generated image. */
		account: WalletAccount;
		/** Classes merged onto the generated image. Ignored when a custom avatar renders. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';
	import { diceBearGlassUrl } from './utils';

	let { account, class: className }: AccountAvatarProps = $props();
</script>

{#if account.avatar}
	{@render account.avatar()}
{:else}
	<img
		src={diceBearGlassUrl(account.id || account.address)}
		alt={account.name}
		class={cn('h-7 w-7 shrink-0 rounded-full bg-muted', className)}
	/>
{/if}
