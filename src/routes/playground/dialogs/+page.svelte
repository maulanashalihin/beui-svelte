<script lang="ts">
	import {
		ArrowUpRight,
		Ban,
		Check,
		CloudOff,
		Copy,
		Download,
		Eye,
		Lock,
		Pencil,
		ScanFace,
		ScrollText,
		ShieldCheck,
		Trash2,
		X
	} from 'lucide-svelte';
	import { fly } from 'svelte/transition';
	import CenterMorphModal from '$lib/components/motion/center-morph-modal.svelte';
	import CenterMorphModalContent from '$lib/components/motion/center-morph-modal-content.svelte';
	import CenterMorphModalTrigger from '$lib/components/motion/center-morph-modal-trigger.svelte';
	import ContextMenu from '$lib/components/motion/context-menu.svelte';
	import ContextMenuCheckboxItem from '$lib/components/motion/context-menu-checkbox-item.svelte';
	import ContextMenuContent from '$lib/components/motion/context-menu-content.svelte';
	import ContextMenuItem from '$lib/components/motion/context-menu-item.svelte';
	import ContextMenuLabel from '$lib/components/motion/context-menu-label.svelte';
	import ContextMenuSeparator from '$lib/components/motion/context-menu-separator.svelte';
	import ContextMenuShortcut from '$lib/components/motion/context-menu-shortcut.svelte';
	import ContextMenuTrigger from '$lib/components/motion/context-menu-trigger.svelte';
	import BottomSheet from '$lib/components/motion/bottom-sheet.svelte';
	import Drawer from '$lib/components/motion/drawer.svelte';
	import MorphingModal from '$lib/components/motion/morphing-modal.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	// Context menu
	let ctxMessage = $state<string | null>(null);
	let offline = $state(false);

	// Morphing modal
	type MorphView = 'options' | 'private-key' | 'recovery' | null;
	let morphView = $state<MorphView>(null);
	const words = [
		'mountain',
		'river',
		'candle',
		'harbor',
		'amber',
		'violet',
		'spring',
		'ocean',
		'marble',
		'thunder',
		'willow',
		'crystal'
	];

	// Bottom sheet
	let sheetOpen = $state(false);
	const sheetActions = ['Share', 'Duplicate', 'Move to folder', 'Rename', 'Archive', 'Delete'];

	// Drawer
	let drawerOpen = $state(false);
	let drawerSide = $state<'left' | 'right'>('right');
</script>

