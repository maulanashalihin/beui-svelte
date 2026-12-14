/**
 * Portability gate (see README "Kontrak portabilitas").
 *
 * Shipped files — everything under src/lib/components plus the shared
 * src/lib modules they import — must work in any Svelte 5 project, not only
 * in this SvelteKit playground. Fails when a shipped file:
 *   - imports from `$app/...`, `$env/...`, or a `$lib/...` alias
 *   - reads `import.meta.env`
 *   - is a `.svelte` file the compiler cannot compile standalone
 *
 * Run: `bun run check:portable`
 */
import { compile } from 'svelte/compiler';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const shippedRoots = [
	'src/lib/components',
	'src/lib/ease.ts',
	'src/lib/utils.ts',
	'src/lib/easing.ts',
	'src/lib/portal.ts',
	'src/lib/theme.css',
	'src/lib/hooks'
];

const forbidden = [
	{ pattern: /from\s+['"]\$app\//, label: "imports '$app/...' (SvelteKit-only)" },
	{ pattern: /from\s+['"]\$env\//, label: "imports '$env/...' (SvelteKit-only)" },
	{ pattern: /from\s+['"]\$lib\//, label: "imports '$lib/...' (use relative imports in shipped files)" },
	{ pattern: /import\.meta\.env/, label: 'reads import.meta.env (build-tool specific)' }
];

function collect(entry) {
	const full = path.join(root, entry);
	if (!existsSync(full)) return [];
	if (statSync(full).isFile()) return [full];
	const out = [];
	for (const name of readdirSync(full)) {
		out.push(...collect(path.join(entry, name)));
	}
	return out;
}

const files = shippedRoots.flatMap(collect).sort();
const failures = [];

for (const file of files) {
	const rel = path.relative(root, file);
	const source = readFileSync(file, 'utf8');

	for (const { pattern, label } of forbidden) {
		if (pattern.test(source)) failures.push(`${rel}: ${label}`);
	}

	if (file.endsWith('.svelte')) {
		try {
			compile(source, { filename: file });
		} catch (error) {
			failures.push(`${rel}: does not compile standalone — ${error.message.split('\n')[0]}`);
		}
	}
}

if (failures.length > 0) {
	console.error(`check-portable: ${failures.length} violation(s)`);
	for (const failure of failures) console.error(`  ${failure}`);
	process.exit(1);
}

console.log(`check-portable: ${files.length} shipped files OK (no Kit-only imports, all .svelte compile standalone)`);
