<script lang="ts" module>
	import type { AgentCodeLanguage, AgentCodeToken, AgentCodeTokenLines } from './agent-code';

	export type { AgentCodeLanguage, AgentCodeToken, AgentCodeTokenLines };

	export interface AgentCodeProps {
		/** The source code to show. */
		code: string;
		/** Language for syntax highlighting. Default: "bash" */
		language?: AgentCodeLanguage;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { useAgentCodeTokens } from './agent-code';
	import AgentCodeLine from './agent-code-line.svelte';
	import { cn } from '../../utils';

	let { code, language = 'bash', class: className }: AgentCodeProps = $props();

	const tokens = $derived(useAgentCodeTokens(code, language));
	const lines = $derived.by(() => {
		let offset = 0;
		return code.split('\n').map((content) => {
			const line = { content, offset };
			offset += content.length + 1;
			return line;
		});
	});
</script>

<pre
	class={cn(
		'm-0 overflow-x-auto font-mono text-xs leading-5 whitespace-pre text-foreground/85',
		className
	)}
><code>{#each lines as line, index (line.offset)}<AgentCodeLine
				code={line.content}
				tokens={tokens?.[index]}
			/>{#if index < lines.length - 1}{'\n'}{/if}{/each}</code></pre>
