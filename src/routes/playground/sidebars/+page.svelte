<script lang="ts">
	import {
		Building2,
		ChevronRight,
		ChevronsUpDown,
		CircleUserRound,
		Command,
		Inbox,
		LayoutGrid,
		ListTodo,
		NotebookTabs,
		PanelLeft,
		Search,
		Sparkles,
		Target,
		Workflow,
		X
	} from 'lucide-svelte';
	import type { Snippet } from 'svelte';
	import AnimatedSidebarProvider from '$lib/components/motion/animated-sidebar.svelte';
	import AnimatedSidebar from '$lib/components/motion/animated-sidebar/sidebar.svelte';
	import AnimatedSidebarClose from '$lib/components/motion/animated-sidebar/close.svelte';
	import AnimatedSidebarContent from '$lib/components/motion/animated-sidebar/content.svelte';
	import AnimatedSidebarFooter from '$lib/components/motion/animated-sidebar/footer.svelte';
	import AnimatedSidebarGroup from '$lib/components/motion/animated-sidebar/group.svelte';
	import AnimatedSidebarGroupContent from '$lib/components/motion/animated-sidebar/group-content.svelte';
	import AnimatedSidebarGroupLabel from '$lib/components/motion/animated-sidebar/group-label.svelte';
	import AnimatedSidebarHeader from '$lib/components/motion/animated-sidebar/header.svelte';
	import AnimatedSidebarInset from '$lib/components/motion/animated-sidebar/inset.svelte';
	import AnimatedSidebarMenu from '$lib/components/motion/animated-sidebar/menu.svelte';
	import AnimatedSidebarMenuButton from '$lib/components/motion/animated-sidebar/menu-button.svelte';
	import AnimatedSidebarMenuItem from '$lib/components/motion/animated-sidebar/menu-item.svelte';
	import AnimatedSidebarMenuSub from '$lib/components/motion/animated-sidebar/menu-sub.svelte';
	import AnimatedSidebarMenuSubButton from '$lib/components/motion/animated-sidebar/menu-sub-button.svelte';
	import AnimatedSidebarMenuSubItem from '$lib/components/motion/animated-sidebar/menu-sub-item.svelte';
	import AnimatedSidebarRail from '$lib/components/motion/animated-sidebar/rail.svelte';
	import AnimatedSidebarTrigger from '$lib/components/motion/animated-sidebar/trigger.svelte';
	import BounceSidebar from '$lib/components/motion/bounce-sidebar.svelte';

	let active = $state('People');
	let openSection = $state<string | null>(null);
	let bounceActive = $state('components');

	const destinations: { label: string; icon: Snippet; children?: string[] }[] = [
		{ label: 'People', icon: peopleIcon, children: ['All people', 'Recent activity', 'Segments'] },
		{ label: 'Companies', icon: buildingIcon },
		{ label: 'Opportunities', icon: targetIcon, children: ['Pipeline', 'Forecast', 'Closed deals'] },
		{ label: 'Tasks', icon: todoIcon },
		{ label: 'Notes', icon: notesIcon },
		{ label: 'Workflows', icon: workflowIcon, children: ['Automations', 'Runs', 'Templates'] },
		{ label: 'Dashboard', icon: gridIcon }
	];

	const bounceDestinations = [
		{ id: 'overview', label: 'Overview' },
		{ id: 'components', label: 'Components' },
		{ id: 'motion', label: 'Motion' },
		{ id: 'templates', label: 'Templates' },
		{ id: 'changelog', label: 'Changelog' }
	];
</script>

