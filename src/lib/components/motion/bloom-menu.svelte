<script lang="ts" module>
	import type { Snippet } from 'svelte';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const bloomMenuMessages = {
		create: 'Create',
		close: 'Close menu',
		doc: 'Doc',
		board: 'Board',
		table: 'Table',
		folder: 'Folder',
		reminder: 'Reminder',
		link: 'Link'
	};

	export type BloomMenuMessages = typeof bloomMenuMessages;

	export type BloomMenuItem = {
		/** Text under the icon. Also the item's key and the value sent to `onSelect`. */
		label: string;
		/** Icon drawn above the label. */
		icon: Snippet;
	};

	export interface BloomMenuProps {
		/** Grid items, each with a label and icon. Defaults to 6 create actions. */
		items?: BloomMenuItem[];
		/** Called with the item's label when an item is picked. The menu then closes. */
		onSelect?: (label: string) => void;
		/** Override any built-in string. */
		labels?: Partial<BloomMenuMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	// Default items keep their English label as the id and `onSelect` value;
	// only the visible text is translated.
	const ITEM_MESSAGE: Record<string, keyof BloomMenuMessages> = {
		Doc: 'doc',
		Board: 'board',
		Table: 'table',
		Folder: 'folder',
		Reminder: 'reminder',
		Link: 'link'
	};

	const COLS = 3;

	function panelInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 150 : 320,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${0.82 + 0.18 * t});`
		};
	}

	function triggerInOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 150 : 200,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${1.06 - 0.06 * t});`
		};
	}
</script>

