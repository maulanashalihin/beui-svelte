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