{#snippet peopleIcon()}<CircleUserRound class="size-4" />{/snippet}
{#snippet buildingIcon()}<Building2 class="size-4" />{/snippet}
{#snippet targetIcon()}<Target class="size-4" />{/snippet}
{#snippet todoIcon()}<ListTodo class="size-4" />{/snippet}
{#snippet notesIcon()}<NotebookTabs class="size-4" />{/snippet}
{#snippet workflowIcon()}<Workflow class="size-4" />{/snippet}
{#snippet gridIcon()}<LayoutGrid class="size-4" />{/snippet}
{#snippet searchIcon()}<Search class="size-4" />{/snippet}
{#snippet sparklesIcon()}<Sparkles class="size-4" />{/snippet}
{#snippet inboxIcon()}<Inbox class="size-4" />{/snippet}
{#snippet inboxBadge()}4{/snippet}

<svelte:head><title>Sidebars — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Sidebars</h1>

<section id="animated-sidebar" class="mt-10 flex flex-col gap-3">
	<h2 class="text-sm font-medium text-neutral-500">Animated sidebar</h2>
	<div class="w-full px-0 py-2 sm:p-3">
		<AnimatedSidebarProvider
			class="h-[720px] min-h-0 overflow-hidden rounded-2xl border border-foreground/[0.08] bg-background"
		>
			<AnimatedSidebar
				ariaLabel="Solace workspace"
				collapsible="icon"
				class="min-h-0"
				panelClass="h-full border-foreground/[0.08]"
			>
				<AnimatedSidebarHeader class="p-3 pb-2">
					<div class="flex min-h-11 items-center gap-3 overflow-hidden px-2">
						<div
							class="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-foreground"
						>
							<Command aria-hidden="true" class="size-4" />
						</div>
						<button
							type="button"
							class="flex min-w-0 flex-1 items-center gap-2 rounded-full text-left outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[state=collapsed]/sidebar:hidden"
						>
							<span class="truncate text-sm font-medium text-foreground">Acme Inc</span>
							<ChevronsUpDown aria-hidden="true" class="size-3.5 shrink-0 text-muted-foreground" />
						</button>
						<AnimatedSidebarClose class="ml-auto text-muted-foreground hover:bg-muted md:hidden">
							<X aria-hidden="true" class="size-4" />
						</AnimatedSidebarClose>
					</div>
				</AnimatedSidebarHeader>

				<AnimatedSidebarContent class="px-2 pt-1">
					<AnimatedSidebarGroup class="pb-2">
						<AnimatedSidebarGroupContent>
							<AnimatedSidebarMenu>
								<AnimatedSidebarMenuItem>
									<AnimatedSidebarMenuButton
										icon={searchIcon}
										textLabel="Search"
										onSelect={() => (active = 'Search')}
									>
										Search
									</AnimatedSidebarMenuButton>
								</AnimatedSidebarMenuItem>
								<AnimatedSidebarMenuItem>
									<AnimatedSidebarMenuButton
										icon={sparklesIcon}
										textLabel="AI Assistant"
										onSelect={() => (active = 'AI Assistant')}
									>
										AI Assistant
									</AnimatedSidebarMenuButton>
								</AnimatedSidebarMenuItem>
								<AnimatedSidebarMenuItem>
									<AnimatedSidebarMenuButton
										icon={inboxIcon}
										badge={inboxBadge}
										textLabel="Inbox"
										onSelect={() => (active = 'Inbox')}
									>
										Inbox
									</AnimatedSidebarMenuButton>
								</AnimatedSidebarMenuItem>
							</AnimatedSidebarMenu>
						</AnimatedSidebarGroupContent>
					</AnimatedSidebarGroup>

					<AnimatedSidebarGroup class="pt-1">
						<AnimatedSidebarGroupLabel>Workspaces</AnimatedSidebarGroupLabel>
						<AnimatedSidebarGroupContent>
							<AnimatedSidebarMenu>
								{#each destinations as destination (destination.label)}
									<AnimatedSidebarMenuItem>
										<AnimatedSidebarMenuButton
											isActive={active === destination.label ||
												destination.children?.includes(active) === true}
											ariaExpanded={destination.children
												? openSection === destination.label
												: undefined}
											icon={destination.icon}
											textLabel={destination.label}
											onSelect={() => {
												if (!destination.children) {
													active = destination.label;
													openSection = null;
												} else {
													openSection =
														openSection === destination.label ? null : destination.label;
												}
											}}
										>
											{destination.label}
										</AnimatedSidebarMenuButton>
										{#if destination.children}
											<AnimatedSidebarMenuSub open={openSection === destination.label}>
												{#each destination.children as child (child)}
													<AnimatedSidebarMenuSubItem>
														<AnimatedSidebarMenuSubButton
															isActive={active === child}
															onSelect={() => (active = child)}
														>
															{child}
														</AnimatedSidebarMenuSubButton>
													</AnimatedSidebarMenuSubItem>
												{/each}
											</AnimatedSidebarMenuSub>
										{/if}
									</AnimatedSidebarMenuItem>
								{/each}
							</AnimatedSidebarMenu>
						</AnimatedSidebarGroupContent>
					</AnimatedSidebarGroup>
				</AnimatedSidebarContent>

				<AnimatedSidebarFooter class="gap-3 border-none p-3">
					<button
						type="button"
						class="flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-full p-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
					>
						<span
							class="grid size-9 shrink-0 place-items-center rounded-full bg-[#d5ff66] text-xs font-medium text-[#172000]"
						>
							AS
						</span>
						<span class="min-w-0 flex-1 group-data-[state=collapsed]/sidebar:hidden">
							<span class="block truncate text-sm font-medium text-foreground">Ava Stone</span>
							<span class="block truncate text-xs text-muted-foreground">ava@solace.app</span>
						</span>
						<ChevronRight
							aria-hidden="true"
							class="size-4 shrink-0 text-muted-foreground group-data-[state=collapsed]/sidebar:hidden"
						/>
					</button>
				</AnimatedSidebarFooter>

				<AnimatedSidebarRail />
			</AnimatedSidebar>

			<AnimatedSidebarInset class="min-h-0 bg-background">
				<header class="flex h-16 shrink-0 items-center gap-3 border-b border-border px-4">
					<AnimatedSidebarTrigger
						class="text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
					>
						<PanelLeft aria-hidden="true" class="size-4" />
					</AnimatedSidebarTrigger>
					<div class="h-5 w-px bg-border"></div>
					<p class="text-sm font-medium text-foreground">{active}</p>
				</header>

				<div class="flex min-h-0 flex-1 flex-col justify-between overflow-hidden p-5 sm:p-7">
					<div>
						<p class="text-xs font-medium text-muted-foreground">Wednesday, July 29</p>
						<h3
							class="mt-2 max-w-md text-xl font-medium tracking-tight text-foreground sm:text-2xl"
						>
							Good morning, Ava.
						</h3>
						<p class="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
							Your workspace stays in place while the navigation folds down to a focused icon
							rail.
						</p>
					</div>

					<div class="flex items-end justify-between border-t border-border pt-4">
						<div>
							<p class="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
								Active view
							</p>
							<p class="mt-1 text-sm font-medium text-foreground">{active}</p>
						</div>
						<p class="hidden text-xs text-muted-foreground sm:block">Press ⌘B to toggle</p>
					</div>
				</div>
			</AnimatedSidebarInset>
		</AnimatedSidebarProvider>
	</div>
</section>

<section id="bounce-sidebar" class="mt-12 flex flex-col gap-3">
	<h2 class="text-sm font-medium text-neutral-500">Bounce sidebar</h2>
	<div class="flex min-h-[360px] w-full items-center justify-center">
		<BounceSidebar
			items={bounceDestinations}
			bind:value={bounceActive}
			ariaLabel="beUI sections"
			class="w-52"
			listClass="w-full"
			itemClass="text-base"
		/>
	</div>
</section>
