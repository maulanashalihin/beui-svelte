<script lang="ts">
	const demos = [
		{ href: '/playground/button', title: 'Button', text: 'Base button: variants, sizes, press spring, ripple, sound.' },
		{ href: '/playground/tooltip', title: 'Tooltip', text: 'Grace corridor, warm toolbar timing, keyboard focus, arrow.' },
		{ href: '/playground/action-swap-roll', title: 'Action swap roll', text: 'Label and icon roll between states; width glides on a spring.' },
		{ href: '/playground/button-variants', title: 'Button variants', text: 'Stateful, magnetic, metallic, expanding arrow.' },
		{ href: '/playground/action-buttons', title: 'Hold & slide actions', text: 'Press-and-hold fill, slide-to-confirm.' },
		{ href: '/playground/text-and-numbers', title: 'Text & numbers', text: 'Reveal, scramble, chromatic, tickers, digit swap, badge.' },
		{ href: '/playground/form', title: 'Form primitives', text: 'Switch, checkbox, radio group, select, input.' },
		{ href: '/playground/sliders', title: 'Range sliders', text: 'Stepped, fluid, wave, bubble, ruler, inline — with ticks.' },
		{ href: '/playground/wheel-otp', title: 'Wheel picker & OTP', text: '3D drum picker and passcode slots.' },
		{ href: '/playground/navigation', title: 'Navigation', text: 'Tabs (pill/segment/underline/overflow), pagination, collapsible, theme toggle.' },
		{ href: '/playground/layout', title: 'Layout blocks', text: 'Card, alert, avatar group, aspect ratio, marquee, tilt.' },
		{ href: '/playground/popover-dropdown', title: 'Popover & dropdown', text: 'Gooey + morph popovers, full dropdown menu.' },
		{ href: '/playground/dialogs', title: 'Dialogs', text: 'Context menu, morphing/center modals, bottom sheet, drawer.' },
		{ href: '/playground/micro-a', title: 'Micro-interactions A', text: 'Like, bookmark, upvote, copy, follow, stars, add-to-cart.' },
		{ href: '/playground/micro-b', title: 'Micro buttons B', text: 'Delete, download, send, refresh, share, mute, lock.' },
		{ href: '/playground/micro-c', title: 'Micro buttons C', text: 'Pin, clap, task check, password reveal, resend, back-to-top.' },
		{ href: '/playground/micro-d', title: 'Micro D', text: 'Text morph, message/status icons, poll, bell, reactions, confetti.' },
		{ href: '/playground/more', title: 'More', text: 'Color selector, expandable controls, loaders, shader, scroll group.' },
		{ href: '/playground/stepper-shared', title: 'Stepper & shared bg', text: 'Liquid adaptive stepper, shared pill background, before/after.' },
		{ href: '/playground/charts-a', title: 'Charts A', text: 'XY foundation: sparkline, line, bar, donut, status bar.' },
		{ href: '/playground/charts-b', title: 'Charts B', text: 'Sankey, treemap, candlestick, calendars, order book and more.' },
		{ href: '/playground/agents-a', title: 'Agents A', text: 'Messages, prompt input, citations, streaming, tool results.' },
		{ href: '/playground/agents-b', title: 'Agents B', text: 'Voice orb/note, approvals, activity, AI sidebar, chat app.' },
		{ href: '/playground/casino', title: 'Casino games', text: 'Crash plane/balloon/tower, mines, plinko, slide.' },
		{ href: '/playground/combobox', title: 'Combobox & breadcrumb', text: 'Combobox, multi-select, morph select, collapsing breadcrumb.' },
		{ href: '/playground/sidebars', title: 'Sidebars', text: 'Animated sidebar family and bounce sidebar.' },
		{ href: '/playground/dock-tree', title: 'Dock, tree & rail', text: 'Magnifying dock, keyboard file tree, preview rail.' },
		{ href: '/playground/blocks-a', title: 'Blocks A', text: 'Dynamic island, command palette, morphing search/tabs, action bars.' },
		{ href: '/playground/blocks-b', title: 'Blocks B', text: 'Swipe deck/list, notification stack, masonry, folders.' },
		{ href: '/playground/blocks-c', title: 'Blocks C', text: 'Multi-chain swap, wallet card, signup, feedback, 404s.' },
		{ href: '/playground/blocks-d', title: 'Blocks D', text: 'Card dealer, bloom menu, knockout, scheduler, flight map, markets, uploads.' },
		{ href: '/playground/timeline', title: 'Timeline', text: 'Draggable release timeline with cables and year parallax.' },
		{ href: '/playground/qr-wave', title: 'QR & wave reveal', text: 'Animated QR variants and lens reveal transitions.' },
		{ href: '/playground/pickers', title: 'Pickers', text: 'Color picker, date range picker, cylinder carousel, pull-to-refresh.' },
		{ href: '/playground/table-toast', title: 'Table & toasts', text: 'Virtualized data table (10k rows) and morphing toast island.' },
		{ href: '/playground/motion-big', title: 'Big motion', text: 'Bookshelf, arc picker, sortable list, image viewer lightbox.' },
		{ href: '/playground/chips', title: 'Morphing search chips', text: 'Filter chips inside a glass search bar.' },
		{ href: '/playground/sounds', title: 'Sounds', text: 'All 49 synthesized sounds with mute + volume.' }
	];
</script>

<h1 class="text-3xl font-semibold tracking-tight">Playground</h1>
<p class="mt-3 max-w-xl text-sm leading-6 text-neutral-600">
	SvelteKit app for developing beUI Svelte components. Only components under
	<code class="rounded bg-neutral-100 px-1 py-0.5 text-xs">src/lib/components</code>
	(plus their shared <code class="rounded bg-neutral-100 px-1 py-0.5 text-xs">src/lib</code> files) are
	shipped to user projects; these routes are demo-only.
</p>
<ul class="mt-8 grid gap-3">
	{#each demos as demo}
		<li>
			<a
				href={demo.href}
				class="block rounded-2xl border border-neutral-200 p-5 transition-colors hover:border-neutral-400"
			>
				<span class="block text-base font-medium">{demo.title}</span>
				<span class="mt-1 block text-sm text-neutral-500">{demo.text}</span>
			</a>
		</li>
	{/each}
</ul>
