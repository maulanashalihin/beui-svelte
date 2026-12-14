<script lang="ts" module>
	export type PredictionMarketMode = 'buy' | 'sell';

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const predictionMarketMessages = {
		buy: 'Buy',
		sell: 'Sell',
		orderType: 'Market',
		amount: 'Amount',
		shares: 'Shares',
		max: 'Max',
		toWin: 'To win',
		toReceive: 'To receive',
		avgPrice: 'Avg. Price {price}',
		trade: 'Trade',
		trading: 'Trading',
		tradeFilled: 'Trade filled',
		connect: 'Connect',
		enterAmount: 'Enter an amount',
		minimum: 'Minimum {amount}',
		insufficientBalance: 'Insufficient balance',
		notEnoughShares: 'Not enough shares'
	};

	export type PredictionMarketMessages = typeof predictionMarketMessages;

	export type PredictionMarketOutcome = {
		/** Unique key, used as the order's `outcomeId` and the `positions` key. */
		id: string;
		/** Text on the outcome button. "No" and "Down" are styled red. */
		label: string;
		/** Price per share from 0 to 1, shown in cents. */
		price: number;
	};

	export type PredictionMarketOrderValue = {
		/** Whether the order buys or sells shares. */
		mode: PredictionMarketMode;
		/** The `id` of the selected outcome. */
		outcomeId: string;
		/** Raw input text: dollars when buying, shares when selling. */
		amount: string;
	};

	export type PredictionMarketQuote = {
		/** Whether the order can be placed. */
		valid: boolean;
		/** The parsed amount: dollars when buying, shares when selling. */
		amount: number;
		/** Price per share, clamped between 0.01 and 0.99. */
		price: number;
		/** Shares bought, or shares sold. */
		shares: number;
		/** Dollars won if the outcome resolves, or dollars received from a sale. */
		payout: number;
		/** Why the order is invalid, shown on the trade button. Absent when valid. */
		error?: string;
	};

	export type PredictionMarketClassNames = {
		/** Classes for the outer card. */
		root?: string;
		/** Classes for the top bar with the buy and sell tabs. */
		header?: string;
		/** Classes for the buy and sell tabs. */
		tabs?: string;
		/** Classes for the outcome buttons. */
		outcomes?: string;
		/** Classes for the amount panel with the input and chips. */
		amount?: string;
		/** Classes for the row of quick amount chips. */
		chips?: string;
		/** Classes for the footer with the payout and trade button. */
		footer?: string;
		/** Classes for the trade or connect button. */
		action?: string;
	};

	export interface PredictionMarketProps {
		/** Outcomes to trade, each with a price from 0 to 1. Default: Up and Down */
		outcomes?: PredictionMarketOutcome[];
		/** The order's mode, outcome and amount (`bind:value`). */
		value?: PredictionMarketOrderValue;
		/** The initial order when uncontrolled. Missing fields start as buy, the first outcome and empty. */
		defaultValue?: Partial<PredictionMarketOrderValue>;
		/** Called with the full order when the mode, outcome or amount changes. */
		onValueChange?: (value: PredictionMarketOrderValue) => void;
		/** Called with the order and its quote once a valid trade fills. */
		onTrade?: (order: PredictionMarketOrderValue, quote: PredictionMarketQuote) => void;
		/** Called when the connect button is pressed while signed out. */
		onSignIn?: () => void;
		/** Whether the user is signed in. When false, a connect button replaces the trade footer. Default: true */
		authenticated?: boolean;
		/** Text beside the buy and sell tabs. Default: "Market" */
		orderTypeLabel?: string;
		/** Cash available to buy with, in dollars. Default: 500 */
		balance?: number;
		/** Shares held per outcome id, which caps how much can be sold. */
		positions?: Record<string, number>;
		/** Amounts the quick chips add to the input. Default: [10, 50, 100, 500] */
		quickAmounts?: number[];
		/** Smallest buy amount, in dollars. Default: 1 */
		minTrade?: number;
		/** Override any built-in string. `{price}` fills `avgPrice`, `{amount}` fills `minimum`. */
		labels?: Partial<PredictionMarketMessages>;
		/** Classes merged onto the root element. */
		class?: string;
		/** Classes for each inner part, keyed by slot. */
		classNames?: PredictionMarketClassNames;
	}

	const DEFAULT_OUTCOMES: PredictionMarketOutcome[] = [
		{ id: 'up', label: 'Up', price: 0.09 },
		{ id: 'down', label: 'Down', price: 0.91 }
	];
	const DEFAULT_POSITIONS: Record<string, number> = { up: 24, down: 16 };
	const DEFAULT_QUICK_AMOUNTS = [10, 50, 100, 500];
	const MODES: PredictionMarketMode[] = ['buy', 'sell'];

	function sanitizeAmount(value: string) {
		const normalized = value.replace(/[^\d.]/g, '');
		const [whole, ...decimalParts] = normalized.split('.');
		const decimal = decimalParts.join('');
		if (decimalParts.length === 0) return whole;
		return `${whole}.${decimal.slice(0, 2)}`;
	}

	function parseAmount(value: string) {
		return Number(value) || 0;
	}

	function formatCurrency(value: number, maximumFractionDigits = 2) {
		return new Intl.NumberFormat('en-US', {
			style: 'currency',
			currency: 'USD',
			maximumFractionDigits
		}).format(value);
	}

	function formatCompactCurrency(value: number) {
		return value >= 100
			? formatCurrency(value, 0)
			: formatCurrency(value, value % 1 === 0 ? 0 : 2);
	}

	function formatCents(value: number) {
		const cents = value * 100;
		const precision = Number.isInteger(cents) ? 0 : 1;
		return `${cents.toFixed(precision)}¢`;
	}

	function keyedAmountChars(value: string) {
		const seen = new Map<string, number>();
		return value.split('').map((char) => {
			const count = seen.get(char) ?? 0;
			seen.set(char, count + 1);
			return { id: `${char}-${count}`, char };
		});
	}

	function amountInputSize(value: string) {
		const length = value.replace(/\D/g, '').length;
		if (length >= 10) return 'text-3xl sm:text-4xl';
		if (length >= 8) return 'text-4xl sm:text-5xl';
		if (length >= 6) return 'text-[44px] sm:text-[56px]';
		return 'text-5xl sm:text-6xl';
	}

	function payoutTickerSize(value: number) {
		const length = formatCurrency(value).length;
		if (length >= 16) return 'text-xl sm:text-2xl';
		if (length >= 13) return 'text-2xl';
		if (length >= 10) return 'text-3xl';
		return 'text-4xl';
	}
