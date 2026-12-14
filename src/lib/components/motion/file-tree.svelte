<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { easeOut } from '../../easing';

	export type FileTreeItem = {
		/** Unique id, used for selection and in `expandedIds`. */
		value: string;
		/** Text shown on the row. */
		name: string;
		/** Whether the row is a file or a folder. */
		type: 'file' | 'folder';
		/** Child rows, for folders. */
		children?: FileTreeItem[];
		/** Replaces the default file/folder icon. */
		icon?: Snippet;
		/** Blocks selecting (and, for folders, expanding) the row. */
		disabled?: boolean;
		/** Classes merged onto the row. */
		className?: string;
	};

	export type FileTreeClassNames = {
		/** The tree root element. */
		tree?: string;
		/** Each file or folder row. */
		item?: string;
		/** The file or folder icon in a row. */
		icon?: string;
		/** The name text in a row. */
		label?: string;
	};

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const fileTreeMessages = {
		label: 'Files'
	};

	export type FileTreeMessages = typeof fileTreeMessages;

	export interface FileTreeProps {
		/** Rows to render, nested through each folder's `children`. */
		items: FileTreeItem[];
		/** The selected row's value, for controlled use (`bind:value`). */
		value?: string | null;
		/** The initially selected row's value when uncontrolled. Default: null */
		defaultValue?: string | null;
		/** Called with the row's value when a file or folder is selected. */
		onValueChange?: (value: string) => void;
		/** Values of the open folders, for controlled use (`bind:expandedIds`). */
		expandedIds?: string[];
		/** Values of the folders open at first when uncontrolled. Default: [] */
		defaultExpandedIds?: string[];
		/** Called with every open folder's value when a folder opens or closes. */
		onExpandedChange?: (expandedIds: string[]) => void;
		/** Accessible name for the tree. Default: "Files" */
		ariaLabel?: string;
		/** Override any built-in string. */
		labels?: Partial<FileTreeMessages>;
		/** Extra left padding per nesting level, in pixels. Default: 18 */
		indent?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for the tree, each row, its icon and its label. */
		classNames?: FileTreeClassNames;
	}

	type FlatFileTreeItem = {
		item: FileTreeItem;
		depth: number;
		parentId: string | null;
		position: number;
		setSize: number;
	};

	function flattenItems(
		list: FileTreeItem[],
		expanded: ReadonlySet<string>,
		depth = 0,
		parentId: string | null = null
	): FlatFileTreeItem[] {
		return list.flatMap((item, index) => {
			const row: FlatFileTreeItem = {
				item,
				depth,
				parentId,
				position: index + 1,
				setSize: list.length
			};
			if (item.type !== 'folder' || !expanded.has(item.value) || !item.children?.length) {
				return [row];
			}
			return [row, ...flattenItems(item.children, expanded, depth + 1, item.value)];
		});
	}

	function rowEnter(_node: HTMLElement, params: { reduce: boolean; delay: number }) {
		return {
			delay: params.delay,
			duration: params.reduce ? 0 : 220,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: translateY(${(1 - t) * -6}px);`
		};
	}

	function branchDraw(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 300,
			easing: easeOut,
			css: (t: number) => `opacity: ${t}; transform: scaleY(${t});`
		};
	}

	function iconSwap(_node: HTMLElement, params: { reduce: boolean; open: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (t: number) =>
				`opacity: ${t}; transform: scale(${0.75 + 0.25 * t}) rotate(${(1 - t) * (params.open ? -8 : 8)}deg);`
		};
	}
</script>

<script lang="ts">
	import { ChevronRight, File, Folder, FolderOpen } from 'lucide-svelte';
	import { Spring } from 'svelte/motion';
	import { flip } from 'svelte/animate';
	import { untrack } from 'svelte';
	import { SPRING_LAYOUT, SPRING_SWAP } from '../../ease';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		items,
		value: valueProp = $bindable(),
		defaultValue = null,
		onValueChange,
		expandedIds: expandedProp = $bindable(),
		defaultExpandedIds = [],
		onExpandedChange,
		ariaLabel,
		labels,
		indent = 18,
		class: className,
		classNames
	}: FileTreeProps = $props();

	const t = useMessages('fileTree', fileTreeMessages, () => labels);
	const reduce = useReducedMotion();

	let internalValue = $state<string | null>(untrack(() => defaultValue));
	let internalExpanded = $state<string[]>(untrack(() => [...defaultExpandedIds]));
	const selectedId = $derived(valueProp === undefined ? internalValue : valueProp);
	const currentExpandedIds = $derived(expandedProp === undefined ? internalExpanded : expandedProp);
	const expandedSet = $derived(new Set(currentExpandedIds));
	const rows = $derived(flattenItems(items, expandedSet));

	let focusedId = $state<string | null>(null);
	// The roving tab stop: the focused row while it is still shown, otherwise
	// the first row, so the tree always has exactly one tabbable row.
	const focusedRow = $derived(
		focusedId !== null && rows.some((row) => row.item.value === focusedId)
			? focusedId
			: (rows[0]?.item.value ?? null)
	);

	let rootEl = $state<HTMLDivElement | null>(null);
	const rowRefs = new Map<string, HTMLButtonElement>();
	function rowRef(node: HTMLButtonElement, value: string) {
		rowRefs.set(value, node);
		let currentValue = value;
		return {
			update(nextValue: string) {
				if (nextValue === currentValue) return;
				if (rowRefs.get(currentValue) === node) rowRefs.delete(currentValue);
				currentValue = nextValue;
				rowRefs.set(currentValue, node);
			},
			destroy() {
				if (rowRefs.get(currentValue) === node) rowRefs.delete(currentValue);
			}
		};
	}

	function focusRow(id: string) {
		focusedId = id;
		const row = rowRefs.get(id);
		if (row) row.focus();
		else requestAnimationFrame(() => rowRefs.get(id)?.focus());
	}

	function selectItem(item: FileTreeItem) {
		if (item.disabled) return;
		if (valueProp === undefined) internalValue = item.value;
		else valueProp = item.value;
		onValueChange?.(item.value);
	}

	function setExpanded(next: string[]) {
		if (expandedProp === undefined) internalExpanded = next;
		else expandedProp = next;
		onExpandedChange?.(next);
	}

	function toggleFolder(id: string) {
		const next = new Set(currentExpandedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		setExpanded(Array.from(next));
	}

	function activateRow(row: FlatFileTreeItem) {
		if (row.item.disabled) return;
		selectItem(row.item);
		if (row.item.type === 'folder') toggleFolder(row.item.value);
	}

	function handleKeyDown(event: KeyboardEvent, row: FlatFileTreeItem) {
		const index = rows.findIndex((candidate) => candidate.item.value === row.item.value);
		const previous = rows[index - 1];
		const next = rows[index + 1];
		const isFolder = row.item.type === 'folder';
		const isOpen = expandedSet.has(row.item.value);

		if (event.key === 'ArrowDown' && next) {
			event.preventDefault();
			focusRow(next.item.value);
		} else if (event.key === 'ArrowUp' && previous) {
			event.preventDefault();
			focusRow(previous.item.value);
		} else if (event.key === 'Home' && rows[0]) {
			event.preventDefault();
			focusRow(rows[0].item.value);
		} else if (event.key === 'End' && rows.at(-1)) {
			event.preventDefault();
			focusRow(rows.at(-1)?.item.value ?? row.item.value);
		} else if (event.key === 'ArrowRight' && isFolder) {
			event.preventDefault();
			if (!isOpen && !row.item.disabled) toggleFolder(row.item.value);
			else if (next?.parentId === row.item.value) focusRow(next.item.value);
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			if (isFolder && isOpen && !row.item.disabled) toggleFolder(row.item.value);
			else if (row.parentId) focusRow(row.parentId);
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			activateRow(row);
		}
	}

	// Hover/focus pill (the SharedLayoutBg glide): springs between rows.
	let pillId = $state<string | null>(null);
	let hoveredId = $state<string | null>(null);
	let pillReady = $state(false);
	const pillOpts = {
		stiffness: SPRING_LAYOUT.stiffness / SPRING_LAYOUT.mass,
		damping: SPRING_LAYOUT.damping / SPRING_LAYOUT.mass
	};
	const pillX = new Spring(0, pillOpts);
	const pillY = new Spring(0, pillOpts);
	const pillW = new Spring(0, pillOpts);
	const pillH = new Spring(0, pillOpts);

	function measurePill() {
		const root = rootEl;
		const id = pillId;
		if (!root || !id) return;
		const button = rowRefs.get(id);
		if (!button) return;
		const rootRect = root.getBoundingClientRect();
		const btnRect = button.getBoundingClientRect();
		const x = btnRect.left - rootRect.left + root.scrollLeft;
		const y = btnRect.top - rootRect.top + root.scrollTop;
		if (untrack(() => pillReady) === false || reduce.current) {
			void pillX.set(x, { instant: true });
			void pillY.set(y, { instant: true });
			void pillW.set(btnRect.width, { instant: true });
			void pillH.set(btnRect.height, { instant: true });
		} else {
			pillX.target = x;
			pillY.target = y;
			pillW.target = btnRect.width;
			pillH.target = btnRect.height;
		}
		pillReady = true;
	}

	$effect(() => {
		const root = rootEl;
		void pillId;
		void rows;
		void indent;
		if (!root || !pillId) {
			pillReady = false;
			return;
		}
		measurePill();
		const observer = new ResizeObserver(() => measurePill());
		observer.observe(root);
		return () => observer.disconnect();
	});

	// Chevron springs, one per folder row (folded SPRING_SWAP).
	const chevronSprings = new Map<string, Spring<number>>();
	function chevronSpring(id: string): Spring<number> {
		let spring = chevronSprings.get(id);
		if (!spring) {
			spring = new Spring(0, {
				stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
				damping: SPRING_SWAP.damping / SPRING_SWAP.mass
			});
			chevronSprings.set(id, spring);
		}
		return spring;
	}
	$effect(() => {
		for (const row of rows) {
			const open = row.item.type === 'folder' && expandedSet.has(row.item.value);
			const spring = chevronSpring(row.item.value);
			if (reduce.current) void spring.set(open ? 90 : 0, { instant: true });
			else spring.target = open ? 90 : 0;
		}
	});
</script>

<div
	bind:this={rootEl}
	role="tree"
	tabindex={-1}
	aria-label={ariaLabel ?? t('label')}
	aria-multiselectable={false}
	onmouseleave={() => {
		hoveredId = null;
		const active = document.activeElement;
		if (!(active instanceof Node && rootEl?.contains(active))) pillId = null;
	}}
	onfocusout={(event) => {
		const next = event.relatedTarget;
		if (next instanceof Node && rootEl?.contains(next)) return;
		if (hoveredId === null) pillId = null;
	}}
	class={cn('relative min-w-0', className, classNames?.tree)}
>
	{#if pillReady && pillId}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute top-0 left-0 h-9 rounded-full bg-muted"
			style="width: {pillW.current}px; height: {pillH.current}px; transform: translate({pillX.current}px, {pillY.current}px);"
		></span>
	{/if}
	{#each rows as row (row.item.value)}
		{@const isFolder = row.item.type === 'folder'}
		{@const isOpen = isFolder && expandedSet.has(row.item.value)}
		{@const isSelected = selectedId === row.item.value}
		{@const itemIcon = row.item.icon}
		<div animate:flip={{ duration: reduce.current ? 0 : 220, easing: easeOut }}>
			<div in:rowEnter={{ reduce: reduce.current, delay: Math.min(row.position * 25, 100) }}>
				<button
					use:rowRef={row.item.value}
					type="button"
					role="treeitem"
					aria-level={row.depth + 1}
					aria-posinset={row.position}
					aria-setsize={row.setSize}
					aria-selected={isSelected}
					aria-expanded={isFolder ? isOpen : undefined}
					aria-disabled={row.item.disabled || undefined}
					tabindex={focusedRow === row.item.value ? 0 : -1}
					onfocus={() => {
						focusedId = row.item.value;
						pillId = row.item.value;
					}}
					onmouseenter={() => {
						hoveredId = row.item.value;
						pillId = row.item.value;
					}}
					onmouseleave={() => {
						if (hoveredId === row.item.value) hoveredId = null;
					}}
					onkeydown={(event) => handleKeyDown(event, row)}
					onclick={() => activateRow(row)}
					class={cn(
						'group/file-tree relative flex h-9 w-full items-center gap-2 overflow-hidden rounded-full pr-3 text-left text-sm text-muted-foreground outline-none',
						'transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
						'aria-disabled:cursor-not-allowed',
						row.item.disabled && 'opacity-[0.42]',
						isSelected && 'bg-muted font-medium text-foreground',
						classNames?.item,
						row.item.className
					)}
					style="padding-left: {12 + row.depth * indent}px;"
				>
					{#if row.depth > 0}
						<span
							aria-hidden="true"
							in:branchDraw={{ reduce: reduce.current }}
							class="absolute top-0 bottom-0 w-px origin-top bg-border/70"
							style="left: {20 + (row.depth - 1) * indent}px;"
						></span>
					{/if}
					<span
						aria-hidden="true"
						class={cn(
							'relative z-10 grid size-4 shrink-0 place-items-center',
							!isFolder && 'opacity-0'
						)}
						style="transform: rotate({chevronSpring(row.item.value).current}deg);"
					>
						<ChevronRight class="size-3.5" />
					</span>
					<span
						aria-hidden="true"
						class={cn(
							'relative z-10 grid size-4 shrink-0 place-items-center text-muted-foreground transition-colors group-hover/file-tree:text-foreground',
							isFolder && isOpen && 'text-foreground',
							classNames?.icon
						)}
					>
						{#if itemIcon}
							{@render itemIcon()}
						{:else if !isFolder}
							<File class="size-4" />
						{:else if reduce.current}
							{#if isOpen}
								<FolderOpen class="size-4" />
							{:else}
								<Folder class="size-4" />
							{/if}
						{:else}
							<span class="relative block size-4">
								{#key isOpen ? 'open' : 'closed'}
									<span
										in:iconSwap={{ reduce: reduce.current, open: isOpen }}
										out:iconSwap={{ reduce: reduce.current, open: isOpen }}
										class="absolute inset-0 grid place-items-center"
									>
										{#if isOpen}
											<FolderOpen class="size-4" />
										{:else}
											<Folder class="size-4" />
										{/if}
									</span>
								{/key}
							</span>
						{/if}
					</span>
					<span class={cn('relative z-10 min-w-0 flex-1 truncate', classNames?.label)}>
						{row.item.name}
					</span>
				</button>
			</div>
		</div>
	{/each}
</div>
