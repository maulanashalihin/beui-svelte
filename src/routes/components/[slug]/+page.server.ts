import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createHighlighter } from 'shiki';
import type { Highlighter } from 'shiki';
import {
	catalogInfo,
	entries as allEntries,
	findEntry,
	readSourceForSlug,
	resolveComponentDeps
} from './_shared';

export function entries() {
	return allEntries.map((e) => ({ slug: e.slug }));
}

// Syntax highlighting for the source viewer. The highlighter is created once
// per server process and rendered HTML is cached per file path; any failure
// falls back to escaped plain text so a page never breaks over coloring.
const SHIKI_THEME = 'one-dark-pro' as const;
let highlighterPromise: Promise<Highlighter> | null = null;
const htmlCache = new Map<string, string>();

function escapeHtml(code: string): string {
	return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function cacheKey(filePath: string, code: string): string {
	let hash = 5381;
	for (let i = 0; i < code.length; i++) hash = ((hash * 33) ^ code.charCodeAt(i)) >>> 0;
	return `${filePath}:${code.length}:${hash.toString(36)}`;
}

async function highlightToHtml(filePath: string, code: string): Promise<string> {
	const key = cacheKey(filePath, code);
	const cached = htmlCache.get(key);
	if (cached) return cached;
	try {
		highlighterPromise ??= createHighlighter({
			themes: [SHIKI_THEME],
			langs: ['svelte', 'typescript']
		});
		const highlighter = await highlighterPromise;
		const lang = filePath.endsWith('.svelte') ? 'svelte' : 'typescript';
		const html = highlighter.codeToHtml(code, { lang, theme: SHIKI_THEME });
		htmlCache.set(key, html);
		return html;
	} catch {
		highlighterPromise = null;
		return `<pre><code>${escapeHtml(code)}</code></pre>`;
	}
}

export const load: PageServerLoad = async ({ params }) => {
	const entry = findEntry(params.slug);
	if (!entry) error(404, `Unknown component: ${params.slug}`);
	const siblings = allEntries.filter((e) => e.collection === entry.collection);
	const index = siblings.findIndex((e) => e.slug === entry.slug);
	const { libraries, shared } = catalogInfo(entry.slug);
	const allFiles = resolveComponentDeps(readSourceForSlug(entry.slug, entry), shared);
	const files = await Promise.all(
		allFiles.map(async (file) => ({
			...file,
			html: await highlightToHtml(file.path, file.content)
		}))
	);
	return {
		entry,
		files,
		libraries,
		shared,
		prev: index > 0 ? siblings[index - 1] : null,
		next: index < siblings.length - 1 ? siblings[index + 1] : null,
		related: siblings.filter((e) => e.slug !== entry.slug).slice(0, 12)
	};
};
