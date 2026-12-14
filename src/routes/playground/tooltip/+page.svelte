<script lang="ts">
	import {
		ArrowDown,
		ArrowLeft,
		ArrowRight,
		ArrowUp,
		Bold,
		Italic,
		Link2,
		Strikethrough,
		Underline
	} from 'lucide-svelte';
	import Tooltip from '$lib/components/motion/tooltip/tooltip.svelte';
	import TooltipContent from '$lib/components/motion/tooltip/tooltip-content.svelte';
	import TooltipProvider from '$lib/components/motion/tooltip/tooltip-provider.svelte';
	import TooltipTrigger from '$lib/components/motion/tooltip/tooltip-trigger.svelte';
	import { cn } from '$lib/utils';

	const placements = [
		{ side: 'top', label: 'Top', icon: ArrowUp, position: 'col-start-2 row-start-1' },
		{ side: 'left', label: 'Left', icon: ArrowLeft, position: 'col-start-1 row-start-2' },
		{ side: 'right', label: 'Right', icon: ArrowRight, position: 'col-start-3 row-start-2' },
		{ side: 'bottom', label: 'Bottom', icon: ArrowDown, position: 'col-start-2 row-start-3' }
	] as const;

	const actions = [
		{ id: 'bold', label: 'Bold', shortcut: '⌘B', keys: 'Meta+B', icon: Bold },
		{ id: 'italic', label: 'Italic', shortcut: '⌘I', keys: 'Meta+I', icon: Italic },
		{ id: 'underline', label: 'Underline', shortcut: '⌘U', keys: 'Meta+U', icon: Underline },
		{ id: 'strike', label: 'Strikethrough', shortcut: '⌘⇧X', keys: 'Meta+Shift+X', icon: Strikethrough }
	] as const;

	let active = $state<string[]>(['bold']);
	const toggle = (id: string) =>
		(active = active.includes(id) ? active.filter((v) => v !== id) : [...active, id]);
</script>

{#snippet moreContext()}
	More context
{/snippet}

<svelte:head><title>Tooltip — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Tooltip</h1>
<p class="mt-2 text-sm text-neutral-500">
	Hover or focus a trigger. Press Esc to dismiss. Move diagonally toward the label — the grace
	corridor keeps it open.
</p>

<div class="mt-10 flex flex-col items-center gap-10 py-2">
	<div class="grid grid-cols-3 gap-x-3 gap-y-5">
		{#each placements as placement (placement.side)}
			<Tooltip content={moreContext} side={placement.side} arrow>
				<button
					type="button"
					class={cn(
						placement.position,
						'inline-flex h-10 w-20 items-center justify-center gap-1.5 rounded-full border border-border bg-card text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring'
					)}
				>
					<placement.icon class="size-3.5 text-muted-foreground" />
					{placement.label}
				</button>
			</Tooltip>
		{/each}
	</div>

	<TooltipProvider delay={300} skipDelay={400}>
		<div class="flex w-full flex-col items-center gap-8">
			<div
				class="flex items-center gap-1 rounded-full border border-border bg-card p-1"
				role="toolbar"
				aria-label="Text formatting"
			>
				{#each actions as action (action.id)}
					<Tooltip asLabel>
						<TooltipTrigger
							aria-pressed={active.includes(action.id)}
							aria-keyshortcuts={action.keys}
							onclick={() => toggle(action.id)}
							class={cn(
								'grid size-8 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
								active.includes(action.id) ? 'bg-muted text-foreground' : 'hover:bg-muted'
							)}
						>
							<action.icon class="size-4" aria-hidden="true" />
						</TooltipTrigger>
						<TooltipContent side="bottom" arrow>
							<span class="flex items-center gap-2">
								{action.label}
								<span aria-hidden="true" class="text-[11px] text-muted-foreground">
									{action.shortcut}
								</span>
							</span>
						</TooltipContent>
					</Tooltip>
				{/each}
				<span aria-hidden="true" class="mx-1 h-5 w-px bg-border"></span>
				<Tooltip asLabel disabled={active.length === 0}>
					<TooltipTrigger
						disabled={active.length === 0}
						class="grid size-8 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
					>
						<Link2 class="size-4" aria-hidden="true" />
					</TooltipTrigger>
					<TooltipContent side="bottom" align="end" arrow>Insert link</TooltipContent>
				</Tooltip>
			</div>
			<p class="max-w-xs text-center text-xs text-muted-foreground">
				The first label waits, the next ones open instantly. Click hides it until the pointer
				leaves.
			</p>
		</div>
	</TooltipProvider>
</div>
