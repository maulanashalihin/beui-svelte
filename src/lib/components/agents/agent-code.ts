/**
 * Syntax-highlight token types for agent code blocks. Port of beUI React's
 * `components/agents/agent-code.tsx` types.
 *
 * DIVERGENCE: React highlights with shiki. The Svelte port ships without a
 * shiki dependency, so `useAgentCodeTokens` always returns `null` and code
 * renders as plain text (see `AgentCodeLine`). The token shape is kept so a
 * future highlighter can fill it in without changing callers.
 */
export type AgentCodeLanguage = 'bash' | 'diff' | 'json' | 'text' | 'tsx' | 'typescript';

export interface AgentCodeToken {
	content: string;
	offset: number;
	light?: string;
	dark?: string;
}

export type AgentCodeTokenLines = AgentCodeToken[][];

/**
 * Resolves highlighted tokens for `code`. Always `null` in this port: no
 * highlighter is bundled, and highlighting is decoration — the code still
 * renders as plain text.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept for the React-shaped API
export function useAgentCodeTokens(
	code: string,
	language: AgentCodeLanguage
): AgentCodeTokenLines | null {
	void code;
	void language;
	return null;
}
