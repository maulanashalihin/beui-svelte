import type { Snippet } from 'svelte';
import type { AgentActivityMessages } from './messages';

export type AgentActivityStatus = 'working' | 'complete';
export type AgentStepStatus = 'pending' | 'active' | 'complete';

export interface AgentActivityStep {
	id: string;
	type: 'step';
	label: string | Snippet;
	status?: AgentStepStatus;
	meta?: string | Snippet;
}

export interface AgentActivityText {
	id: string;
	type: 'text';
	content: string | Snippet;
}

export interface AgentSearchResult {
	id: string;
	title: string | Snippet;
	domain?: string | Snippet;
	url?: string;
	icon?: Snippet;
}

export interface AgentActivitySearch {
	id: string;
	type: 'search';
	query: string | Snippet;
	results?: AgentSearchResult[];
	moreCount?: number;
}

export interface AgentActivityTool {
	id: string;
	type: 'tool';
	action: 'read' | 'edit' | 'run' | (string & {});
	target: string | Snippet;
	additions?: number;
	deletions?: number;
}

export type AgentTraceKind = 'thinking' | 'message' | 'write' | 'run' | 'read' | (string & {});

export interface AgentActivityTrace {
	id: string;
	type: 'trace';
	kind: AgentTraceKind;
	label: string | Snippet;
	detail?: string | Snippet;
	icon?: Snippet;
}

export type AgentActivityItem =
	| AgentActivityStep
	| AgentActivityText
	| AgentActivitySearch
	| AgentActivityTool
	| AgentActivityTrace;

export type AgentActivityContentType = AgentActivityItem['type'] | 'mixed';

export interface AgentActivityProps {
	/** Chronological activity entries. Append or update items as events stream. */
	items: AgentActivityItem[];
	/** Expected activity kind before the first streamed item arrives. */
	contentType?: AgentActivityContentType;
	/** Current run phase. Active runs always stay expanded. Default: "working" */
	status?: AgentActivityStatus;
	/** Elapsed run time, in seconds. Used by the step-only summary. Default: 0 */
	duration?: number;
	/** Controlled expanded state used after the run completes (`bind:open`). */
	open?: boolean;
	/** Initial expanded state used after the run completes. Default: false */
	defaultOpen?: boolean;
	/** Called when the completed activity disclosure changes state. */
	onOpenChange?: (open: boolean) => void;
	/** Collapse the disclosure when status changes from working to complete. Default: true */
	collapseOnComplete?: boolean;
	/** Optional label shown while the run is active. */
	activeLabel?: string | Snippet;
	/** Optional completed summary. Derived from the item types by default. */
	summary?: string | Snippet;
	/** Optional renderer for the contents of the active status row. */
	renderWorkingStatus?: Snippet<[{ label: string | Snippet; duration: number }]>;
	/** Optional renderer for the contents before the built-in disclosure chevron. */
	renderCompletedStatus?: Snippet<[{ summary: string | Snippet; duration: number }]>;
	/** Maximum visible activity height before the stream begins gliding. Default: 208 */
	maxHeight?: number;
	/** Override any built-in string. Pick `One`/`Other` keys by count; `{count}`, `{duration}`, `{seconds}` and `{minutes}` fill the matching messages. */
	labels?: Partial<AgentActivityMessages>;
	/** Classes merged onto the root element. */
	class?: string;
	/** Classes merged onto the list of activity items. */
	contentClass?: string;
}
