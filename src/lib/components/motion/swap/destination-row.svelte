<script lang="ts" module>
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../../easing';
	import { swapMessages, type SwapMessages } from './messages';

	export interface DestinationRowProps {
		/** Whether the address input is expanded. */
		show: boolean;
		/** Called when the header row is pressed. */
		onToggle: () => void;
		/** Destination address text, trimmed on every edit. */
		address: string;
		/** Called with the new address text. */
		onAddress: (value: string) => void;
		/** Override any built-in string. */
		labels?: Partial<SwapMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}

	function iconTransition(_node: HTMLElement, params: { reduce: boolean }) {
		return {
			duration: 140,
			easing: easeOut,
			css: (t: number) =>
				params.reduce
					? `opacity: ${t}`
					: `opacity: ${t}; transform: scale(${0.7 + 0.3 * t})`
		};
	}
</script>

<script lang="ts">
	import { Check, ChevronDown, Send, X } from 'lucide-svelte';
	import { useMessages } from '../../../hooks/use-messages.svelte';
	import { useReducedMotion } from '../../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../../utils';
	import { isValidAddress, truncateAddress } from './utils';

	let {
		show,
		onToggle,
		address,
		onAddress,
		labels,
		class: className
	}: DestinationRowProps = $props();

	const t = useMessages('swap', swapMessages, () => labels);
	const reduce = useReducedMotion();

	let inputEl = $state<HTMLInputElement | null>(null);
	let innerEl = $state<HTMLDivElement | null>(null);
	let contentH = $state(0);

	$effect(() => {
		if (!show) return;
		const frame = requestAnimationFrame(() =>
			inputEl?.focus({ preventScroll: true })
		);
		return () => cancelAnimationFrame(frame);
	});

	$effect(() => {
		const node = innerEl;
		if (!node) return;
		const measure = () => (contentH = node.offsetHeight);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	});

	const heightTween = new Tween(0, { duration: 220, easing: easeOut });
	$effect(() => {
		if (reduce.current) {
			void heightTween.set(show ? contentH : 0, { duration: 180, easing: easeOut });
		} else {
			heightTween.set(show ? Math.max(0, contentH) : 0, {
				duration: 220,
				easing: easeOut
			});
		}
	});

	const chevronRot = new Tween(0, { duration: 200, easing: easeOut });
	$effect(() => {
		chevronRot.target = show ? 180 : 0;
	});

	const hasAddress = $derived(address.length > 0);
	const valid = $derived(isValidAddress(address));
</script>

<div
	class={cn(
		'mt-1 overflow-hidden rounded-2xl border border-border/50 bg-background/40',
		className
	)}
>
	<button
		type="button"
		onclick={onToggle}
		aria-expanded={show}
		class="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-muted-foreground hover:text-foreground"
	>
		<span class="flex items-center gap-2">
			<Send class="h-3.5 w-3.5 shrink-0" />
			<span>
				{show && hasAddress && valid
					? t('sendTo', { address: truncateAddress(address) })
					: t('sendToOther')}
			</span>
		</span>
		<span
			style="display: inline-flex; transform: rotate({chevronRot.current}deg);"
		>
			<ChevronDown class="h-3.5 w-3.5" />
		</span>
	</button>

	<div
		inert={!show}
		aria-hidden={!show}
		style="height: {heightTween.current}px;"
		class="overflow-hidden"
	>
		<div bind:this={innerEl}>
			<div class="border-t border-border/50 px-3.5 pt-2.5 pb-3">
				<div
					class={cn(
						'flex items-center gap-2 rounded-full border px-3 py-2 transition-colors',
						hasAddress && !valid ? 'border-destructive/40' : 'border-border'
					)}
				>
					<input
						bind:this={inputEl}
						value={address}
						oninput={(event) =>
							onAddress(event.currentTarget.value.trim())}
						placeholder={t('addressPlaceholder')}
						spellcheck={false}
						class="min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/60"
					/>
					{#if hasAddress}
						{#if valid}
							<span transition:iconTransition={{ reduce: reduce.current }}>
								<Check class="h-3.5 w-3.5 shrink-0 text-primary" />
							</span>
						{:else}
							<button
								type="button"
								onclick={() => onAddress('')}
								aria-label={t('clearAddress')}
								transition:iconTransition={{ reduce: reduce.current }}
								class="shrink-0 text-muted-foreground hover:text-foreground"
							>
								<X class="h-3.5 w-3.5" />
							</button>
						{/if}
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
