<script lang="ts">
	import { onMount } from 'svelte';
	import { Check, LoaderCircle, Megaphone, X } from 'lucide-svelte';
	import Table from '$lib/components/motion/table/index.svelte';
	import type { TableColumn } from '$lib/components/motion/table/types.svelte';
	import AnimatedToastStack, {
		useAnimatedToastStack,
		type ToastInput,
		type ToastPosition
	} from '$lib/components/motion/animated-toast-stack.svelte';
	import Switch from '$lib/components/motion/switch.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';
	import { cn } from '$lib/utils';

	type Person = {
		id: string;
		name: string;
		email: string;
		role: string;
		status: 'active' | 'invited' | 'suspended';
		mrr: number;
	};

	const FIRST = ['Ava', 'Leo', 'Mia', 'Kai', 'Zoe', 'Eli', 'Noa', 'Ren', 'Ivy', 'Jude'];
	const LAST = ['Cole', 'Frost', 'Vale', 'Reyes', 'Okafor', 'Sato', 'Lund', 'Marsh', 'Bose', 'Quinn'];
	const ROLES = ['Owner', 'Admin', 'Member', 'Viewer'];
	const STATUSES: Person['status'][] = ['active', 'invited', 'suspended'];

	// Deterministic so SSR and client render the same rows (no hydration drift).
	function buildPeople(count: number): Person[] {
		const out: Person[] = [];
		for (let i = 0; i < count; i++) {
			const first = FIRST[i % FIRST.length];
			const last = LAST[(i * 7) % LAST.length];
			out.push({
				id: String(i),
				name: `${first} ${last}`,
				email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@beui.dev`,
				role: ROLES[(i * 3) % ROLES.length],
				status: STATUSES[(i * 5) % STATUSES.length],
				mrr: 12 + ((i * 37) % 488)
			});
		}
		return out;
	}

	const PAGE_SIZE = 20;
	const MAX_PAGES = 8;

	function buildPage(page: number): Person[] {
		return buildPeopleRange(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
	}

	function buildPeopleRange(start: number, end: number): Person[] {
		const out: Person[] = [];
		for (let n = start; n < end; n++) {
			const first = FIRST[n % FIRST.length];
			const last = LAST[(n * 7) % LAST.length];
			out.push({
				id: String(n),
				name: `${first} ${last}`,
				email: `${first.toLowerCase()}.${last.toLowerCase()}${n}@beui.dev`,
				role: ROLES[(n * 3) % ROLES.length],
				status: STATUSES[(n * 5) % STATUSES.length],
				mrr: 12 + ((n * 37) % 488)
			});
		}
		return out;
	}

	const STATUS_STYLES: Record<Person['status'], string> = {
		active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
		invited: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
		suspended: 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
	};

	// --- Data table ---------------------------------------------------
	const data = buildPeople(10_000);
	let selected = $state<string[]>([]);
	const peopleColumns = $derived<TableColumn<Person>[]>([
		{ key: 'name', header: 'Name', sortable: true, width: '1.4fr', cell: nameCell },
		{ key: 'email', header: 'Email', width: '1.8fr' },
		{ key: 'role', header: 'Role', sortable: true, width: '120px' },
		{ key: 'status', header: 'Status', width: '130px', cell: statusCell },
		{ key: 'mrr', header: 'MRR', sortable: true, align: 'right', width: '110px', cell: mrrCell }
	]);

	// --- Editable table -----------------------------------------------
	type Row = { id: string; [key: string]: string };
	const INITIAL_ROWS: Row[] = [
		{ id: 'r1', name: 'Ava Cole', role: 'Owner', team: 'Design' },
		{ id: 'r2', name: 'Leo Frost', role: 'Admin', team: 'Growth' },
		{ id: 'r3', name: 'Mia Vale', role: 'Member', team: 'Design' },
		{ id: 'r4', name: 'Kai Reyes', role: 'Member', team: 'Platform' }
	];
	let rows = $state<Row[]>(INITIAL_ROWS.map((r) => ({ ...r })));
	let keys = $state<string[]>(['name', 'role', 'team']);
	let labelMap = $state<Record<string, string>>({ name: 'Name', role: 'Role', team: 'Team' });
	let nextRowId = 5;
	let nextColId = 1;
	let editable = $state(true);

	const editableColumns = $derived<TableColumn<Row>[]>(
		keys.map((key, i) => ({
			key,
			header: labelMap[key] ?? key,
			editable,
			width: i === 0 ? undefined : '180px'
		}))
	);
	const bodyHeight = $derived(Math.min(Math.max(rows.length, 1), 6) * 48);

	function onCellEdit(rowId: string, key: string, value: string) {
		rows = rows.map((row) => (row.id === rowId ? { ...row, [key]: value } : row));
	}
	function onInsertRow(index: number, position: 'before' | 'after') {
		const at = position === 'after' ? index + 1 : index;
		const next = [...rows];
		next.splice(at, 0, { id: `r${nextRowId}` });
		rows = next;
		nextRowId += 1;
	}
	function onDeleteRow(rowId: string) {
		rows = rows.filter((row) => row.id !== rowId);
	}
	function onInsertColumn(index: number, position: 'before' | 'after') {
		const key = `field${nextColId}`;
		const at = position === 'after' ? index + 1 : index;
		labelMap = { ...labelMap, [key]: `Field ${nextColId}` };
		const nextKeys = [...keys];
		nextKeys.splice(at, 0, key);
		keys = nextKeys;
		rows = rows.map((row) => ({ ...row, [key]: '' }));
		nextColId += 1;
	}
	function onColumnRename(key: string, value: string) {
		labelMap = { ...labelMap, [key]: value };
	}
	function onDeleteColumn(key: string) {
		keys = keys.filter((k) => k !== key);
		rows = rows.map((row) => {
			const next = { ...row };
			delete next[key];
			return next;
		});
	}

	// --- Async table ----------------------------------------------------
	let asyncRows = $state<Person[]>([]);
	let asyncLoading = $state(true);
	let pagesLoaded = $state(0);
	let loadingPage = false;

	function loadMore() {
		if (loadingPage || pagesLoaded >= MAX_PAGES) return;
		loadingPage = true;
		asyncLoading = true;
		// Simulate a network request.
		setTimeout(() => {
			const page = pagesLoaded;
			asyncRows = [...asyncRows, ...buildPage(page)];
			pagesLoaded = page + 1;
			loadingPage = false;
			asyncLoading = false;
		}, 700);
	}
	onMount(loadMore);

	const asyncColumns = $derived<TableColumn<Person>[]>([
		{ key: 'name', header: 'Name', cell: nameCell },
		{ key: 'email', header: 'Email', width: '220px' },
		{ key: 'role', header: 'Role', width: '110px' },
		{ key: 'status', header: 'Status', width: '120px', cell: statusCell },
		{ key: 'mrr', header: 'MRR', align: 'right', width: '100px', cell: mrrCell }
	]);
	const asyncDone = $derived(pagesLoaded >= MAX_PAGES);

	// --- Toasts -----------------------------------------------------------
	const toastStack = useAnimatedToastStack({ defaultDuration: 3600, limit: 5 });
	let position = $state<ToastPosition>('bottom-right');

	const POSITIONS: ToastPosition[] = [
		'top-left',
		'top-center',
		'top-right',
		'bottom-left',
		'bottom-center',
		'bottom-right'
	];

	const EXAMPLES: Array<ToastInput & { label: string }> = [
		{ label: 'Title only', status: 'success', title: 'Saved', duration: 0 },
		{
			label: 'Promise',
			status: 'loading',
			title: 'Publishing component',
			description: 'Bundling source, preview, and registry metadata.',
			duration: 0
		},
		{
			label: 'Success',
			status: 'success',
			title: 'Component published',
			description: 'Registry endpoint and raw source are available.'
		},
		{
			label: 'Error',
			status: 'error',
			title: 'Snapshot failed',
			description: 'Retry after the browser target settles.'
		}
	];

	function openToast(input: ToastInput) {
		const id = toastStack.showToast(input);
		if (input.status === 'loading') {
			setTimeout(() => {
				toastStack.updateToast(id, {
					status: 'success',
					title: 'Publish complete',
					description: 'Toast updated in-place from loading to success.',
					duration: 3200
				});
			}, 1800);
		}
	}

	function moveStack(nextPosition: ToastPosition) {
		position = nextPosition;
		toastStack.showToast({
			status: 'info',
			title: 'Position changed',
			description: `New toasts open from ${nextPosition}.`
		});
	}
</script>

{#snippet nameCell(row: Person)}
	<span class="font-medium">{row.name}</span>
{/snippet}

{#snippet statusCell(row: Person)}
	<span class={cn('rounded-full px-2 py-0.5 text-xs font-medium capitalize', STATUS_STYLES[row.status])}>
		{row.status}
	</span>
{/snippet}

{#snippet mrrCell(row: Person)}
	<span class="tabular-nums">${row.mrr.toLocaleString('en-US')}</span>
{/snippet}

{#snippet megaphoneIcon()}
	<Megaphone class="h-3.5 w-3.5" />
{/snippet}

{#snippet emptyInsert()}
	<button
		type="button"
		onclick={() => onInsertRow(0, 'before')}
		class="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
	>
		Insert first row
	</button>
{/snippet}

<svelte:head><title>Table + Toasts — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Table + Animated Toasts</h1>
<p class="mt-2 text-sm text-neutral-500">
	Sortable, resizable, reorderable virtualized table; an editable grid with row/column menus;
	infinite-scroll loading; and the morphing toast island.
</p>

<SoundProvider>
	<div class="mt-10 flex flex-col gap-12">
		<section>
			<h2 class="text-lg font-semibold">Data table</h2>
			<div class="mt-3 flex w-full justify-center">
				<div class="flex w-full flex-col gap-2">
					<div class="flex items-center justify-between px-1 text-xs text-muted-foreground">
						<span>{data.length.toLocaleString('en-US')} rows</span>
						{#if selected.length > 0}
							<span>{selected.length.toLocaleString('en-US')} selected</span>
						{/if}
					</div>
					<Table
						data={data}
						columns={peopleColumns}
						selectable
						resizable
						reorderable
						bind:selectedRowIds={selected}
						defaultSort={{ key: 'mrr', direction: 'desc' }}
						height={420}
						rowHeight={52}
						class="rounded-2xl"
					/>
				</div>
			</div>
		</section>

		<section>
			<h2 class="text-lg font-semibold">Editable table</h2>
			<div class="mt-3 flex w-full flex-col gap-3">
				<div class="flex items-center justify-between">
					<p class="text-xs text-muted-foreground">
						{editable
							? 'Click a cell to edit. Use the column and row handles to insert or delete.'
							: 'Read-only.'}
					</p>
					<Switch bind:checked={editable} label="Editable" />
				</div>
				<Table
					data={rows}
					columns={editableColumns}
					getRowId={(row) => row.id}
					rowHeight={48}
					height={bodyHeight}
					onCellEdit={editable ? onCellEdit : undefined}
					onColumnRename={editable ? onColumnRename : undefined}
					onInsertRow={editable ? onInsertRow : undefined}
					onDeleteRow={editable ? onDeleteRow : undefined}
					onInsertColumn={editable ? onInsertColumn : undefined}
					onDeleteColumn={editable ? onDeleteColumn : undefined}
					emptyState={emptyInsert}
				/>
			</div>
		</section>

		<section>
			<h2 class="text-lg font-semibold">Async table</h2>
			<div class="mt-3 flex w-full justify-center">
				<div class="flex w-full flex-col gap-2">
					<div class="flex items-center justify-between px-1 text-xs text-muted-foreground">
						<span>{asyncRows.length.toLocaleString('en-US')} loaded</span>
						<span>{asyncLoading ? 'Loading…' : asyncDone ? 'All loaded' : 'Scroll for more'}</span>
					</div>
					<Table
						data={asyncRows}
						columns={asyncColumns}
						getRowId={(row) => row.id}
						height={420}
						rowHeight={52}
						onEndReached={loadMore}
						loading={asyncLoading}
						class="rounded-2xl"
					/>
				</div>
			</div>
		</section>

		<section>
			<h2 class="text-lg font-semibold">Animated toast stack</h2>
			<div class="mt-3 flex min-h-72 w-full flex-col items-center justify-center gap-6">
				<AnimatedToastStack
					sound
					toasts={toastStack.toasts}
					onDismiss={toastStack.dismissToast}
					onPause={toastStack.pause}
					onResume={toastStack.resume}
					{position}
					placement="fixed"
					maxVisible={4}
					icons={{ neutral: megaphoneIcon }}
				/>

				<div class="flex flex-col items-center gap-2 text-center">
					<p class="text-sm font-medium text-foreground">Open a real toast</p>
					<p class="max-w-sm text-xs leading-5 text-muted-foreground">
						Toasts render fixed on the screen. Change position to open a toast from that edge.
					</p>
				</div>

				<div class="flex flex-wrap items-center justify-center gap-2">
					{#each EXAMPLES as example (example.label)}
						<button
							type="button"
							onclick={() => openToast(example)}
							class="press inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:border-(--color-border-strong)"
						>
							{#if example.status === 'loading'}
								<LoaderCircle class="h-3.5 w-3.5" />
							{:else if example.status === 'success'}
								<Check class="h-3.5 w-3.5" />
							{:else}
								<X class="h-3.5 w-3.5" />
							{/if}
							{example.label}
						</button>
					{/each}
					<button
						type="button"
						onclick={() => toastStack.clearToasts()}
						class="press inline-flex h-9 items-center rounded-full px-4 text-xs font-medium text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
					>
						Clear
					</button>
				</div>

				<div class="flex flex-wrap items-center justify-center gap-1.5">
					{#each POSITIONS as positionOption (positionOption)}
						<button
							type="button"
							onclick={() => moveStack(positionOption)}
							class={cn(
								'press rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
								position === positionOption
									? 'bg-primary text-primary-foreground'
									: 'bg-foreground/[0.04] text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground'
							)}
						>
							{positionOption}
						</button>
					{/each}
				</div>
			</div>
		</section>
	</div>
</SoundProvider>
