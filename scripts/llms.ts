// Generates static/llms.txt — the agent-readable index of this site.
// Run after src/lib/component-directory.json changes: bun scripts/llms.ts
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

type Entry = { slug: string; collection: string; title: string };

const root = process.cwd();
const entries = JSON.parse(
	readFileSync(path.join(root, 'src/lib/component-directory.json'), 'utf8')
) as Entry[];

const RAW = 'https://raw.githubusercontent.com/maulanashalihin/beui-svelte/main';

const COLLECTIONS: Array<{ id: string; label: string }> = [
	{ id: 'components', label: 'Components' },
	{ id: 'blocks', label: 'Blocks' },
	{ id: 'charts', label: 'Charts' },
	{ id: 'micro', label: 'Micro-interactions' },
	{ id: 'agents', label: 'AI agents' },
	{ id: 'sounds', label: 'Sounds' }
];

const POPULAR: Array<[string, string]> = [
	['button-base', 'Button'],
	['prompt-input', 'Prompt input (AI chat)'],
	['morphing-modal', 'Morphing modal / dialog'],
	['command-palette', 'Command palette'],
	['dropdown-menu', 'Dropdown menu'],
	['table', 'Table'],
	['tabs', 'Tabs'],
	['theme-toggle', 'Theme toggle (dark mode)'],
	['swap', 'Token swap block'],
	['line-chart', 'Line chart'],
	['sparkline', 'Sparkline'],
	['animated-sidebar', 'Animated sidebar'],
	['tooltip', 'Tooltip'],
	['press-sound', 'Press sound']
];

const byCollection = (id: string) => entries.filter((e) => e.collection === id);

const lines: string[] = [
	'# beUI Svelte',
	'',
	'> Animated Svelte 5 components — springs, gestures, charts, agent/chat UI, and synthesized interface sounds. Distribution is copy-paste source (not an npm runtime): copy a component\'s `.svelte` files plus the shared `src/lib` files it imports, and the code is yours to change.',
	'',
	`This file indexes ${entries.length} component pages on this site. Each page has a live preview, full source, and a one-click install prompt for AI agents.`,
	'',
	'## For AI agents: install workflow',
	'',
	'If a user asks you to add a beUI Svelte component to their project, do this yourself — fetch files over HTTP, do not ask the user to paste code. Install only the components the current task actually requires — choose them yourself from the user goal/design via the picker/index below; do not wait for the user to name slugs, and do not install beyond the needs of the task. This index is for discovery, not a bulk install list, and never clone the repo or copy the whole library:',
	'',
	`1. Read the agent skill and follow it: ${RAW}/skills/beui-svelte/SKILL.md`,
	'2. Verify the project: Svelte >= 5 (runes), TypeScript, Tailwind CSS v4 (`@import "tailwindcss"`). If any is missing, set it up first; do not shim around it.',
	`3. Theme (once per project): append the ENTIRE ${RAW}/src/lib/theme.css to the project global CSS immediately after the Tailwind import (skip if already merged). Do not merge only the :root/.dark tokens — the @custom-variant, @theme color mappings, animations and utilities in that file are required. Keep existing project styles.`,
	'4. For each selected component, fetch its install manifest from this site (same origin as this file): `GET /components/<slug>/install.json`. It returns `generatedFrom` (the exact repo revision its embedded contents were built from), `files[]` (component files incl. sibling imports), `sharedFiles[]` (transitive `src/lib` deps), `dependencies[]` (npm packages), `theme`, and `requires` — with full file contents and raw URLs. Prefer the embedded contents (one fetch per named component normally suffices; use raw URLs — branch `main`, possibly a different revision — only for missing content).',
	'5. Copy only that manifest\'s `files[]` + `sharedFiles[]` (union/dedupe by destination path across selected slugs) to the same relative paths (`src/...`), preserving folder layout — imports are relative, never rewrite them to `$lib/...` aliases. Copy only the shared files the project does not have yet, and nothing beyond the manifest lists. Skip destinations already identical; if a destination differs, surface it instead of silently overwriting, and on fetch failure stop and report what is missing.',
	'6. Install `dependencies` with the project package manager, wire a minimal usage example, then run svelte-check/typecheck and the build. Fix install-caused errors (missing shared file or leaf dep) and report what you changed.',
	'',
	'Human shortcut: every component page has a "Copy prompt for AI agent" button that generates steps 4–6 for that component, ready to paste into Claude Code, Cursor, or similar.',
	'',
	'## Key URLs',
	'',
	`- Repository: https://github.com/maulanashalihin/beui-svelte`,
	`- Agent skill (raw): ${RAW}/skills/beui-svelte/SKILL.md`,
	`- Theme CSS (raw): ${RAW}/src/lib/theme.css`,
	`- Component index (raw JSON, all ${entries.length} entries): ${RAW}/src/lib/component-directory.json`,
	'- Component page: `/components/<slug>` (live preview + source + install prompt)',
	'- Install manifest: `/components/<slug>/install.json` (see workflow above)',
	'- Directory (search/browse): `/directory`',
	'',
	'## Popular entry points',
	''
];

for (const [slug, label] of POPULAR) {
	lines.push(`- [${label}](/components/${slug}) — \`GET /components/${slug}/install.json\``);
}

lines.push('', '## All components by collection', '');

for (const col of COLLECTIONS) {
	const items = byCollection(col.id);
	lines.push(`### ${col.label} (${items.length})`, '');
	lines.push(items.map((e) => `\`${e.slug}\``).join(', '), '');
}

writeFileSync(path.join(root, 'static/llms.txt'), lines.join('\n'));
console.log(`llms.txt: ${entries.length} entries written`);