{#snippet morphHeader(title: string)}
	<div class="mb-4 flex items-center justify-between">
		<h2 class="text-base font-medium text-foreground">{title}</h2>
		<button
			type="button"
			onclick={() => (morphView = null)}
			aria-label="Close"
			class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"
		>
			<X class="h-4 w-4" aria-hidden="true" />
		</button>
	</div>
{/snippet}

<svelte:head><title>Dialogs — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Dialogs</h1>
<p class="mt-2 text-sm text-neutral-500">
	Context menu, morphing modal, center morph modal, bottom sheet and drawer.
</p>

<SoundProvider>
	<div class="mt-10 flex flex-col gap-16 pb-10">
		<!-- Context menu -->
		<section id="context-menu">
			<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Context menu</h2>
			<div class="flex min-h-[360px] w-full items-center justify-center">
				<ContextMenu>
					<ContextMenuTrigger asChild>
						<button type="button" class="group flex flex-col items-center outline-none">
							<div
								class="relative h-24 w-32 transition-transform duration-150 group-active:scale-[0.98] group-focus-visible:rounded-2xl group-focus-visible:ring-2 group-focus-visible:ring-foreground/20 group-focus-visible:ring-offset-4 group-focus-visible:ring-offset-background"
							>
								<div class="absolute top-1 left-1 h-7 w-14 rounded-t-[10px] bg-[#d4a84f] dark:bg-[#a77d2f]"></div>
								<div
									class="absolute inset-x-0 top-5 bottom-0 rounded-[14px] bg-[#e7bb61] shadow-[0_14px_24px_-16px_rgba(90,58,8,0.75)] dark:bg-[#bd8d36]"
								></div>
								<div
									class="absolute inset-x-0 top-9 bottom-0 rounded-[14px] bg-[#efc86f] dark:bg-[#cb9a41]"
								></div>
								<div class="absolute inset-x-5 bottom-4 h-px bg-black/10 dark:bg-white/10"></div>
							</div>
							<span class="mt-4 text-sm font-medium text-foreground">Right click on me</span>
							<div class="mt-1 h-4">
								{#if ctxMessage}
									{#key ctxMessage}
										<span
											in:fly={{ y: 3, duration: 180 }}
											class="flex items-center gap-1 text-[11px] text-muted-foreground"
										>
											<Check aria-hidden="true" class="h-3 w-3 text-success" />
											{ctxMessage}
										</span>
									{/key}
								{:else}
									<span class="text-[11px] text-muted-foreground">or long-press · Shift + F10</span>
								{/if}
							</div>
						</button>
					</ContextMenuTrigger>

					<ContextMenuContent ariaLabel="Folder actions" class="w-60">
						<ContextMenuLabel>Project files</ContextMenuLabel>
						<ContextMenuItem textValue="Open" onSelect={() => (ctxMessage = 'Folder opened')}>
							<Eye aria-hidden="true" class="h-4 w-4" />
							Open
							<ContextMenuShortcut>↵</ContextMenuShortcut>
						</ContextMenuItem>
						<ContextMenuItem textValue="Rename" onSelect={() => (ctxMessage = 'Ready to rename')}>
							<Pencil aria-hidden="true" class="h-4 w-4" />
							Rename
							<ContextMenuShortcut>R</ContextMenuShortcut>
						</ContextMenuItem>
						<ContextMenuItem
							textValue="Duplicate"
							onSelect={() => (ctxMessage = 'Folder duplicated')}
						>
							<Copy aria-hidden="true" class="h-4 w-4" />
							Duplicate
							<ContextMenuShortcut>⌘D</ContextMenuShortcut>
						</ContextMenuItem>
						<ContextMenuItem
							textValue="Download"
							onSelect={() => (ctxMessage = 'Download started')}
						>
							<Download aria-hidden="true" class="h-4 w-4" />
							Download
						</ContextMenuItem>

						<ContextMenuSeparator />

						<ContextMenuCheckboxItem
							textValue="Keep offline"
							checked={offline}
							closeOnSelect={false}
							onCheckedChange={(checked) => {
								offline = checked;
								ctxMessage = checked ? 'Available offline' : 'Online only';
							}}
						>
							<CloudOff aria-hidden="true" class="h-4 w-4" />
							Keep offline
						</ContextMenuCheckboxItem>

						<ContextMenuSeparator />

						<ContextMenuItem
							tone="destructive"
							textValue="Move to trash"
							onSelect={() => (ctxMessage = 'Moved to trash')}
						>
							<Trash2 aria-hidden="true" class="h-4 w-4" />
							Move to trash
							<ContextMenuShortcut>⌘⌫</ContextMenuShortcut>
						</ContextMenuItem>
					</ContextMenuContent>
				</ContextMenu>
			</div>
		</section>

		<!-- Morphing modal -->
		<section id="morphing-modal">
			<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Morphing modal</h2>
			<div class="flex flex-col items-center gap-3">
				<button
					type="button"
					onclick={() => (morphView = 'options')}
					class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground press hover:border-(--color-border-strong)"
				>
					Open wallet options
				</button>
				<p class="text-xs text-muted-foreground">
					Click a row. The modal morphs height to match new content.
				</p>

				<MorphingModal viewId={morphView} onClose={() => (morphView = null)}>
					{#if morphView === 'options'}
						<div>
							{@render morphHeader('Options')}
							<div class="flex flex-col gap-2">
								<button
									type="button"
									onclick={() => (morphView = 'private-key')}
									class="flex w-full items-center gap-3 rounded-full bg-foreground/[0.04] px-4 py-3 text-sm font-medium text-foreground transition-colors press hover:bg-foreground/[0.08]"
								>
									<Lock class="h-4 w-4" />
									View Private Key
								</button>
								<button
									type="button"
									onclick={() => (morphView = 'recovery')}
									class="flex w-full items-center gap-3 rounded-full bg-foreground/[0.04] px-4 py-3 text-sm font-medium text-foreground transition-colors press hover:bg-foreground/[0.08]"
								>
									<ScrollText class="h-4 w-4" />
									View Recovery Phrase
								</button>
								<button
									type="button"
									onclick={() => (morphView = null)}
									class="flex w-full items-center gap-3 rounded-full bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive transition-colors press hover:bg-destructive/15"
								>
									<Trash2 class="h-4 w-4" />
									Remove Wallet
								</button>
							</div>
						</div>
					{:else if morphView === 'private-key'}
						<div>
							<div class="mb-3 flex items-start justify-between">
								<Lock class="h-5 w-5 text-foreground" />
								<button
									type="button"
									onclick={() => (morphView = 'options')}
									aria-label="Back"
									class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"
								>
									<X class="h-4 w-4" aria-hidden="true" />
								</button>
							</div>
							<h2 class="text-xl font-medium tracking-tight text-foreground">Private Key</h2>
							<p class="mt-2 text-sm text-muted-foreground">
								Your Private Key is the key used to back up your wallet. Keep it secret and
								secure at all times.
							</p>
							<hr class="my-4 border-border" />
							<ul class="flex flex-col gap-2.5 text-sm text-muted-foreground">
								<li class="flex items-center gap-2.5">
									<ShieldCheck class="h-4 w-4" /> Keep your private key safe
								</li>
								<li class="flex items-center gap-2.5">
									<ScrollText class="h-4 w-4" /> Don't share it with anyone else
								</li>
								<li class="flex items-center gap-2.5">
									<Ban class="h-4 w-4" /> If you lose it, we can't recover it
								</li>
							</ul>
							<div class="mt-5 flex gap-2">
								<button
									type="button"
									onclick={() => (morphView = 'options')}
									class="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-foreground/[0.06] text-sm font-medium text-foreground press"
								>
									Cancel
								</button>
								<button
									type="button"
									onclick={() => (morphView = 'options')}
									class="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground press"
								>
									<ScanFace class="h-4 w-4" />
									Reveal
								</button>
							</div>
						</div>
					{:else if morphView === 'recovery'}
						<div>
							<div class="mb-3 flex items-start justify-between">
								<ScrollText class="h-5 w-5 text-foreground" />
								<button
									type="button"
									onclick={() => (morphView = 'options')}
									aria-label="Back"
									class="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"
								>
									<X class="h-4 w-4" aria-hidden="true" />
								</button>
							</div>
							<h2 class="text-xl font-medium tracking-tight text-foreground">Recovery Phrase</h2>
							<p class="mt-2 text-sm text-muted-foreground">
								12 words you can use to restore your wallet on any device. Write them down
								somewhere safe.
							</p>
							<div class="mt-4 grid grid-cols-3 gap-2">
								{#each words as word, i (word)}
									<div
										class="rounded-full border border-border bg-background/40 px-2 py-1.5 text-xs text-foreground"
									>
										<span class="mr-1 text-muted-foreground">{i + 1}.</span>
										{word}
									</div>
								{/each}
							</div>
							<button
								type="button"
								onclick={() => (morphView = 'options')}
								class="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground press"
							>
								Done
							</button>
						</div>
					{/if}
				</MorphingModal>
			</div>
		</section>

		<!-- Center morph modal -->
		<section>
			<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">
				Center morph modal
			</h2>
			<div class="flex min-h-[420px] w-full items-center justify-center">
				<CenterMorphModal>
					<CenterMorphModalTrigger asChild>
						<button
							type="button"
							class="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
						>
							Open modal
						</button>
					</CenterMorphModalTrigger>

					<CenterMorphModalContent ariaLabel="beUI Pro" ariaDescribedBy="center-morph-pro-description">
						<div class="p-7 sm:p-8">
							<p class="text-sm font-medium text-muted-foreground">beUI Pro</p>
							<h2 class="mt-5 max-w-xs pr-8 text-2xl font-medium tracking-tight text-foreground">
								Ship the whole experience.
							</h2>
							<p
								id="center-morph-pro-description"
								class="mt-3 text-sm leading-relaxed text-muted-foreground"
							>
								Go beyond individual components with premium animated sections and complete
								Next.js templates.
							</p>

							<div class="mt-7 space-y-3 border-y border-border py-5">
								{#each ['Premium animated sections', 'Complete Next.js templates', 'Editable source and private registry'] as feature (feature)}
									<div class="flex items-center gap-3 text-sm text-foreground">
										<Check class="h-4 w-4 text-muted-foreground" aria-hidden="true" />
										<span>{feature}</span>
									</div>
								{/each}
							</div>

							<a
								href="https://pro.beui.dev/?utm_source=beui&utm_medium=component_preview&utm_campaign=center_morph_modal"
								target="_blank"
								rel="noreferrer"
								class="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground press focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
							>
								Explore beUI Pro
								<ArrowUpRight class="h-4 w-4" aria-hidden="true" />
							</a>
						</div>
					</CenterMorphModalContent>
				</CenterMorphModal>
			</div>
		</section>

		<!-- Bottom sheet -->
		<section id="bottom-sheet">
			<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Bottom sheet</h2>
			<div class="flex justify-center">
				<button
					type="button"
					onclick={() => (sheetOpen = true)}
					class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground press hover:border-(--color-border-strong)"
				>
					Open bottom sheet
				</button>
				<BottomSheet
					bind:open={sheetOpen}
					snapPoints={[0.4, 0.85]}
					title="Quick actions"
					description="Drag the handle, fling, or swipe down to dismiss."
				>
					<ul class="divide-y divide-border">
						{#each sheetActions as item (item)}
							<li class="py-3 text-sm text-foreground">{item}</li>
						{/each}
					</ul>
					<div class="py-12 text-center text-xs text-muted-foreground">
						Fling up to expand, fling down to dismiss.
					</div>
				</BottomSheet>
			</div>
		</section>

		<!-- Drawer -->
		<section id="drawer">
			<h2 class="text-sm font-medium tracking-wide text-neutral-500 uppercase">Drawer</h2>
			<div class="flex items-center gap-3">
				<button
					type="button"
					onclick={() => {
						drawerSide = 'left';
						drawerOpen = true;
					}}
					class="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-card/70"
				>
					Open left
				</button>
				<button
					type="button"
					onclick={() => {
						drawerSide = 'right';
						drawerOpen = true;
					}}
					class="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
				>
					Open right
				</button>

				<Drawer bind:open={drawerOpen} side={drawerSide} ariaLabel="Demo drawer" class="gap-4 p-6">
					<h2 class="text-sm font-medium text-foreground">Drawer</h2>
					<p class="text-sm text-muted-foreground">
						Slides in from the {drawerSide}. Press Esc or click outside to close.
					</p>
					<button
						type="button"
						onclick={() => (drawerOpen = false)}
						class="mt-auto inline-flex h-10 items-center justify-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-card/70"
					>
						Close
					</button>
				</Drawer>
			</div>
		</section>
	</div>
</SoundProvider>
