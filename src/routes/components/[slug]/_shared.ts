import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

// Minimal POSIX path helpers for the forward-slash relative paths used below
// (node:path/posix types are not available in this tsconfig).
function posixDirname(p: string): string {
	const i = p.lastIndexOf('/');
	return i >= 0 ? p.slice(0, i) : '.';
}
function posixNormalize(p: string): string {
	const out: string[] = [];
	for (const part of p.split('/')) {
		if (part === '' || part === '.') continue;
		if (part === '..') {
			if (out.length > 0 && out[out.length - 1] !== '..') out.pop();
			else out.push('..');
		} else {
			out.push(part);
		}
	}
	return out.join('/') || '.';
}
function posixJoin(...segs: string[]): string {
	return posixNormalize(segs.filter(Boolean).join('/'));
}
import directory from '$lib/component-directory.json';

export type DirEntry = {
	slug: string;
	collection: string;
	title: string;
	category: string;
	src: string;
	srcIsDir: boolean;
	demo: string | null;
	demoLabel: string | null;
};

export type SourceFile = { path: string; content: string };

type CatalogComponent = {
	slug: string;
	libraries?: string[];
	files?: Array<{ path: string }>;
	shared?: Array<{ path: string }>;
};

export const entries = directory as DirEntry[];

export function findEntry(slug: string): DirEntry | undefined {
	return entries.find((e) => e.slug === slug);
}

export function readLibFile(rel: string): string | null {
	const full = path.join(process.cwd(), 'src', rel);
	if (!existsSync(full) || !statSync(full).isFile()) return null;
	return readFileSync(full, 'utf8');
}

export function readSource(entry: DirEntry): SourceFile[] {
	const root = process.cwd();
	const files: SourceFile[] = [];
	const push = (rel: string) => {
		const content = readLibFile(rel);
		if (content === null || !/\.(svelte|ts)$/.test(rel)) return;
		files.push({ path: rel, content });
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

// Catalog libraries are scraped from source text and a few components end up
// with junk entries (markup fragments). Keep only plausible package names.
function sanitizeLibraries(libraries: string[]): string[] {
	const valid = libraries.filter(
		(name) =>
			name.length <= 100 &&
			/^@?[a-z0-9][a-z0-9@/_.\-]*$/i.test(name) &&
			!name.includes('..')
	);
	return [...new Set(valid)];
}

function loadCatalogComponent(slug: string): CatalogComponent | undefined {
	try {
		const catalog = JSON.parse(
			readFileSync(path.join(process.cwd(), 'catalog.json'), 'utf8')
		) as { components: CatalogComponent[] };
		return catalog.components.find((c) => c.slug === slug);
	} catch {
		return undefined;
	}
}

/** The catalog's `generatedFrom` stamp (e.g. `beui-svelte@0.1.0+abc1234`) —
 *  the exact repo revision the embedded file contents were built from. */
export function catalogGeneratedFrom(): string | null {
	try {
		const catalog = JSON.parse(
			readFileSync(path.join(process.cwd(), 'catalog.json'), 'utf8')
		) as { generatedFrom?: string };
		return catalog.generatedFrom ?? null;
	} catch {
		return null;
	}
}

export function catalogInfo(slug: string): { libraries: string[]; shared: string[] } {
	const found = loadCatalogComponent(slug);
	return {
		libraries: sanitizeLibraries(found?.libraries ?? []),
		shared: (found?.shared ?? []).map((f) => f.path)
	};
}

// The catalog's per-component file list is authoritative. Directory entries
// only carry a best-effort src path (a whole folder for multi-file groups),
// and walking that folder can pull in hundreds of unrelated files — so read
// the catalog list first and fall back to the walk only when it is missing.
export function readSourceForSlug(slug: string, entry: DirEntry): SourceFile[] {
	const found = loadCatalogComponent(slug);
	if (found && found.files && found.files.length > 0) {
		const files: SourceFile[] = [];
		for (const f of found.files) {
			if (!/\.(svelte|ts)$/.test(f.path)) continue;
			const content = readLibFile(f.path);
			if (content !== null) files.push({ path: f.path, content });
		}
		if (files.length > 0) return files;
	}
	return readSource(entry);
}

function withoutExtension(p: string): string {
	return p
		.replace(/\.svelte\.ts$/, '')
		.replace(/\.(svelte|ts|js)$/, '')
		.replace(/\/index$/, '');
}

// Single-file components often import sibling component files (for example
// citation-stack imports ./citation-favicon.svelte). Those files are not in
// the catalog's file list, so follow relative imports transitively and add
// every reachable component file. Shared lib files are already listed via
// the catalog, so they are skipped here.
export function resolveComponentDeps(
	initial: SourceFile[],
	sharedPaths: Iterable<string>
): SourceFile[] {
	const sharedNoExt = new Set([...sharedPaths].map(withoutExtension));
	const seen = new Set(initial.map((f) => f.path));
	const out: SourceFile[] = [...initial];
	const queue: SourceFile[] = [...initial];
	const importRe = /(?:from\s+|import\s+)['"]([^'"]+)['"]/g;

	while (queue.length > 0) {
		const current = queue.shift()!;
		const dir = posixDirname(current.path);
		for (const match of current.content.matchAll(importRe)) {
			const spec = match[1];
			let base: string | null = null;
			if (spec.startsWith('$lib/')) {
				base = posixJoin('lib', spec.slice(5));
			} else if (spec.startsWith('.')) {
				base = posixNormalize(posixJoin(dir, spec));
			}
			if (!base || sharedNoExt.has(withoutExtension(base))) continue;
			const candidates = [
				base,
				`${base}.svelte`,
				`${base}.ts`,
				`${base}.svelte.ts`,
				`${base}.js`,
				`${base}/index.svelte`,
				`${base}/index.ts`,
				`${base}/index.svelte.ts`
			];
			for (const rel of candidates) {
				if (!rel.startsWith('lib/components/') || seen.has(rel)) continue;
				if (!/\.(svelte|ts)$/.test(rel)) continue;
				const content = readLibFile(rel);
				if (content === null) continue;
				seen.add(rel);
				const file = { path: rel, content };
				out.push(file);
				queue.push(file);
				break;
			}
		}
	}
	return out;
}
