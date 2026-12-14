/**
 * Generate src/lib/component-directory.json from catalog.json (run
 * `bun scripts/manifest.ts` first). Powers the /directory search page:
 * every catalog group with a best-effort demo route and its source path.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dir, '..');
const catalogPath = path.join(ROOT, 'catalog.json');
if (!existsSync(catalogPath)) {
	console.error('catalog.json missing — run `bun scripts/manifest.ts` first');
	process.exit(1);
}

type CatalogComponent = {
	slug: string;
	title: string;
	category: string;
	files: Array<{ path: string }>;
};

const DEMO_LABELS: Record<string, string> = {
	'/playground/button': 'Button',
	'/playground/button-variants': 'Button variants',
	'/playground/tooltip': 'Tooltip',
	'/playground/action-swap-roll': 'Action swap roll',
	'/playground/action-buttons': 'Action buttons',
	'/playground/text-and-numbers': 'Text & numbers',
	'/playground/form': 'Form primitives',
	'/playground/sliders': 'Range sliders',
	'/playground/wheel-otp': 'Wheel picker & OTP',
	'/playground/navigation': 'Navigation & disclosure',
	'/playground/layout': 'Layout blocks',
	'/playground/popover-dropdown': 'Popover & dropdown',
	'/playground/dialogs': 'Dialogs',
	'/playground/micro-a': 'Micro-interactions A',
	'/playground/micro-b': 'Micro buttons B',
	'/playground/micro-c': 'Micro buttons C',
	'/playground/micro-d': 'Micro D',
	'/playground/more': 'More components',
	'/playground/stepper-shared': 'Stepper & shared bg',
	'/playground/sounds': 'Sounds',
	'/playground/charts-a': 'Charts A',
	'/playground/charts-b': 'Charts B',
	'/playground/agents-a': 'Agents A',
	'/playground/agents-b': 'Agents B',
	'/playground/casino': 'Casino games',
	'/playground/combobox': 'Combobox, multi-select & breadcrumb',
	'/playground/sidebars': 'Sidebars',
	'/playground/dock-tree': 'Dock, file tree & preview rail',
	'/playground/blocks-a': 'Blocks A',
	'/playground/blocks-b': 'Blocks B',
	'/playground/blocks-c': 'Blocks C',
	'/playground/blocks-d': 'Blocks D',
	'/playground/timeline': 'Timeline',
	'/playground/qr-wave': 'QR code & wave reveal',
	'/playground/pickers': 'Pickers',
	'/playground/table-toast': 'Table & toasts',
	'/playground/motion-big': 'Big motion components',
	'/playground/chips': 'Morphing search chips'
};

const MICRO_A = ['like-button', 'bookmark-button', 'upvote-button', 'copy-button', 'follow-button', 'star-rating', 'add-to-cart'];
const MICRO_B = ['delete-button', 'download-button', 'send-button', 'refresh-button', 'share-button', 'mute-toggle', 'lock-toggle'];
const MICRO_C = ['pin-button', 'clap-button', 'task-check', 'password-reveal', 'resend-button', 'back-to-top'];
const MICRO_D = ['text-morph', 'message-status', 'status-icon', 'poll-vote', 'notification-bell', 'reaction-picker', 'confetti', 'click-burst'];
const AGENTS_A_PREFIX = ['message', 'prompt-input', 'todo-', 'code-block', 'agent-code', 'citation', 'streaming-response', 'image-generation', 'tool-result', 'agent-disclosure', 'clip-resize-frame', 'icon-swap', 'agent-action-button'];
const CHARTS_A = ['sparkline', 'line-chart', 'bar-chart', 'donut-chart', 'status-bar'];

function demoFor(slug: string, category: string, firstPath: string): string | null {
	if (category === 'sounds') return '/playground/sounds';
	if (category === 'charts') {
		return CHARTS_A.includes(slug) || firstPath.startsWith('components/charts/xy')
			? '/playground/charts-a'
			: '/playground/charts-b';
	}
	if (category === 'agents') {
		return AGENTS_A_PREFIX.some((p) => slug.startsWith(p)) ? '/playground/agents-a' : '/playground/agents-b';
	}
	// motion (incl. casino, which lives under motion/)
	if (MICRO_A.includes(slug)) return '/playground/micro-a';
	if (MICRO_B.includes(slug)) return '/playground/micro-b';
	if (MICRO_C.includes(slug)) return '/playground/micro-c';
	if (MICRO_D.includes(slug)) return '/playground/micro-d';
	if (slug === 'morphing-search-chips') return '/playground/chips';
	if (slug.startsWith('crash') || ['mines', 'plinko', 'slide-game'].includes(slug) || slug.startsWith('casino')) return '/playground/casino';
	if (slug === 'button-base' || slug === 'button-link') return '/playground/button';
	if (['button-metallic', 'button-magnetic', 'button-stateful', 'metallic-button', 'magnetic-button', 'stateful-button', 'expanding-arrow-button', 'magnetic'].includes(slug)) return '/playground/button-variants';
	if (slug.startsWith('tooltip')) return '/playground/tooltip';
	if (slug.startsWith('action-swap')) return '/playground/action-swap-roll';
	if (slug === 'hold-action-button' || slug === 'slide-action-button') return '/playground/action-buttons';
	if (['text-reveal', 'text-scramble', 'text-shimmer', 'text-cascade', 'chromatic-text-reveal', 'animated-number', 'number-ticker', 'digit-swap', 'animated-badge'].includes(slug)) return '/playground/text-and-numbers';
	if (['switch', 'checkbox', 'input', 'select'].includes(slug) || slug.startsWith('radio')) return '/playground/form';
	if (slug.startsWith('select-morph') || slug.startsWith('combobox') || slug.startsWith('multi-select') || slug.startsWith('breadcrumb')) return '/playground/combobox';
	if (slug.startsWith('range-slider')) return '/playground/sliders';
	if (slug === 'wheel-picker' || slug === 'otp-input') return '/playground/wheel-otp';
	if (slug.startsWith('tabs') || slug === 'pagination' || slug.startsWith('collapsible') || slug === 'bouncy-accordion' || slug === 'theme-toggle') return '/playground/navigation';
	if (slug.startsWith('card') && slug !== 'card-dealer' && slug !== 'card-folder') return '/playground/layout';
	if (slug.startsWith('alert') || slug.startsWith('avatar') || slug.startsWith('aspect-ratio') || slug === 'marquee' || slug === 'tilt-card') return '/playground/layout';
	if (slug.startsWith('popover') || slug.startsWith('dropdown-menu')) return '/playground/popover-dropdown';
	if (slug.startsWith('context-menu') || slug === 'morphing-modal' || slug.startsWith('center-morph-modal') || slug === 'bottom-sheet' || slug === 'drawer') return '/playground/dialogs';
	if (['expandable-button', 'expandable-chip', 'loader', 'shader-background', 'smooth-scroll', 'parallax'].includes(slug) || slug.startsWith('color-selector') || slug.startsWith('scroll-')) return '/playground/more';
	if (slug.startsWith('liquid') || slug.startsWith('adaptive-stepper') || slug.startsWith('shared-layout') || slug === 'before-after-slider') return '/playground/stepper-shared';
	if (slug.includes('sidebar')) return '/playground/sidebars';
	if (slug.startsWith('dock') || slug === 'file-tree' || slug === 'preview-rail') return '/playground/dock-tree';
	if (['dynamic-island', 'command-palette', 'morphing-search', 'expandable-tabs'].includes(slug) || slug.startsWith('dynamic-island-view') || slug.startsWith('expandable-action-bar') || slug.startsWith('overflow-actions') || slug.startsWith('morphing-tabs')) return '/playground/blocks-a';
	if (['swipe-deck', 'swipeable-list', 'notification-stack', 'infinite-masonry', 'project-folder', 'card-folder'].includes(slug)) return '/playground/blocks-b';
	if (slug.startsWith('swap') || slug.startsWith('wallet') || slug === 'signup-form' || slug === 'feedback-widget' || ['glitch', 'spotlight', 'stacked', 'terminal'].includes(slug) || slug.startsWith('not-found')) return '/playground/blocks-c';
	if (['card-dealer', 'bloom-menu', 'availability-scheduler', 'flight-seat-map', 'file-upload', 'attachment-upload'].includes(slug) || slug.startsWith('knockout') || slug.startsWith('prediction-market')) return '/playground/blocks-d';
	if (slug === 'timeline') return '/playground/timeline';
	if (slug === 'qr-code' || slug === 'wave-reveal') return '/playground/qr-wave';
	if (slug.startsWith('date-range-picker') || slug.startsWith('color-picker') || slug === 'cylinder-carousel' || slug === 'pull-to-refresh') return '/playground/pickers';
	if (slug.startsWith('table') || slug === 'animated-toast-stack') return '/playground/table-toast';
	if (slug.startsWith('bookshelf') || slug.startsWith('arc-picker') || slug.startsWith('sortable') || slug === 'morphing-lightbox' || slug === 'image-viewer') return '/playground/motion-big';
	// Parts & aliases whose demo is the parent component's page
	if (['reasoning-text', 'thinking-shimmer', 'agent-progress'].includes(slug)) return '/playground/agents-b';
	if (slug === 'sound-kit') return '/playground/sounds';
	if (slug === 'button') return '/playground/button';
	if (slug.startsWith('select-')) return '/playground/form';
	if (slug === 'bouncy-accordion-row') return '/playground/navigation';
	if (slug === 'expandable-tabs-button' || slug === 'command-search' || slug === 'use-expandable-action-bar') return '/playground/blocks-a';
	if (slug === 'digit-swap-glyph' || slug === 'number-ticker-digit') return '/playground/text-and-numbers';
	if (slug === 'menu') return '/playground/popover-dropdown';
	if (slug === 'expandable-control') return '/playground/button-variants';
	return null;
}

/**
 * Landing/directory collection for an entry, derived from its demo route:
 * charts/agents/sounds by catalog category, casino/micro/blocks by demo
 * playground group, everything else is a core motion component.
 */