<script lang="ts">
	import {
		Bell,
		FileText,
		FolderClosed,
		LayoutGrid,
		Link,
		Plus,
		Table,
		X
	} from 'lucide-svelte';
	import { Spring, Tween } from 'svelte/motion';
	import { tick, untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { SPRING_PRESS, SPRING_SWAP } from '../../ease';
	import { useDismiss } from '../../hooks/use-dismiss.svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useOnOpen } from '../../hooks/use-on-open.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { useRowCursor } from '../../hooks/use-row-cursor.svelte';
	import { cn } from '../../utils';

	let { items: itemsProp, onSelect, labels, class: className }: BloomMenuProps = $props();

	const t = useMessages('bloomMenu', bloomMenuMessages, () => labels);
	const reduce = useReducedMotion();
	const baseId = untrack(() => `beui-bloom-${Math.random().toString(36).slice(2, 10)}`);
	const menuId = `${baseId}-menu`;

	let open = $state(false);
	let rootEl = $state<HTMLDivElement | null>(null);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	// Set when the menu closes holding focus: the trigger is unmounted while
	// open, so focus can only go back once it has mounted again.
	let restoreFocus = false;

	const defaultItems: BloomMenuItem[] = [
		{ label: 'Doc', icon: docIcon },
		{ label: 'Board', icon: boardIcon },
		{ label: 'Table', icon: tableIcon },
		{ label: 'Folder', icon: folderIcon },
		{ label: 'Reminder', icon: reminderIcon },
		{ label: 'Link', icon: linkIcon }
	];
	const items = $derived(itemsProp ?? defaultItems);
	const isDefaultItems = $derived(itemsProp === undefined);

	// The roving tab stop, resolved during render. Opening starts on the first
	// item; arrow keys walk the grid from there.
	const rows = $derived(items.map((item) => ({ id: item.label })));
	const cursor = useRowCursor(
		() => rows,
		() => ''
	);
	useOnOpen(
		() => open,
		() => cursor.moveTo(null)
	);
	const activeId = $derived(rows[cursor.activeIndex]?.id);

	function close(returnFocus: boolean) {
		if (returnFocus && rootEl?.contains(document.activeElement)) restoreFocus = true;
		open = false;
	}

	$effect(() => {
		if (open) {
			if (activeId !== undefined) {
				void tick().then(() => {
					if (!open) return;
					const buttons = rootEl?.querySelectorAll<HTMLButtonElement>('[data-bloom-item]');
					const target = buttons
						? Array.from(buttons).find((button) => button.dataset.bloomItem === activeId)
						: undefined;
					target?.focus({ preventScroll: true });
				});
			}
			return;
		}
		if (!restoreFocus) return;
		restoreFocus = false;
		triggerEl?.focus();
	});

	function onGridKeyDown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		const last = rows.length - 1;
		const step: Record<string, number> = {
			ArrowRight: 1,
			ArrowLeft: -1,
			ArrowDown: COLS,
			ArrowUp: -COLS
		};
		let next: number | null = null;
		if (event.key in step) {
			const target = cursor.activeIndex + step[event.key];
			next = target < 0 || target > last ? cursor.activeIndex : target;
		} else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = last;
		if (next === null) return;
		event.preventDefault();
		cursor.moveTo(rows[next].id);
	}

	useDismiss({
		open: () => open,
		onDismiss: (reason) => (reason === 'escape' ? close(true) : (open = false)),
		isInside: (target) => Boolean(rootEl?.contains(target))
	});

	// Trigger press feedback.
	const pressScale = new Spring(1, {
		stiffness: SPRING_PRESS.stiffness / SPRING_PRESS.mass,
		damping: SPRING_PRESS.damping / SPRING_PRESS.mass
	});
	let pressed = $state(false);
	$effect(() => {
		pressScale.target = pressed && !reduce.current ? 0.97 : 1;
	});

	// Iris reveal and header fade, driven as tweens so their delays survive
	// the panel mounting in the same commit that starts them.
	const iris = new Tween(0, { duration: 450, easing: easeOut });
	const headerOpacity = new Tween(0, { duration: 200, easing: easeOut });

	// Per-item entrance: radial stagger from the grid center, spring physics
	// folded from SPRING_SWAP (React animated opacity/scale/blur per item).
	const itemOpts = {
		stiffness: SPRING_SWAP.stiffness / SPRING_SWAP.mass,
		damping: SPRING_SWAP.damping / SPRING_SWAP.mass
	};
	type ItemMotion = { p: Spring<number> };
	const itemMotions = new Map<string, ItemMotion>();
	function itemMotion(id: string, initial: number): ItemMotion {
		let motion = itemMotions.get(id);
		if (!motion) {
			motion = { p: new Spring(initial, itemOpts) };
			itemMotions.set(id, motion);
		}
		return motion;
	}
	function itemStyle(motion: ItemMotion): string {
		const p = motion.p.current;
		if (reduce.current) return `opacity: ${p};`;
		return `opacity: ${p}; transform: scale(${0.85 + 0.15 * p}); filter: blur(${6 * (1 - p)}px);`;
	}

	let itemTimers: ReturnType<typeof setTimeout>[] = [];

	$effect(() => {
		const isOpen = open;
		const isReduce = reduce.current;
		if (!isOpen) {
			iris.set(0, { duration: 0 });
			headerOpacity.set(0, { duration: 0 });
			for (const motion of itemMotions.values()) {
				void motion.p.set(0, { instant: true });
			}
			return;
		}
		iris.set(1, { duration: isReduce ? 0 : 450, delay: isReduce ? 0 : 80, easing: easeOut });
		headerOpacity.set(1, {
			duration: isReduce ? 0 : 200,
			delay: isReduce ? 0 : 120,
			easing: easeOut
		});
		items.forEach((item, i) => {
			const rowCount = Math.ceil(items.length / COLS);
			const col = i % COLS;
			const row = Math.floor(i / COLS);
			const dist = Math.hypot(col - (COLS - 1) / 2, row - (rowCount - 1) / 2);
			const motion = itemMotion(item.label, isReduce ? 1 : 0);
			if (isReduce) {
				void motion.p.set(1, { instant: true });
				return;
			}
			const timer = setTimeout(
				() => (motion.p.target = 1),
				100 + dist * 70
			);
			// Cleaned up by the effect return below via the shared list.
			itemTimers.push(timer);
		});
		return () => {
			for (const timer of itemTimers) clearTimeout(timer);
			itemTimers = [];
		};
	});
</script>

