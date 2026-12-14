/**
 * Generate catalog.json: every shipped component with its source files
 * embedded, mirroring beUI Native's manifest shape (lib/native/catalog.json
 * in the React repo). The Phase 4 sync script in be-ui reads this to expose
 * /svelte/r/* endpoints and /svelte/[slug] pages.
 *
 *   bun scripts/manifest.ts
 *
 * Grouping: a top-level file is its own component; a folder is one component
 * (all files inside). Shared = src/lib files outside components/ that the
 * component's files import transitively (relative imports only).
 * Libraries are inferred from bare import specifiers.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dir, '..');
const LIB = path.join(ROOT, 'src/lib');
const COMPONENTS = path.join(LIB, 'components');

function walk(dir: string): string[] {
	const out: string[] = [];
	for (const name of readdirSync(dir)) {
		const full = path.join(dir, name);
		if (statSync(full).isDirectory()) out.push(...walk(full));
		else out.push(full);
	}
	return out;
}

function rel(file: string) {
	return path.relative(ROOT, file);
}

function resolveImport(fromFile: string, spec: string): string | null {
	const base = path.resolve(path.dirname(fromFile), spec);
	const candidates = [
		base,
		`${base}.ts`,
		`${base}.svelte.ts`,
		`${base}.svelte`,
		path.join(base, 'index.ts'),
		path.join(base, 'index.svelte.ts')
	];
	// `.svelte` specifiers in this repo omit the trailing `.ts` for rune modules
	// (e.g. './use-x.svelte' -> use-x.svelte.ts) — covered above.
	for (const c of candidates) {
		if (existsSync(c) && statSync(c).isFile()) return c;
	}
	return null;
}

const IMPORT_RE = /(?:from|import)\s*['"]([^'"]+)['"]/g;

function depsOf(file: string) {
	const source = readFileSync(file, 'utf8');
	const rels: string[] = [];
	const libs = new Set<string>();
	for (const match of source.matchAll(IMPORT_RE)) {
		const spec = match[1];
		if (spec.startsWith('.')) {
			const target = resolveImport(file, spec);
			if (target) rels.push(target);
		} else if (!spec.startsWith('$lib') && !spec.startsWith('svelte')) {
			libs.add(spec.replace(/\/.*$/, (m) => (spec.startsWith('@') ? m : '')));
		}
	}
	return { rels, libs };
}

function closure(files: string[]) {
	const seen = new Set<string>();
	const libs = new Set<string>();
	const queue = [...files];
	while (queue.length) {
		const file = queue.pop()!;
		if (seen.has(file)) continue;
		seen.add(file);
		const { rels, libs: fileLibs } = depsOf(file);
		for (const l of fileLibs) libs.add(l);
		for (const r of rels) {
			if (r.startsWith(LIB) && !seen.has(r)) queue.push(r);
		}
	}
	return { seen, libs };
}

function toFileEntry(file: string) {
	return { path: rel(file).replace('src/', ''), content: readFileSync(file, 'utf8') };
}

const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
	version: string;
};
let sha = 'unknown';
try {
	sha = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
} catch {
	// not a git checkout
}

const componentDirs = readdirSync(COMPONENTS).filter((name) =>
	statSync(path.join(COMPONENTS, name)).isDirectory()
);

const components: Record<string, unknown>[] = [];
for (const category of componentDirs) {
	const categoryDir = path.join(COMPONENTS, category);
	const entries = readdirSync(categoryDir);
	const groups = new Map<string, string[]>();
	for (const entry of entries) {
		const full = path.join(categoryDir, entry);
		if (statSync(full).isDirectory()) {
			groups.set(entry, walk(full).filter((f) => f.endsWith('.svelte') || f.endsWith('.ts')));
		} else if (entry.endsWith('.svelte') || entry.endsWith('.ts')) {
			const slug = entry.replace(/\.(svelte\.ts|svelte|ts)$/, '');
			groups.set(slug, [full]);
		}
	}
	for (const [slug, files] of [...groups.entries()].sort()) {
		const { seen, libs } = closure(files);
		const own = files.filter((f) => seen.has(f));
		const shared = [...seen].filter(
			(f) => !f.startsWith(COMPONENTS) && f !== files[0]
		);
		// Shared must exclude the component's own files already counted.
		const sharedOnly = [...seen].filter(
			(f) => !f.startsWith(COMPONENTS) && !own.includes(f)
		);
		void shared;
		components.push({
			slug,
			title: slug.replace(/(^|-)(\w)/g, (_, __, c: string) => (c as string).toUpperCase()).replace(/-/g, ' '),
			category,
			libraries: [...libs].sort(),
			files: own.map(toFileEntry),
			shared: sharedOnly.map(toFileEntry)
		});
	}
}

// Sound install slugs map to individual lib/sounds files.
const soundsDir = path.join(LIB, 'sounds');
if (existsSync(soundsDir)) {
	for (const file of readdirSync(soundsDir).filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'engine.ts')) {
		const base = file.replace(/\.ts$/, '');
		const { seen, libs } = closure([path.join(soundsDir, file)]);
		const shared = [...seen].filter((f) => f !== path.join(soundsDir, file));
		components.push({
			slug: `${base}-sound`,
			title: base.replace(/^\w/, (c) => c.toUpperCase()),
			category: 'sounds',
			libraries: [...libs].sort(),
			files: [toFileEntry(path.join(soundsDir, file))],
			shared: shared.map(toFileEntry)
		});
	}
}

// Install-slug aliases: React registry splits some pages into per-install
// slugs whose files live under a shared folder/file here. Each entry lists
// the shipped files (relative to src/lib) that install slug carries.
const INSTALL_ALIASES: Record<string, string[]> = {
	'button-base': ['components/motion/button/button-base.svelte', 'components/motion/button/button-link.svelte'],
	'button-metallic': ['components/motion/button/metallic-button.svelte'],
	'button-magnetic': ['components/motion/button/magnetic-button.svelte', 'components/motion/magnetic.svelte'],
	'button-stateful': ['components/motion/button/stateful-button.svelte'],
	'expandable-control': ['components/motion/expandable-button.svelte', 'components/motion/expandable-chip.svelte'],
	radio: ['components/motion/radio-group.svelte', 'components/motion/radio-group-item.svelte'],
	'action-swap-roll': [
		'components/motion/action-swap/action-swap-button.svelte',
		'components/motion/action-swap/action-swap-text.svelte',
		'components/motion/action-swap/action-swap-icon.svelte',
		'components/motion/action-swap/action-swap-roll-button.svelte',
		'components/motion/action-swap/action-swap-roll-text.svelte',
		'components/motion/action-swap/action-swap-roll-icon.svelte',
		'components/motion/action-swap/types.ts'
	],
	'action-swap-blur': [
		'components/motion/action-swap/action-swap-button.svelte',
		'components/motion/action-swap/action-swap-text.svelte',
		'components/motion/action-swap/action-swap-icon.svelte',
		'components/motion/action-swap/types.ts'
	],
	'action-swap-cascade': [
		'components/motion/action-swap/action-swap-button.svelte',
		'components/motion/action-swap/action-swap-text.svelte',
		'components/motion/action-swap/action-swap-icon.svelte',
		'components/motion/action-swap/types.ts'
	],
	'table-editable': ['components/motion/table/index.svelte'],
	'table-async': ['components/motion/table/index.svelte'],
	'sound-kit': ['sounds/index.ts', 'sound-provider.svelte', 'hooks/use-sound.svelte.ts'],
	'reasoning-text': ['components/agents/loading-states/reasoning-text.svelte'],
	'thinking-shimmer': ['components/agents/loading-states/thinking-shimmer.svelte'],
	'agent-progress': ['components/agents/loading-states/agent-progress.svelte'],
	'not-found-glitch': ['components/motion/not-found/glitch.svelte'],
	'not-found-magnetic': ['components/motion/not-found/magnetic.svelte'],
	'not-found-spotlight': ['components/motion/not-found/spotlight.svelte'],
	'not-found-stacked': ['components/motion/not-found/stacked.svelte'],
	'not-found-terminal': ['components/motion/not-found/terminal.svelte']
};

for (const [slug, relFiles] of Object.entries(INSTALL_ALIASES)) {
	const files = relFiles.map((r) => path.join(LIB, r)).filter((f) => existsSync(f));
	if (!files.length) continue;
	const { seen, libs } = closure(files);
	const shared = [...seen].filter((f) => !files.includes(f));
	components.push({
		slug,
		title: slug.replace(/(^|-)(\w)/g, (_, __, c: string) => (c as string).toUpperCase()).replace(/-/g, ' '),
		category: 'motion',
		libraries: [...libs].sort(),
		files: files.map(toFileEntry),
		shared: shared.map(toFileEntry)
	});
}

const catalog = {
	generatedFrom: `beui-svelte@${pkg.version}+${sha}`,
	name: 'beUI Svelte',
	version: pkg.version,
	repository: 'https://github.com/maulanashalihin/beui-svelte',
	components: components.sort((a, b) => String(a.slug).localeCompare(String(b.slug)))
};

writeFileSync(path.join(ROOT, 'catalog.json'), JSON.stringify(catalog, null, 2));
console.log(
	`manifest: ${components.length} components -> catalog.json (${Math.round(readFileSync(path.join(ROOT, 'catalog.json'), 'utf8').length / 1024)} KB)`
);