function collectionFor(demo: string | null, category: string): string {
	if (category === 'charts') return 'charts';
	if (category === 'agents') return 'agents';
	if (category === 'sounds') return 'sounds';
	if (demo === '/playground/casino') return 'casino';
	if (demo?.startsWith('/playground/micro')) return 'micro';
	if (demo?.startsWith('/playground/blocks')) return 'blocks';
	return 'components';
}

const catalog = JSON.parse(readFileSync(catalogPath, 'utf8')) as { components: CatalogComponent[] };

const entries = catalog.components
	.map((c) => {
		const first = c.files[0]?.path ?? '';
		// Only treat a shared folder as "the component dir" when it is a
		// dedicated subfolder (lib/components/<cat>/<name>/…). Loose sibling
		// files directly in lib/components/<cat>/ must not swallow the whole category.
		const sameDir =
			c.files.length > 1 &&
			c.files.every((f) => path.dirname(f.path) === path.dirname(first)) &&
			path.dirname(first).split(path.sep).length > 3;
		const src = sameDir ? path.dirname(first) : first;
		const demo = demoFor(c.slug, c.category, first);
		return {
			slug: c.slug,
			collection: collectionFor(demo, c.category),
			title: c.slug
				.split('-')
				.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
				.join(' '),
			category: c.category,
			src,
			srcIsDir: sameDir,
			demo,
			demoLabel: demo ? (DEMO_LABELS[demo] ?? demo) : null
		};
	})
	.sort((a, b) => a.category.localeCompare(b.category) || a.slug.localeCompare(b.slug));

writeFileSync(
	path.join(ROOT, 'src/lib/component-directory.json'),
	JSON.stringify(entries, null, 2) + '\n'
);
console.log(
	`directory: ${entries.length} entries (${entries.filter((e) => e.demo).length} with demo) -> src/lib/component-directory.json`
);
