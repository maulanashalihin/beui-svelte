<script lang="ts" module>
	import type { AgentCodeToken } from './agent-code';

	export interface AgentCodeLineProps {
		/** The line's plain text. */
		code: string;
		/** Highlight tokens for the line, when a highlighter produced them. */
		tokens?: AgentCodeToken[];
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	let { code, tokens, class: className }: AgentCodeLineProps = $props();

	// While code streams, the tokens can lag a few characters behind the line.
	// Keep the coloured part and show the new characters plain after it: the
	// text is always current, and nothing already coloured flashes back to plain.
	const tokenText = $derived(tokens?.map((token) => token.content).join('') ?? '');
	const usable = $derived(tokens && code.startsWith(tokenText) ? tokens : undefined);
	const rest = $derived(usable ? code.slice(tokenText.length) : '');
</script>

<span class={className}>
	{#if usable}
		{#each usable as token, index (index)}
			<span
				style="--agent-code-light: {token.light ??
					'currentColor'}; --agent-code-dark: {token.dark ??
					token.light ??
					'currentColor'};"
				class="text-[var(--agent-code-light)] dark:text-[var(--agent-code-dark)]"
			>
				{token.content}
			</span>
		{/each}
	{:else}{code}{/if}{rest}
</span>