</script>

<script lang="ts">
	import { Banknote, ChevronDown } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { easeOut } from '../../easing';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';
	import StatefulButton, { type ButtonState } from './button/stateful-button.svelte';
	import NumberTicker from './number-ticker.svelte';
	import Tabs from './tabs.svelte';
	import TabsList from './tabs-list.svelte';
	import TabsTrigger from './tabs-trigger.svelte';

	type Translate = (
		key: keyof PredictionMarketMessages,
		values?: Record<string, string | number>
	) => string;

	function buildQuote({
		order,
		outcome,
		balanceAmount,
		position,
		minimumTrade,
		t
	}: {
		order: PredictionMarketOrderValue;
		outcome: PredictionMarketOutcome;
		balanceAmount: number;
		position: number;
		minimumTrade: number;
		t: Translate;
	}): PredictionMarketQuote {
		const amount = parseAmount(order.amount);
		const price = Math.max(0.01, Math.min(0.99, outcome.price));
		const shares = order.mode === 'buy' ? amount / price : amount;
		const payout = order.mode === 'buy' ? shares : amount * price;

		if (amount <= 0) {
			return {
				valid: false,
				amount,
				price,
				shares: 0,
				payout: 0,
				error: t('enterAmount')
			};
		}

		if (order.mode === 'buy' && amount < minimumTrade) {
			return {
				valid: false,
				amount,
				price,
				shares,
				payout,
				error: t('minimum', { amount: formatCompactCurrency(minimumTrade) })
			};
		}

		if (order.mode === 'buy' && amount > balanceAmount) {
			return {
				valid: false,
				amount,
				price,
				shares,
				payout,
				error: t('insufficientBalance')
			};
		}

		if (order.mode === 'sell' && amount > position) {
			return {
				valid: false,
				amount,
				price,
				shares,
				payout,
				error: t('notEnoughShares')
			};
		}

		return {
			valid: true,
			amount,
			price,
			shares,
			payout
		};
	}

	let {
		outcomes = DEFAULT_OUTCOMES,
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		onTrade,
		onSignIn,
		authenticated = true,
		orderTypeLabel,
		balance: balanceAmount = 500,
		positions = DEFAULT_POSITIONS,
		quickAmounts = DEFAULT_QUICK_AMOUNTS,
		minTrade = 1,
		labels,
		class: className,
		classNames
	}: PredictionMarketProps = $props();

	const t = useMessages('predictionMarket', predictionMarketMessages, () => labels);
	const reduce = useReducedMotion();
	const inputId = untrack(() => `beui-prediction-${Math.random().toString(36).slice(2, 10)}`);

	let status = $state<'idle' | 'placing' | 'filled'>('idle');
	let shakeKey = $state(0);
	let shakeX = $state(0);
	let tradeTimer: ReturnType<typeof setTimeout> | null = null;

	let internalOrder = $state<PredictionMarketOrderValue>(
		untrack(() => ({
			mode: defaultValue?.mode ?? 'buy',
			outcomeId: defaultValue?.outcomeId ?? outcomes[0]?.id ?? '',
			amount: defaultValue?.amount ?? ''
		}))
	);
	const order = $derived(valueProp === undefined ? internalOrder : valueProp);

	function commitOrder(next: PredictionMarketOrderValue) {
		if (valueProp === undefined) internalOrder = next;
		else valueProp = next;
		onValueChange?.(next);
	}

	const selectedOutcome = $derived(
		outcomes.find((outcome) => outcome.id === order.outcomeId) ?? outcomes[0]
	);
	const position = $derived(positions[selectedOutcome.id] ?? 0);
	const quote = $derived(
		buildQuote({
			order,
			outcome: selectedOutcome,
			balanceAmount,
			position,
			minimumTrade: minTrade,
			t
		})
	);

	function setOrderValue(next: Partial<PredictionMarketOrderValue>) {
		if (tradeTimer) {
			clearTimeout(tradeTimer);
			tradeTimer = null;
		}
		status = 'idle';
		commitOrder({ ...order, ...next });
	}

	$effect(() => {
		return () => {
			if (tradeTimer) clearTimeout(tradeTimer);
		};
	});

	// Invalid trade: shake the amount panel once.
	$effect(() => {
		const key = shakeKey;
		if (key === 0 || reduce.current) return;
		const stops = [0, -5, 5, -3, 3, -1, 0];
		const durationMs = 380;
		const start = performance.now();
		let raf = 0;
		const step = (now: number) => {
			const p = Math.min((now - start) / durationMs, 1);
			const segFloat = p * (stops.length - 1);
			const seg = Math.min(Math.floor(segFloat), stops.length - 2);
			const local = segFloat - seg;
			shakeX = stops[seg] + (stops[seg + 1] - stops[seg]) * easeOut(local);
			if (p < 1) raf = requestAnimationFrame(step);
			else shakeX = 0;
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});

	const addAmount = (increment: number) => {
		const next = parseAmount(order.amount) + increment;
		setOrderValue({ amount: String(next) });
	};

	const setMax = () => {
		if (order.mode === 'buy') {
			setOrderValue({ amount: String(Math.floor(balanceAmount)) });
			return;
		}
		setOrderValue({ amount: position.toFixed(position % 1 === 0 ? 0 : 2) });
	};

	const submit = () => {
		if (!authenticated) {
			onSignIn?.();
			return;
		}
		if (!quote.valid) {
			shakeKey += 1;
			return;
		}
		status = 'placing';
		tradeTimer = setTimeout(() => {
			status = 'filled';
			onTrade?.(order, quote);
		}, 650);
	};

	const inputSize = $derived(amountInputSize(order.amount));
	const payoutSize = $derived(payoutTickerSize(quote.payout));
	const actionState = $derived<ButtonState>(
		status === 'placing'
			? 'loading'
			: status === 'filled'
				? 'success'
				: quote.valid
					? 'idle'
					: 'error'
	);
	const amountLabel = $derived(order.mode === 'buy' ? t('amount') : t('shares'));

	const displayValue = $derived(order.amount || '0');
	const amountChars = $derived(keyedAmountChars(displayValue));

	function amountCharIn(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (tt: number) =>
				params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${(1 - tt) * 18}px); filter: blur(${(1 - tt) * 10}px);`
		};
	}
	function amountCharOut(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: params.reduce ? 0 : 180,
			easing: easeOut,
			css: (tt: number) => {
				// Outro `t` runs 1 -> 0, so progress is its complement.
				const p = 1 - tt;
				return params.reduce
					? `opacity: ${tt}`
					: `opacity: ${tt}; transform: translateY(${p * -14}px); filter: blur(${p * 10}px);`;
			}
		};
	}
</script>

<div
	class={cn(
		'w-full max-w-[400px] overflow-hidden rounded-3xl border border-border bg-background',
		className,
		classNames?.root
	)}
>
	<div class={cn('border-b border-border/80 px-4 pt-4', classNames?.header)}>
		<div class="flex items-end justify-between gap-4">
			<Tabs
				value={order.mode}
				onValueChange={(mode) =>
					setOrderValue({ mode: mode as PredictionMarketMode, amount: '' })}
				variant="underline"
				class={cn('shrink-0', classNames?.tabs)}
			>
				<TabsList class="gap-5 border-b-0 bg-transparent p-0">
					{#each MODES as mode (mode)}
						<TabsTrigger
							value={mode}
							class="px-0 pt-0 pb-3 text-2xl font-medium"
							indicatorClass="h-0.5 bg-primary"
						>
							{t(mode)}
						</TabsTrigger>
					{/each}
				</TabsList>
			</Tabs>

			<button
				type="button"
				disabled={status === 'placing'}
				class="mb-3 inline-flex items-center gap-2 text-xl font-medium text-foreground transition-opacity disabled:opacity-50"
			>
				{orderTypeLabel ?? t('orderType')}
				<ChevronDown class="h-5 w-5" />
			</button>
		</div>
	</div>

	<div class="space-y-4 p-3">
		<Tabs
			value={selectedOutcome.id}
			onValueChange={(outcomeId) => setOrderValue({ outcomeId })}
			variant="pill"
			class={classNames?.outcomes}
		>
			<TabsList class="grid w-full grid-cols-2 gap-2 p-1.5">
				{#each outcomes as outcome (outcome.id)}
					{@const selected = outcome.id === selectedOutcome.id}
					{@const isNo =
						outcome.label.toLowerCase() === 'no' || outcome.label.toLowerCase() === 'down'}
					<TabsTrigger
						value={outcome.id}
						indicatorClass={isNo ? 'bg-red-500/10 dark:bg-red-500/15' : 'bg-emerald-500/20'}
						class={cn(
							'h-14 w-full rounded-full px-0 py-0 text-base font-medium active:scale-[0.99]',
							isNo
								? selected
									? 'text-red-300 dark:text-red-300'
									: 'text-red-300/55 dark:text-red-300/50'
								: selected
									? 'text-emerald-400 dark:text-emerald-300'
									: 'text-muted-foreground'
						)}
					>
						{outcome.label} {formatCents(outcome.price)}
					</TabsTrigger>
				{/each}
			</TabsList>
		</Tabs>

		<div
			class={cn('rounded-2xl bg-card p-4', classNames?.amount)}
			style="transform: translateX({shakeX}px);"
		>
			<div class="flex min-h-24 flex-col items-center justify-center gap-5 text-center">
				<!-- svelte-ignore a11y_label_has_associated_control -->
				<label for={inputId} class="mr-6 text-xl font-medium text-foreground">
					{amountLabel}
				</label>

				<div class="w-full min-w-0">
					<div class="flex min-w-0 items-center justify-center overflow-hidden">
						{#if order.mode === 'buy'}
							<span
								aria-hidden="true"
								class={cn(
									'shrink-0 font-semibold leading-none tracking-normal text-muted-foreground/65 tabular-nums transition-[font-size] duration-200',
									inputSize
								)}
							>
								$
							</span>
						{/if}

						<div class="relative min-w-0 shrink">
							<input
								id={inputId}
								value={order.amount}
								disabled={status === 'placing'}
								oninput={(event) =>
									setOrderValue({ amount: sanitizeAmount(event.currentTarget.value) })}
								placeholder="0"
								inputmode="decimal"
								aria-label={amountLabel}
								autocomplete="off"
								class={cn(
									'w-[calc((var(--amount-chars)+1)*0.62em)] min-w-[0.8em] max-w-[260px] bg-transparent text-left font-semibold leading-none tracking-normal text-transparent outline-none tabular-nums',
									'caret-foreground transition-[font-size] duration-200 placeholder:text-transparent selection:bg-foreground/10 disabled:cursor-not-allowed',
									inputSize
								)}
								style="--amount-chars: {amountChars.length};"
							/>
							<div
								aria-hidden="true"
								class={cn(
									'pointer-events-none absolute inset-0 flex min-w-0 items-center justify-start overflow-hidden font-semibold leading-none tracking-normal tabular-nums transition-[font-size] duration-200',
									!order.amount ? 'text-muted-foreground/55' : 'text-foreground',
									inputSize
								)}
								style="--amount-chars: {amountChars.length};"
							>
								{#each amountChars as charEntry (charEntry.id)}
									<span
										in:amountCharIn={{ reduce: reduce.current }}
										out:amountCharOut={{ reduce: reduce.current }}
										class="inline-block min-w-[0.55em] text-center will-change-[transform,opacity,filter]"
									>
										{charEntry.char}
									</span>
								{/each}
							</div>
						</div>
					</div>
				</div>
			</div>

			<div class={cn('mt-8 flex flex-wrap justify-center gap-2', classNames?.chips)}>
				{#each quickAmounts as amount (amount)}
					<button
						type="button"
						disabled={status === 'placing'}
						onclick={() => addAmount(amount)}
						class="h-9 rounded-full bg-background px-3.5 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-50"
					>
						+{order.mode === 'buy' ? formatCompactCurrency(amount) : amount}
					</button>
				{/each}
				<button
					type="button"
					disabled={status === 'placing'}
					onclick={setMax}
					class="h-9 rounded-full bg-background px-3.5 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-50"
				>
					{t('max')}
				</button>
			</div>
		</div>
	</div>

	{#if authenticated}
		<div class={cn('border-t border-border/80 px-4 py-4', classNames?.footer)}>
			<div class="mb-4 flex items-end justify-between gap-3">
				<div class="min-w-0 shrink">
					<div class="flex items-center gap-2 text-xl font-medium text-foreground">
						{order.mode === 'buy' ? t('toWin') : t('toReceive')}
						<Banknote class="h-5 w-5 text-emerald-500" />
					</div>
					<p class="text-sm font-medium text-muted-foreground">
						{t('avgPrice', { price: formatCents(quote.price) })}
					</p>
				</div>
				<NumberTicker
					value={quote.payout * 100}
					startOnView={false}
					duration={0.45}
					stagger={0}
					blur
					class={cn(
						'ml-auto min-w-0 shrink-0 justify-end text-right font-semibold leading-none tracking-tight whitespace-nowrap text-emerald-500 tabular-nums transition-[font-size] duration-200',
						payoutSize
					)}
					format={(cents) => formatCurrency(cents / 100)}
				/>
			</div>

			<StatefulButton
				state={actionState}
				variant="primary"
				size="lg"
				pressScale={0.98}
				onclick={submit}
				loadingText={t('trading')}
				successText={t('tradeFilled')}
				errorText={quote.error ?? t('enterAmount')}
				class={cn('h-12 w-full rounded-full text-base font-medium', classNames?.action)}
			>
				{t('trade')}
			</StatefulButton>
		</div>
	{:else}
		<div class="px-4 pb-5">
			<StatefulButton
				state="idle"
				variant="primary"
				size="lg"
				pressScale={0.98}
				onclick={submit}
				class={cn('h-14 w-full rounded-full text-base font-medium', classNames?.action)}
			>
				{t('connect')}
			</StatefulButton>
		</div>
	{/if}
</div>
