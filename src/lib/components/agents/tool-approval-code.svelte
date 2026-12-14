<script lang="ts" module>
	import type { AgentCodeLanguage } from './agent-code.svelte';

	export type { AgentCodeLanguage };

	export interface ToolApprovalCodeProps {
		/** Source text to show, wrapped rather than scrolled. */
		code: string;
		/** Language used for syntax highlighting. Default: "bash" */
		language?: AgentCodeLanguage;
		/** Classes merged onto the code block. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../utils';
	import AgentCode from './agent-code.svelte';

	let { code, language = 'bash', class: className }: ToolApprovalCodeProps = $props();
</script>

<AgentCode
	{code}
	{language}
	class={cn(
		// Parameter values sit in a narrow grid column with nowhere to scroll
		// on touch, so they wrap instead of clipping (as ToolResultOutput does).
		'whitespace-pre-wrap break-words rounded-lg border border-border/50 bg-muted/30 px-2.5 py-2',
		className
	)}
/>
