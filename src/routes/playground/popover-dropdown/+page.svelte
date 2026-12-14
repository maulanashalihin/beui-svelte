<script lang="ts">
	import {
		ChevronDown,
		Copy,
		CreditCard,
		Link2,
		LogOut,
		Mail,
		MessageSquare,
		Pencil,
		Settings,
		Share2,
		Trash2,
		User
	} from 'lucide-svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import Popover from '$lib/components/motion/popover.svelte';
	import PopoverTrigger from '$lib/components/motion/popover-trigger.svelte';
	import PopoverContent from '$lib/components/motion/popover-content.svelte';
	import MorphPopover from '$lib/components/motion/popover-morph.svelte';
	import MorphPopoverTrigger from '$lib/components/motion/popover-morph-trigger.svelte';
	import MorphPopoverContent from '$lib/components/motion/popover-morph-content.svelte';
	import DropdownMenu from '$lib/components/motion/dropdown-menu.svelte';
	import DropdownMenuTrigger from '$lib/components/motion/dropdown-menu-trigger.svelte';
	import DropdownMenuContent from '$lib/components/motion/dropdown-menu-content.svelte';
	import DropdownMenuItem from '$lib/components/motion/dropdown-menu-item.svelte';
	import DropdownMenuCheckboxItem from '$lib/components/motion/dropdown-menu-checkbox-item.svelte';
	import DropdownMenuRadioGroup from '$lib/components/motion/dropdown-menu-radio-group.svelte';
	import DropdownMenuRadioItem from '$lib/components/motion/dropdown-menu-radio-item.svelte';
	import DropdownMenuSub from '$lib/components/motion/dropdown-menu-sub.svelte';
	import DropdownMenuSubTrigger from '$lib/components/motion/dropdown-menu-sub-trigger.svelte';
	import DropdownMenuSubContent from '$lib/components/motion/dropdown-menu-sub-content.svelte';
	import DropdownMenuLabel from '$lib/components/motion/dropdown-menu-label.svelte';
	import DropdownMenuSeparator from '$lib/components/motion/dropdown-menu-separator.svelte';
	import DropdownMenuShortcut from '$lib/components/motion/dropdown-menu-shortcut.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	const ACTIONS = [
		{ icon: Pencil, label: 'Edit' },
		{ icon: Copy, label: 'Duplicate' },
		{ icon: Share2, label: 'Share' },
		{ icon: Trash2, label: 'Delete' }
	];

	let morphOpen = $state(false);
	let statusBar = $state(true);
	let compact = $state(false);
	let panel = $state('bottom');
</script>

<svelte:head><title>Popover &amp; Dropdown Menu — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Popover &amp; Dropdown Menu</h1>
<p class="mt-2 text-sm text-neutral-500">
	The gooey popover oozes out of its trigger; the morph popover reveals from the corner nearest
	the trigger. The dropdown menu glides its highlight, keeps submenus open on a diagonal path,
	and answers arrows, Home/End and typeahead. Escape closes everywhere.
</p>

<section id="popover" class="mt-10">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Popover — gooey</h2>
	<div class="mt-4 flex h-64 flex-wrap items-center justify-center gap-4">
		<Popover side="bottom" align="start">
			<PopoverTrigger asChild>
				<Button variant="secondary">Edit profile</Button>
			</PopoverTrigger>
			<PopoverContent class="w-72">
				<p class="text-sm font-medium text-foreground">Dimensions</p>
				<p class="mt-1 text-xs text-muted-foreground">Set the width and height for the layer.</p>
				<div class="mt-3 flex flex-col gap-2">
					<label class="flex items-center justify-between gap-3 text-sm">
						<span class="text-muted-foreground">Width</span>
						<input
							value="100%"
							class="h-8 w-32 rounded-full border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
						/>
					</label>
					<label class="flex items-center justify-between gap-3 text-sm">
						<span class="text-muted-foreground">Height</span>
						<input
							value="auto"
							class="h-8 w-32 rounded-full border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
						/>
					</label>
				</div>
			</PopoverContent>
		</Popover>

		<Popover trigger="hover" side="top">
			<PopoverTrigger asChild>
				<Button variant="outline">Hover me</Button>
			</PopoverTrigger>
			<PopoverContent class="w-56">
				<p class="text-sm text-foreground">
					Opens on hover, with a grace window so you can move into the panel.
				</p>
			</PopoverContent>
		</Popover>
	</div>
