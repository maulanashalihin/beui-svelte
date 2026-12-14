<script lang="ts" module>
	import type { AISidebarMessages } from './ai-sidebar/messages';
	import type { SidebarResourceDropPosition } from './ai-sidebar/types';

	export { aiSidebarMessages } from './ai-sidebar/messages';
	export type { AISidebarMessages };
	export type {
		AISidebarProps,
		SidebarResource,
		SidebarResourceDropPosition,
		SidebarResourceKind,
		SidebarResourceMenuControls,
		SidebarResourceMove,
		SidebarResourceMoveCommands
	} from './ai-sidebar/types';

	const MOVED_MESSAGE = {
		before: 'movedBefore',
		inside: 'movedInside',
		after: 'movedAfter'
	} as const satisfies Record<SidebarResourceDropPosition, keyof AISidebarMessages>;
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { cn } from '../../utils';
	import { aiSidebarMessages as aiSidebarDefaults } from './ai-sidebar/messages';
	import type { Translate } from './ai-sidebar/messages';
	import ResourceRow from './ai-sidebar/resource-row.svelte';
	import {
		canContain,
		containsResource,
		findResource,
		flattenResources,
		moveResource,
		renameResource
	} from './ai-sidebar/tree';
	import type {
		AISidebarProps,
		DropTarget,
		FlatResource,
		SidebarResource,
		SidebarResourceMove,
		SidebarResourceMoveCommands
	} from './ai-sidebar/types';

	let {
		items: itemsProp = $bindable(),
		defaultItems = [],
		onItemsChange,
		onMove,
		onMoveError,
		onRename,
		activeId: activeIdProp = $bindable(),
		defaultActiveId = null,
		onActiveChange,
		defaultExpandedIds = [],
		renderIcon,
		renderMenu,
		ariaLabel,
		class: className,
		labels
	}: AISidebarProps = $props();

	const t: Translate = useMessages('aiSidebar', aiSidebarDefaults, () => labels);

	let internalItems = $state<SidebarResource[]>(untrack(() => defaultItems));
	// A move shows at once. When `items` is controlled, it shows on top of the
	// items it was made from until the parent passes new ones.
	let optimistic = $state<{ base: SidebarResource[]; items: SidebarResource[] } | null>(
		null
	);
	let internalActiveId = $state<string | null>(untrack(() => defaultActiveId));
	let expandedIds = $state<Set<string>>(untrack(() => new Set(defaultExpandedIds)));
	let focusedId = $state<string | null>(untrack(() => activeIdProp ?? defaultActiveId));
	let draggingId = $state<string | null>(null);
	let dropTarget = $state<DropTarget | null>(null);
	let menuOpenId = $state<string | null>(null);
	let renamingId = $state<string | null>(null);
	let announcement = $state('');

	const rowRefs = new Map<string, HTMLDivElement>();
	let movePending = false;

	$effect(() => {
		if (itemsProp !== undefined && optimistic && optimistic.base !== itemsProp)
			optimistic = null;
	});

	const renderedItems = $derived(
		itemsProp === undefined
			? internalItems
			: optimistic?.base === itemsProp
				? optimistic.items
				: itemsProp
	);
	const selectedId = $derived(
		activeIdProp !== undefined ? activeIdProp : internalActiveId
	);

	const flat = $derived(flattenResources(renderedItems, expandedIds));

	// Which row carries the roving tabindex is resolved reactively, never in a
	// passive effect: an effect lands after the browser paints, so the first
	// commit would have no tabbable row and Tab would skip the whole tree.
	const focusedRow = $derived(
		focusedId !== null && flat.some((row) => row.item.id === focusedId)
			? focusedId
			: (flat[0]?.item.id ?? null)
	);

	$effect(() => {
		if (!menuOpenId) return;
		const frame = requestAnimationFrame(() => {
			const menus = Array.from(
				document.querySelectorAll<HTMLElement>('[data-sidebar-resource-menu]')
			);
			menus
				.find((menu) => menu.dataset.sidebarResourceMenu === menuOpenId)
				?.querySelector<HTMLElement>('button, a[href]')
				?.focus();
		});
		return () => cancelAnimationFrame(frame);
	});

	function updateItems(next: SidebarResource[]) {
		if (itemsProp === undefined) internalItems = next;
		else optimistic = next === itemsProp ? null : { base: itemsProp, items: next };
		onItemsChange?.(next);
	}

	async function performMove(move: SidebarResourceMove) {
		if (movePending) {
			announcement = t('movePending');
			return;
		}
		const before = renderedItems;
		const next = moveResource(before, move);
		if (!next || next === before) return;

		movePending = true;
		updateItems(next);
		dropTarget = null;
		draggingId = null;
		const moved = findResource(before, move.itemId);
		const target = move.targetId ? findResource(before, move.targetId) : null;
		const item = moved?.label ?? t('unnamedItem');
		announcement = target
			? t(MOVED_MESSAGE[move.position], { item, target: target.label })
			: t('movedToTop', { item });

		try {
			await onMove?.(move);
		} catch (error) {
			updateItems(before);
			announcement = t('moveFailed', { item });
			onMoveError?.(error, move);
		} finally {
			movePending = false;
		}
	}

	function focusRow(id: string) {
		focusedId = id;
		requestAnimationFrame(() => rowRefs.get(id)?.focus());
	}

	function select(id: string) {
		if (activeIdProp === undefined) internalActiveId = id;
		else activeIdProp = id;
		onActiveChange?.(id);
	}

	function toggle(id: string) {
		const next = new Set(expandedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		expandedIds = next;
	}

	// The same four moves `Alt+Shift+Arrow` performs, handed to the row menu so
	// they survive on a device with no drag and no modifier keys.
	function moveCommands(row: FlatResource): SidebarResourceMoveCommands {
		if (row.item.disabled) return {};
		const index = flat.findIndex(({ item }) => item.id === row.item.id);
		const previous = flat[index - 1];
		const next = flat[index + 1];
		const parentId = row.parentId;
		const commands: SidebarResourceMoveCommands = {};

		if (previous) {
			commands.up = () =>
				void performMove({
					itemId: row.item.id,
					targetId: previous.item.id,
					position: 'before'
				});
		}
		if (next) {
			commands.down = () =>
				void performMove({
					itemId: row.item.id,
					targetId: next.item.id,
					position: 'after'
				});
		}
		// Only offer the reparent when it lands somewhere new - the row above a
		// folder's first child is the folder it already lives in.
		if (previous && canContain(previous.item) && previous.item.id !== parentId) {
			commands.into = {
				label: previous.item.label,
				run: () => {
					expandedIds = new Set(expandedIds).add(previous.item.id);
					void performMove({
						itemId: row.item.id,
						targetId: previous.item.id,
						position: 'inside'
					});
				}
			};
		}
		if (parentId) {
			commands.out = () =>
				void performMove({
					itemId: row.item.id,
					targetId: parentId,
					position: 'after'
				});
		}

		return commands;
	}

	function handleKeyDown(event: KeyboardEvent, row: FlatResource) {
		const index = flat.findIndex(({ item }) => item.id === row.item.id);
		const previous = flat[index - 1];
		const next = flat[index + 1];
		const moveModifier = event.altKey && event.shiftKey;

		if (event.key === 'ArrowDown' && !moveModifier && next) {
			event.preventDefault();
			focusRow(next.item.id);
			return;
		}
		if (event.key === 'ArrowUp' && !moveModifier && previous) {
			event.preventDefault();
			focusRow(previous.item.id);
			return;
		}
		if (event.key === 'Home' && flat[0]) {
			event.preventDefault();
			focusRow(flat[0].item.id);
			return;
		}
		if (event.key === 'End' && flat.at(-1)) {
			event.preventDefault();
			focusRow(flat.at(-1)?.item.id ?? row.item.id);
			return;
		}

		if (row.item.disabled) {
			if (event.key === 'ArrowLeft' && row.parentId) {
				event.preventDefault();
				focusRow(row.parentId);
			} else if (
				moveModifier ||
				['ArrowRight', 'Enter', ' ', 'F2', 'ContextMenu'].includes(event.key) ||
				(event.shiftKey && event.key === 'F10')
			) {
				event.preventDefault();
			}
			return;
		}

		if (moveModifier && event.key === 'ArrowUp' && previous) {
			event.preventDefault();
			void performMove({
				itemId: row.item.id,
				targetId: previous.item.id,
				position: 'before'
			});
			return;
		}
		if (moveModifier && event.key === 'ArrowDown' && next) {
			event.preventDefault();
			void performMove({
				itemId: row.item.id,
				targetId: next.item.id,
				position: 'after'
			});
			return;
		}
		if (
			moveModifier &&
			event.key === 'ArrowRight' &&
			previous &&
			canContain(previous.item)
		) {
			event.preventDefault();
			expandedIds = new Set(expandedIds).add(previous.item.id);
			void performMove({
				itemId: row.item.id,
				targetId: previous.item.id,
				position: 'inside'
			});
			return;
		}
		if (moveModifier && event.key === 'ArrowLeft' && row.parentId) {
			event.preventDefault();
			void performMove({
				itemId: row.item.id,
				targetId: row.parentId,
				position: 'after'
			});
			return;
		}

		if (event.key === 'ArrowRight' && canContain(row.item)) {
			event.preventDefault();
			if (!expandedIds.has(row.item.id)) toggle(row.item.id);
			else if (next?.parentId === row.item.id) focusRow(next.item.id);
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			if (expandedIds.has(row.item.id)) toggle(row.item.id);
			else if (row.parentId) focusRow(row.parentId);
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			if (canContain(row.item)) toggle(row.item.id);
			else select(row.item.id);
		} else if (event.key === 'F2') {
			event.preventDefault();
			renamingId = row.item.id;
		} else if (
			event.key === 'ContextMenu' ||
			(event.shiftKey && event.key === 'F10')
		) {
			event.preventDefault();
			menuOpenId = row.item.id;
		}
	}
</script>

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
	role="tree"
	aria-label={ariaLabel ?? t('label')}
	aria-multiselectable={false}
	ondragover={(event) => {
		if (!draggingId || event.target !== event.currentTarget) return;
		event.preventDefault();
		dropTarget = { id: null, position: 'after' };
	}}
	ondrop={(event) => {
		event.preventDefault();
		if (draggingId && dropTarget) {
			void performMove({
				itemId: draggingId,
				targetId: dropTarget.id,
				position: dropTarget.position
			});
		}
	}}
	class={cn(
		'relative flex min-w-0 flex-col gap-0.5 [overflow-anchor:none] group-data-[state=collapsed]/sidebar:hidden',
		draggingId && 'select-none pb-9',
		className
	)}
>
	{#each flat as row (row.item.id)}
		{#snippet rowIcon(item: SidebarResource)}
			{#if renderIcon}{@const _iconSnippet = renderIcon(item) as import('svelte').Snippet}{@render _iconSnippet()}{/if}
		{/snippet}
		<ResourceRow
			{row}
			active={selectedId === row.item.id}
			expanded={expandedIds.has(row.item.id)}
			focused={focusedRow === row.item.id}
			{draggingId}
			{dropTarget}
			menuOpen={menuOpenId === row.item.id}
			moves={moveCommands(row)}
			renaming={renamingId === row.item.id}
			onFocus={() => (focusedId = row.item.id)}
			onSelect={() => select(row.item.id)}
			onToggle={() => toggle(row.item.id)}
			onKeyDown={(event) => handleKeyDown(event, row)}
			onRenameStart={() => (renamingId = row.item.id)}
			onRenameCancel={() => (renamingId = null)}
			onRenameCommit={(label) => {
				const trimmed = label.trim();
				renamingId = null;
				if (!trimmed || trimmed === row.item.label) return;
				const before = renderedItems;
				updateItems(renameResource(before, row.item.id, trimmed));
				void Promise.resolve(onRename?.(row.item, trimmed)).catch(() => {
					updateItems(before);
					announcement = t('renameFailed', { item: row.item.label });
				});
			}}
			onMenuOpenChange={(open) => {
				menuOpenId = open ? row.item.id : null;
				if (!open) focusRow(row.item.id);
			}}
			onDragStart={(event, id) => {
				draggingId = id;
				if (event.dataTransfer) {
					event.dataTransfer.effectAllowed = 'move';
					event.dataTransfer.setData('text/plain', id);
				}
			}}
			onDragEnd={() => {
				draggingId = null;
				dropTarget = null;
			}}
			onDragOver={(event, targetRow) => {
				if (!draggingId || draggingId === targetRow.item.id) return;
				const source = findResource(renderedItems, draggingId);
				if (source && containsResource(source, targetRow.item.id)) return;
				event.preventDefault();
				event.stopPropagation();
				const rect = (event.currentTarget as HTMLDivElement).getBoundingClientRect();
				const ratio = (event.clientY - rect.top) / rect.height;
				const position =
					!targetRow.item.disabled &&
					canContain(targetRow.item) &&
					ratio >= 0.25 &&
					ratio <= 0.75
						? 'inside'
						: ratio < 0.5
							? 'before'
							: 'after';
				dropTarget = { id: targetRow.item.id, position };
			}}
			onDrop={(event) => {
				event.preventDefault();
				event.stopPropagation();
				if (draggingId && dropTarget) {
					void performMove({
						itemId: draggingId,
						targetId: dropTarget.id,
						position: dropTarget.position
					});
				}
			}}
			renderIcon={renderIcon ? rowIcon : undefined}
			{renderMenu}
			{t}
			setRef={(node) => {
				if (node) rowRefs.set(row.item.id, node);
				else rowRefs.delete(row.item.id);
			}}
		/>
	{/each}

	{#if draggingId}
		<div
			aria-hidden="true"
			data-active={dropTarget?.id === null || undefined}
			class="absolute inset-x-1 bottom-0 flex h-8 items-center justify-center rounded-lg border border-dashed border-border text-[11px] text-muted-foreground data-[active=true]:border-primary/50 data-[active=true]:bg-muted data-[active=true]:text-foreground"
		>
			{t('moveToTop')}
		</div>
	{/if}
</div>
<span class="sr-only" aria-live="polite">
	{announcement}
</span>
