<script lang="ts">
	import { BarChart3, Bell, Home } from 'lucide-svelte';
	import BouncyAccordion from '$lib/components/motion/bouncy-accordion.svelte';
	import Collapsible from '$lib/components/motion/collapsible.svelte';
	import CollapsibleContent from '$lib/components/motion/collapsible-content.svelte';
	import CollapsibleIndicator from '$lib/components/motion/collapsible-indicator.svelte';
	import CollapsibleTrigger from '$lib/components/motion/collapsible-trigger.svelte';
	import Pagination from '$lib/components/motion/pagination.svelte';
	import Tabs from '$lib/components/motion/tabs.svelte';
	import TabsContent from '$lib/components/motion/tabs-content.svelte';
	import TabsList from '$lib/components/motion/tabs-list.svelte';
	import TabsTrigger from '$lib/components/motion/tabs-trigger.svelte';
	import ThemeToggle from '$lib/components/motion/theme-toggle.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	let dark = $state(false);
	let page = $state(3);

	const sections = [
		{ id: 'shipping', title: 'Shipping', description: 'Orders ship within 24 hours, tracked door to door.' },
		{ id: 'returns', title: 'Returns', description: 'Free returns within 30 days, no questions asked.' },
		{ id: 'support', title: 'Support', description: 'Real humans, seven days a week, in under five minutes.' }
	];
</script>

{#snippet homeIcon()}<Home class="size-3.5" />{/snippet}
{#snippet chartIcon()}<BarChart3 class="size-3.5" />{/snippet}
{#snippet bellIcon()}<Bell class="size-3.5" />{/snippet}

<svelte:head><title>Navigation — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Navigation &amp; disclosure</h1>

<SoundProvider>
	<div class="mt-10 flex max-w-md flex-col gap-12">
		<section id="tabs" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Tabs — pill</h2>
			<Tabs sound defaultValue="overview" variant="pill">
				<TabsList>
					<TabsTrigger value="overview">Overview</TabsTrigger>
					<TabsTrigger value="activity">Activity</TabsTrigger>
					<TabsTrigger value="settings">Settings</TabsTrigger>
				</TabsList>
				<TabsContent value="overview" class="text-sm text-neutral-500">High-level summary.</TabsContent>
				<TabsContent value="activity" class="text-sm text-neutral-500">Recent events.</TabsContent>
				<TabsContent value="settings" class="text-sm text-neutral-500">Preferences.</TabsContent>
			</Tabs>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Tabs — overflow (scrollable)</h2>
			<Tabs sound defaultValue="Overview" class="w-full max-w-xs">
				<TabsList>
					{#each ['Overview', 'Activity', 'Analytics', 'Members', 'Billing', 'Settings'] as label (label)}
						<TabsTrigger value={label}>{label}</TabsTrigger>
					{/each}
				</TabsList>
			</Tabs>
		</section>

		<section class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Tabs — segment, selected icons, underline</h2>
			<Tabs sound defaultValue="day" variant="segment">
				<TabsList>
					<TabsTrigger value="day">Day</TabsTrigger>
					<TabsTrigger value="week">Week</TabsTrigger>
					<TabsTrigger value="month">Month</TabsTrigger>
				</TabsList>
			</Tabs>
			<Tabs sound defaultValue="home" variant="pill" icons="selected">
				<TabsList>
					<TabsTrigger value="home" icon={homeIcon}>Home</TabsTrigger>
					<TabsTrigger value="stats" icon={chartIcon}>Stats</TabsTrigger>
					<TabsTrigger value="alerts" icon={bellIcon}>Alerts</TabsTrigger>
				</TabsList>
			</Tabs>
			<Tabs sound defaultValue="all" variant="underline">
				<TabsList>
					<TabsTrigger value="all">All</TabsTrigger>
					<TabsTrigger value="open">Open</TabsTrigger>
					<TabsTrigger value="closed">Closed</TabsTrigger>
				</TabsList>
			</Tabs>
		</section>

		<section id="pagination" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Pagination — page {page} of 12</h2>
			<Pagination totalPages={12} bind:page aria-label="Demo pagination" />
		</section>

		<section id="collapsible" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Collapsible</h2>
			<Collapsible class="rounded-2xl border border-border">
				<CollapsibleTrigger>
					Product details
					<CollapsibleIndicator />
				</CollapsibleTrigger>
				<CollapsibleContent>
					<p class="px-3 pb-3 text-sm text-neutral-500">
						Hand-finished in small batches. Ships in plastic-free packaging.
					</p>
				</CollapsibleContent>
			</Collapsible>
		</section>

		<section id="bouncy-accordion" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Bouncy accordion</h2>
			<BouncyAccordion items={sections} defaultValue="shipping" />
		</section>

		<section id="theme-toggle" class="flex flex-col items-start gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Theme toggle — watch the page behind it</h2>
			<div class="flex items-center gap-3">
				<ThemeToggle bind:dark variant="circle" class="size-5" iconClass="size-5" />
				<span class="text-sm">dark: {dark}</span>
			</div>
		</section>
	</div>
</SoundProvider>
