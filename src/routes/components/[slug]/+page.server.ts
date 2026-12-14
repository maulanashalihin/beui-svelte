import { error } from '@sveltejs/kit';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { PageServerLoad } from './$types';
import directory from '$lib/component-directory.json';

type DirEntry = {
	slug: string;
	collection: string;
	title: string;
	category: string;
	src: string;
	srcIsDir: boolean;
	demo: string | null;
	demoLabel: string | null;
};

type CatalogComponent = {
	slug: string;
	libraries?: string[];
	shared?: Array<{ path: string }>;
};

const entries = directory as DirEntry[];

function readSource(entry: DirEntry): Array<{ path: string; content: string }> {
	const root = process.cwd();
	const files: Array<{ path: string; content: string }> = [];
	const push = (rel: string) => {
		const full = path.join(root, 'src', rel);
		if (!existsSync(full) || !statSync(full).isFile()) return;
		if (!/\.(svelte|ts)$/.test(rel)) return;
		files.push({ path: rel, content: readFileSync(full, 'utf8') });
	};
	if (entry.srcIsDir) {
		const walk = (dir: string) => {
			for (const name of readdirSync(dir).sort()) {
				const full = path.join(dir, name);
				if (statSync(full).isDirectory()) walk(full);
				else push(path.relative(path.join(root, 'src'), full));
			}
		};
		walk(path.join(root, 'src', entry.src));
	} else {
		push(entry.src);
	}
	return files;
}

function catalogInfo(slug: string): { libraries: string[]; shared: string[] } {
	try {
		const catalog = JSON.parse(
			readFileSync(path.join(process.cwd(), 'catalog.json'), 'utf8')
		) as { components: CatalogComponent[] };
		const found = catalog.components.find((c) => c.slug === slug);
		return {
			libraries: found?.libraries ?? [],
			shared: (found?.shared ?? []).map((f) => f.path)
		};
	} catch {
		return { libraries: [], shared: [] };
	}
}

export const load: PageServerLoad = ({ params }) => {
	const entry = entries.find((e) => e.slug === params.slug);
	if (!entry) error(404, `Unknown component: ${params.slug}`);
	const siblings = entries.filter((e) => e.collection === entry.collection);
	const index = siblings.findIndex((e) => e.slug === entry.slug);
	const { libraries, shared } = catalogInfo(entry.slug);
	return {
		entry,
		files: readSource(entry),
		libraries,
		shared,
		prev: index > 0 ? siblings[index - 1] : null,
		next: index < siblings.length - 1 ? siblings[index + 1] : null,
		related: siblings.filter((e) => e.slug !== entry.slug).slice(0, 12)
	};
};
