/**
 * Minimal Node typings for the playground-only server load in
 * routes/components/[slug] (reads shipped source files to display them).
 * Deliberately NOT @types/node: its global `setTimeout` override breaks
 * browser-typed playground code elsewhere in the repo.
 */
declare module 'node:fs' {
	export function existsSync(p: string): boolean;
	export function readFileSync(p: string, encoding: 'utf8'): string;
	export function readdirSync(p: string): string[];
	export function statSync(p: string): { isFile(): boolean; isDirectory(): boolean };
}

declare module 'node:path' {
	const path: {
		join(...parts: string[]): string;
		relative(from: string, to: string): string;
		dirname(p: string): string;
	};
	export default path;
}

declare const process: { cwd(): string };
