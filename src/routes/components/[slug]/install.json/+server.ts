import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	catalogInfo,
	entries as allEntries,
	findEntry,
	readLibFile,
	readSourceForSlug,
	resolveComponentDeps
} from '../_shared';

export const prerender = true;

export function entries() {
	return allEntries.map((e) => ({ slug: e.slug }));
}

const RAW_BASE = 'https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main/src';
const REPO = 'https://github.com/maulanashalihin/beui-svelte';

/**
 * Machine-readable install manifest for one component: every file to copy
 * (including sibling component files it imports), shared dependencies with
 * content, npm libraries, and the theme CSS. AI agents and tooling can fetch
 * this single URL instead of a human copying files by hand.
 */
export const GET: RequestHandler = ({ params }) => {
	const entry = findEntry(params.slug);
	if (!entry) error(404, `Unknown component: ${params.slug}`);
	const { libraries, shared } = catalogInfo(entry.slug);
	const files = resolveComponentDeps(readSourceForSlug(entry.slug, entry), shared);
	const toFile = (rel: string, content: string | null) => ({
		path: `src/${rel}`,
		raw: `${RAW_BASE}/${rel}`,
		content
	});
	return json({
		name: entry.slug,
		title: entry.title,
		collection: entry.collection,
		page: `/components/${entry.slug}`,
		source: `${REPO}/${entry.srcIsDir ? 'tree' : 'blob'}/main/src/${entry.src}`,
		requires: {
			svelte: '^5.0.0',
			tailwindcss: '^4.0.0',
			typescript: true
		},
		theme: {
			...toFile('lib/theme.css', readLibFile('lib/theme.css')),
			note: 'Merge the :root / .dark tokens into the project global CSS once (after the Tailwind import); keep existing styles.'
		},
		files: files.map((f) => toFile(f.path, f.content)),
		sharedFiles: shared.map((rel) => toFile(rel, readLibFile(rel))),
		dependencies: libraries
	});
};
