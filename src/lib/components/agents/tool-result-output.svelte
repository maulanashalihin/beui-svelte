<script lang="ts" module>
	import type { AgentCodeLanguage } from './agent-code';

	export type { AgentCodeLanguage };

	export interface ToolResultOutputProps {
		/** The tool output text. */
		children?: string;
		/** The tool output text (alias for `children`). */
		code?: string;
		/** Syntax highlighting language for the output. Default: "bash" */
		language?: AgentCodeLanguage;
		/** Classes merged onto the code element. */
		class?: string;
	}
</script>

<script lang="ts">
	import AgentCode from './agent-code.svelte';
	import { cn } from '../../utils';

	let {
		children,
		code,
		language = 'bash',
		class: className
	}: ToolResultOutputProps = $props();

	const text = $derived(code ?? children ?? '');
</script>

<AgentCode
	code={text}
	{language}
	class={cn('text-foreground/80 whitespace-pre-wrap break-words', className)}
/>