</section>

<section id="popover-morph" class="mt-10">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Popover — morph</h2>
	<div class="mt-4 flex h-64 items-start justify-center">
		<MorphPopover bind:open={morphOpen}>
			<MorphPopoverTrigger asChild>
				<button
					type="button"
					class="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
				>
					Options
					<ChevronDown class="h-4 w-4 text-muted-foreground" />
				</button>
			</MorphPopoverTrigger>

			<MorphPopoverContent align="start" class="w-48 p-2">
				{#each ACTIONS as action (action.label)}
					<button
						type="button"
						onclick={() => (morphOpen = false)}
						class="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
					>
						<action.icon class="h-4 w-4 text-muted-foreground" />
						{action.label}
					</button>
				{/each}
			</MorphPopoverContent>
		</MorphPopover>
	</div>
</section>

<section id="dropdown-menu" class="mt-10">
	<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Dropdown Menu</h2>
	<div class="mt-4 flex min-h-[360px] items-start justify-center pt-10">
		<SoundProvider>
			<DropdownMenu sound>
				<!-- No press or hover scale: the menu measures the trigger as it opens. -->
				<DropdownMenuTrigger
					class="group inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card pr-4 pl-5 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
				>
					Options
					<ChevronDown
						aria-hidden="true"
						class="size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
					/>
				</DropdownMenuTrigger>
				<DropdownMenuContent class="w-56">
					<DropdownMenuLabel>My account</DropdownMenuLabel>
					<DropdownMenuItem>
						<User aria-hidden="true" />
						Profile
						<DropdownMenuShortcut>⇧⌘P</DropdownMenuShortcut>
					</DropdownMenuItem>
					<DropdownMenuItem>
						<CreditCard aria-hidden="true" />
						Billing
						<DropdownMenuShortcut>⌘B</DropdownMenuShortcut>
					</DropdownMenuItem>
					<DropdownMenuItem>
						<Settings aria-hidden="true" />
						Settings
						<DropdownMenuShortcut>⌘,</DropdownMenuShortcut>
					</DropdownMenuItem>
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>
							<Share2 aria-hidden="true" />
							Share
						</DropdownMenuSubTrigger>
						<DropdownMenuSubContent class="w-44">
							<DropdownMenuItem>
								<Mail aria-hidden="true" />
								Email
							</DropdownMenuItem>
							<DropdownMenuItem>
								<MessageSquare aria-hidden="true" />
								Message
							</DropdownMenuItem>
							<DropdownMenuItem>
								<Link2 aria-hidden="true" />
								Copy link
							</DropdownMenuItem>
						</DropdownMenuSubContent>
					</DropdownMenuSub>
					<DropdownMenuSeparator />
					<DropdownMenuLabel>View</DropdownMenuLabel>
					<DropdownMenuCheckboxItem bind:checked={statusBar}>
						Status bar
					</DropdownMenuCheckboxItem>
					<DropdownMenuCheckboxItem bind:checked={compact}>
						Compact rows
					</DropdownMenuCheckboxItem>
					<DropdownMenuSeparator />
					<DropdownMenuLabel>Panel</DropdownMenuLabel>
					<DropdownMenuRadioGroup bind:value={panel}>
						<DropdownMenuRadioItem value="bottom">Bottom</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value="right">Right</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value="hidden" disabled>Hidden</DropdownMenuRadioItem>
					</DropdownMenuRadioGroup>
					<DropdownMenuSeparator />
					<DropdownMenuItem tone="destructive">
						<LogOut aria-hidden="true" />
						Log out
						<DropdownMenuShortcut>⇧⌘Q</DropdownMenuShortcut>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</SoundProvider>
	</div>
	<p class="mt-2 text-center text-xs text-muted-foreground">
		Arrow keys, Home/End and typeahead move through the rows; the pointer glides the highlight.
		Open the Share submenu, then cut diagonally across the rows below it — the grace corridor
		keeps it open.
	</p>
</section>
