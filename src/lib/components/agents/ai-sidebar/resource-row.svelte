<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { Translate } from './messages';
	import type {
		AISidebarProps,
		DropTarget,
		FlatResource,
		SidebarResource,
		SidebarResourceMoveCommands
	} from './types';

	export interface ResourceRowProps {
		row: FlatResource;
		active: boolean;
		expanded: boolean;
		focused: boolean;
		draggingId: string | null;
		dropTarget: DropTarget | null;
		menuOpen: boolean;
		moves: SidebarResourceMoveCommands;
		renaming: boolean;
		onDragEnd: () => void;
		onDragOver: (event: DragEvent, row: FlatResource) => void;
		onDragStart: (event: DragEvent, id: string) => void;
		onDrop: (event: DragEvent) => void;
		onFocus: () => void;
		onKeyDown: (event: KeyboardEvent) => void;
		onMenuOpenChange: (open: boolean) => void;
		onRenameCancel: () => void;
		onRenameCommit: (label: string) => void;
		onRenameStart: () => void;
		onSelect: () => void;
		onToggle: () => void;
		renderIcon?: Snippet<[SidebarResource]>;
		renderMenu?: AISidebarProps['renderMenu'];
		setRef: (node: HTMLDivElement | null) => void;
		t: Translate;
	}
</script>

<script lang="ts">
	import {
		ArrowDown,
		ArrowUp,
		Bookmark,
		FileText,
		Folder,
		FolderInput,
		FolderOpen,
		MoreHorizontal,
		Pencil,
		Undo2
	} from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { cn } from '../../../utils';
	import MorphPopover from '../../motion/popover-morph.svelte';
	import MorphPopoverContent from '../../motion/popover-morph-content.svelte';
	import MorphPopoverTrigger from '../../motion/popover-morph-trigger.svelte';
	import MarqueeLabel from './marquee-label.svelte';
	import ResourceMenuAction from './resource-menu-action.svelte';
	import { canContain } from './tree';

	let {
		row,
		active,
		expanded,
		focused,
		draggingId,
		dropTarget,
		menuOpen,
		moves,
		renaming,
		onDragEnd,
		onDragOver,
		onDragStart,
		onDrop,
		onFocus,
		onKeyDown,
		onMenuOpenChange,
		onRenameCancel,
		onRenameCommit,
		onRenameStart,
		onSelect,
		onToggle,
		renderIcon,
		renderMenu,
		setRef,
		t
	}: ResourceRowProps = $props();

	// Touch capability, ported locally (no shared Svelte hook yet): media query
	// plus maxTouchPoints, which iPadOS reports honestly.
	let canTouch = $state(false);
	$effect(() => {
		if (typeof window === 'undefined') return;
		const mq = window.matchMedia?.('(any-pointer: coarse)');
		const update = () =>
			(canTouch = Boolean(mq?.matches) || navigator.maxTouchPoints > 0);
		update();
		mq?.addEventListener?.('change', update);
		return () => mq?.removeEventListener?.('change', update);
	});

	let hovered = $state(false);
	let draft = $state(untrack(() => row.item.label));
	let rowEl = $state<HTMLDivElement | null>(null);
	let inputEl = $state<HTMLInputElement | null>(null);
	let skipRenameBlur = false;
	let dragged = false;

	$effect(() => {
		const el = rowEl;
		setRef(el);
		return () => setRef(null);
	});

	$effect(() => {
		if (!renaming) return;
		skipRenameBlur = false;
		draft = row.item.label;
		const frame = requestAnimationFrame(() => {
			inputEl?.focus();
			inputEl?.select();
		});
		return () => cancelAnimationFrame(frame);
	});

	const acceptsChildren = $derived(canContain(row.item));
	const isDragging = $derived(draggingId === row.item.id);
	const dropPosition = $derived(
		dropTarget?.id === row.item.id ? dropTarget.position : null
	);

	function runFromMenu(action: () => void) {
		return () => {
			onMenuOpenChange(false);
			action();
		};
	}

	const menuSnippet = $derived(
		renderMenu?.(row.item, {
			close: () => onMenuOpenChange(false),
			rename: () => {
				onMenuOpenChange(false);
				onRenameStart();
			},
			moves
		})
	);

	function handleClick(event: MouseEvent) {
		if (
			event.defaultPrevented ||
			dragged ||
			renaming ||
			row.item.disabled
		)
			return;
		if (acceptsChildren) onToggle();
		else onSelect();
	}

	function handleDoubleClick(event: MouseEvent) {
		if (acceptsChildren || row.item.disabled) return;
		event.preventDefault();
		onRenameStart();
	}

	function handleDragStart(event: DragEvent) {
		dragged = true;
		onDragStart(event, row.item.id);
	}

	function handleDragEnd() {
		onDragEnd();
		requestAnimationFrame(() => {
			dragged = false;
		});
	}

	function handleRenameKeyDown(event: KeyboardEvent) {
		event.stopPropagation();
		if (event.key === 'Enter') {
			skipRenameBlur = true;
			onRenameCommit(draft);
		}
		if (event.key === 'Escape') {
			skipRenameBlur = true;
			onRenameCancel();
		}
	}

	const DefaultIcon = $derived(
		row.item.kind === 'folder' || row.item.kind === 'project'
			? expanded
				? FolderOpen
				: Folder
			: row.item.kind === 'bookmark'
				? Bookmark
				: FileText
	);
</script>

