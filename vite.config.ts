import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			// Kit 3 removed the `$lib` alias by default; playground code uses it.
			// Shipped components never import `$lib` (see README portability contract).
			alias: { $lib: 'src/lib' },
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Fully static output (public pages prerendered) for Cloudflare Pages;
			// 200.html is the SPA fallback for the internal playground routes.
			adapter: adapter({ fallback: '200.html' }),
			prerender: {
				// A few live previews link to legacy paths (e.g. /components/motion
				// inside the not-found demo). Warn and skip instead of failing.
				handleHttpError: ({ status, path }) => {
					if (status === 404) {
						console.warn(`prerender: skipping dead link ${path} (404)`);
						return;
					}
					throw new Error(`prerender failed: ${status} ${path}`);
				},
				// Some demo previews link to #anchors that don't exist on the
				// target page; warn and continue instead of failing the build.
				handleMissingId: ({ path, id }) => {
					console.warn(`prerender: skipping missing id #${id} on ${path}`);
				}
			}
		})
	]
});