{#snippet docIcon()}<FileText class="h-5 w-5" />{/snippet}
{#snippet boardIcon()}<LayoutGrid class="h-5 w-5" />{/snippet}
{#snippet tableIcon()}<Table class="h-5 w-5" />{/snippet}
{#snippet folderIcon()}<FolderClosed class="h-5 w-5" />{/snippet}
{#snippet reminderIcon()}<Bell class="h-5 w-5" />{/snippet}
{#snippet linkIcon()}<Link class="h-5 w-5" />{/snippet}

<div bind:this={rootEl} class={cn('relative inline-flex', className)}>
	<!-- spacer fixes the anchor to the trigger size -->
	<div class="h-11 w-36" aria-hidden="true"></div>

	<!-- Centering box sized to the OPEN panel and centered on the trigger, so
	     both states share its center and the panel grows from the middle out. -->
	<div
		class="pointer-events-none absolute top-1/2 left-1/2 z-30 grid h-[300px] w-[min(86vw,420px)] -translate-x-1/2 -translate-y-1/2 place-items-center [&>*]:pointer-events-auto"
	>
		{#if open}
			<div
				onfocusout={(event) => {
					// Focus leaving the open menu closes it, as a click outside does.
					const next = event.relatedTarget;
					if (next instanceof Node && !rootEl?.contains(next)) close(false);
				}}
				style="border-radius: 24px;"
				in:panelInOut={{ reduce: reduce.current }}
				out:panelInOut={{ reduce: reduce.current }}
				class="w-[min(86vw,420px)] overflow-hidden border border-border bg-card"
			>
				<div style="opacity: {reduce.current ? 1 : Math.max(0, Math.min(1, headerOpacity.current))};">
					<div class="flex items-center justify-between border-b border-border px-4 py-3">
						<span id={`${menuId}-label`} class="text-sm font-medium text-muted-foreground">
							{t('create')}
						</span>
						<button
							type="button"
							onclick={() => close(true)}
							aria-label={t('close')}
							class="rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							<X class="h-4 w-4" />
						</button>
					</div>

					<!-- Iris reveal: start as a small box at the grid center and open
					     outward to all four corners. -->
					<!-- svelte-ignore a11y_interactive_supports_focus -->
					<div
						id={menuId}
						role="menu"
						aria-labelledby={`${menuId}-label`}
						onkeydown={onGridKeyDown}
						style={reduce.current
							? undefined
							: `clip-path: inset(${45 * (1 - iris.current)}% ${34 * (1 - iris.current)}% ${45 * (1 - iris.current)}% ${34 * (1 - iris.current)}%);`}
						class="grid grid-cols-3"
					>
						{#each items as item, i (item.label)}
							{@const rowsCount = Math.ceil(items.length / COLS)}
							{@const col = i % COLS}
							{@const row = Math.floor(i / COLS)}
							<button
								type="button"
								role="menuitem"
								tabindex={item.label === activeId ? 0 : -1}
								data-bloom-item={item.label}
								onfocus={() => cursor.moveTo(item.label)}
								onclick={() => {
									onSelect?.(item.label);
									close(true);
								}}
								class={cn(
									'flex items-center justify-center px-3 py-6 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:bg-muted/60 focus-visible:text-foreground',
									col !== COLS - 1 && 'border-r border-border',
									row < rowsCount - 1 && 'border-b border-border'
								)}
							>
								<span
									class="flex flex-col items-center gap-2 will-change-[opacity,filter,transform]"
									style={itemStyle(itemMotion(item.label, open && !reduce.current ? 0 : 1))}
								>
									{@render item.icon()}
									<span class="text-sm font-medium">
										{isDefaultItems
											? t(ITEM_MESSAGE[item.label] ?? 'doc')
											: item.label}
									</span>
								</span>
							</button>
						{/each}
					</div>
				</div>
			</div>
		{:else}
			<button
				bind:this={triggerEl}
				type="button"
				style="border-radius: 22px; transform: scale({pressScale.current});"
				in:triggerInOut={{ reduce: reduce.current }}
				out:triggerInOut={{ reduce: reduce.current }}
				onclick={() => (open = true)}
				onpointerdown={() => (pressed = true)}
				onpointerup={() => (pressed = false)}
				onpointerleave={() => (pressed = false)}
				onpointercancel={() => (pressed = false)}
				aria-haspopup="menu"
				aria-expanded={open}
				onkeydown={(event) => {
					if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
						event.preventDefault();
						open = true;
					}
				}}
				class="inline-flex h-11 w-36 items-center justify-center border border-border bg-card text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span class="inline-flex items-center gap-2 whitespace-nowrap">
					{t('create')}
					<Plus class="h-4 w-4" />
				</span>
			</button>
		{/if}
	</div>
</div>