{#snippet pencilIcon()}<Pencil class="size-3.5 shrink-0" />{/snippet}
{#snippet arrowUpIcon()}<ArrowUp class="size-3.5 shrink-0" />{/snippet}
{#snippet arrowDownIcon()}<ArrowDown class="size-3.5 shrink-0" />{/snippet}
{#snippet folderInputIcon()}<FolderInput class="size-3.5 shrink-0" />{/snippet}
{#snippet undoIcon()}<Undo2 class="size-3.5 shrink-0" />{/snippet}

{#snippet defaultMenu()}
	<ResourceMenuAction icon={pencilIcon} onSelect={runFromMenu(onRenameStart)}>
		{t('rename')}
	</ResourceMenuAction>
	{#if moves.up || moves.down || moves.into || moves.out}
		<div aria-hidden="true" class="my-1 h-px bg-border"></div>
	{/if}
	{#if moves.up}
		<ResourceMenuAction icon={arrowUpIcon} onSelect={runFromMenu(moves.up)}>
			{t('moveUp')}
		</ResourceMenuAction>
	{/if}
	{#if moves.down}
		<ResourceMenuAction icon={arrowDownIcon} onSelect={runFromMenu(moves.down)}>
			{t('moveDown')}
		</ResourceMenuAction>
	{/if}
	{#if moves.into}
		<ResourceMenuAction icon={folderInputIcon} onSelect={runFromMenu(moves.into.run)}>
			{t('moveInto', { target: moves.into.label })}
		</ResourceMenuAction>
	{/if}
	{#if moves.out}
		<ResourceMenuAction icon={undoIcon} onSelect={runFromMenu(moves.out)}>
			{t('moveOut')}
		</ResourceMenuAction>
	{/if}
{/snippet}

<div
	bind:this={rowEl}
	role="treeitem"
	aria-level={row.depth + 1}
	aria-selected={acceptsChildren ? undefined : active}
	aria-expanded={acceptsChildren ? expanded : undefined}
	aria-disabled={row.item.disabled || undefined}
	tabindex={focused ? 0 : -1}
	draggable={!row.item.disabled && !renaming}
	data-menu-open={menuOpen || undefined}
	data-drop={dropPosition ?? undefined}
	data-dragging={isDragging || undefined}
	onfocus={onFocus}
	onkeydown={onKeyDown}
	onclick={handleClick}
	ondblclick={handleDoubleClick}
	onmouseenter={() => (hovered = true)}
	onmouseleave={() => (hovered = false)}
	ondragstart={handleDragStart}
	ondragend={handleDragEnd}
	ondragover={(event) => onDragOver(event, row)}
	ondrop={onDrop}
	class={cn(
		'group/resource relative flex min-h-9 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl pr-3 text-sm outline-none',
		'text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
		'focus-visible:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
		'data-[menu-open=true]:bg-muted data-[menu-open=true]:text-foreground',
		'data-[dragging=true]:opacity-40',
		'data-[drop=inside]:bg-muted data-[drop=inside]:ring-1 data-[drop=inside]:ring-primary/45',
		'data-[drop=before]:before:absolute data-[drop=before]:before:-top-0.5 data-[drop=before]:before:right-2 data-[drop=before]:before:left-2 data-[drop=before]:before:h-0.5 data-[drop=before]:before:rounded-full data-[drop=before]:before:bg-primary',
		'data-[drop=after]:after:absolute data-[drop=after]:after:-bottom-0.5 data-[drop=after]:after:right-2 data-[drop=after]:after:left-2 data-[drop=after]:after:h-0.5 data-[drop=after]:after:rounded-full data-[drop=after]:after:bg-primary',
		!acceptsChildren && active && 'bg-muted text-foreground',
		row.item.disabled && 'cursor-not-allowed opacity-45'
	)}
	style="padding-left: {12 + row.depth * 16}px;"
>
	<span aria-hidden="true" class="grid size-5 shrink-0 place-items-center">
		{#if renderIcon}
			{@render renderIcon(row.item)}
		{:else}
			<DefaultIcon class="size-4" />
		{/if}
	</span>

	{#if renaming}
		<input
			bind:this={inputEl}
			bind:value={draft}
			aria-label={t('renameItem', { item: row.item.label })}
			draggable={false}
			onclick={(event) => event.stopPropagation()}
			ondblclick={(event) => event.stopPropagation()}
			onblur={() => {
				if (!skipRenameBlur) onRenameCommit(draft);
			}}
			onkeydown={handleRenameKeyDown}
			class="mx-1 h-7 min-w-0 flex-1 rounded-full border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
		/>
	{:else}
		<MarqueeLabel active={hovered || menuOpen}>{row.item.label}</MarqueeLabel>
	{/if}

	{#if !renaming && !row.item.disabled}
		<MorphPopover open={menuOpen} onOpenChange={onMenuOpenChange}>
			<MorphPopoverTrigger asChild>
				<button
					type="button"
					aria-label={t('actions', { item: row.item.label })}
					draggable={false}
					tabindex={-1}
					onclick={(event) => event.stopPropagation()}
					class={cn(
						// A finger never hovers, and this menu is the only path to
						// rename and move without a drag - keep it on screen there.
						'grid size-7 shrink-0 place-items-center rounded-full outline-none transition-opacity hover:bg-foreground/5 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/resource:opacity-100 group-data-[menu-open=true]/resource:opacity-100',
						canTouch ? 'opacity-100' : 'opacity-0'
					)}
				>
					<MoreHorizontal aria-hidden="true" class="size-4" />
				</button>
			</MorphPopoverTrigger>
			<MorphPopoverContent side="bottom" align="end" sideOffset={8} class="w-40 p-2">
				<div data-sidebar-resource-menu={row.item.id}>
					{#if menuSnippet}
						{@render menuSnippet()}
					{:else}
						{@render defaultMenu()}
					{/if}
				</div>
			</MorphPopoverContent>
		</MorphPopover>
	{/if}
</div>
