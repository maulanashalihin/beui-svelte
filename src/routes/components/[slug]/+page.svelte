<script lang="ts">
	import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy } from 'lucide-svelte';
	import AnimatedBadge from '$lib/components/motion/animated-badge.svelte';
	import AnimatedNumber from '$lib/components/motion/animated-number.svelte';
	import AvatarGroup from '$lib/components/motion/avatar-group.svelte';
	import BeforeAfterSlider from '$lib/components/motion/before-after-slider.svelte';
	import BouncyAccordion from '$lib/components/motion/bouncy-accordion.svelte';
	import Button from '$lib/components/motion/button/button-base.svelte';
	import Checkbox from '$lib/components/motion/checkbox.svelte';
	import Collapsible from '$lib/components/motion/collapsible.svelte';
	import CollapsibleContent from '$lib/components/motion/collapsible-content.svelte';
	import CollapsibleIndicator from '$lib/components/motion/collapsible-indicator.svelte';
	import CollapsibleTrigger from '$lib/components/motion/collapsible-trigger.svelte';
	import ColorSelector from '$lib/components/motion/color-selector.svelte';
	import ColorSelectorItem from '$lib/components/motion/color-selector-item.svelte';
	import ColorSelectorList from '$lib/components/motion/color-selector-list.svelte';
	import DigitSwap from '$lib/components/motion/digit-swap.svelte';
	import FluidSlider from '$lib/components/motion/range-slider-fluid.svelte';
	import InlineSlider from '$lib/components/motion/range-slider-inline.svelte';
	import Input from '$lib/components/motion/input.svelte';
	import LikeButton from '$lib/components/motion/like-button.svelte';
	import Loader from '$lib/components/motion/loader.svelte';
	import Marquee from '$lib/components/motion/marquee.svelte';
	import NumberTicker from '$lib/components/motion/number-ticker.svelte';
	import OTPInput from '$lib/components/motion/otp-input.svelte';
	import Pagination from '$lib/components/motion/pagination.svelte';
	import RadioGroup from '$lib/components/motion/radio-group.svelte';
	import RadioGroupItem from '$lib/components/motion/radio-group-item.svelte';
	import RangeSlider from '$lib/components/motion/range-slider.svelte';
	import BubbleSlider from '$lib/components/motion/range-slider-bubble.svelte';
	import RulerSlider from '$lib/components/motion/range-slider-ruler.svelte';
	import RangeSliderWave from '$lib/components/motion/range-slider-wave.svelte';
	import Select from '$lib/components/motion/select.svelte';
	import SelectContent from '$lib/components/motion/select-content.svelte';
	import SelectItem from '$lib/components/motion/select-item.svelte';
	import SelectTrigger from '$lib/components/motion/select-trigger.svelte';
	import SelectValue from '$lib/components/motion/select-value.svelte';
	import Sparkline from '$lib/components/charts/sparkline.svelte';
	import StarRating from '$lib/components/motion/star-rating.svelte';
	import Switch from '$lib/components/motion/switch.svelte';
	import Tabs from '$lib/components/motion/tabs.svelte';
	import TabsList from '$lib/components/motion/tabs-list.svelte';
	import TabsTrigger from '$lib/components/motion/tabs-trigger.svelte';
	import TextReveal from '$lib/components/motion/text-reveal.svelte';
	import ThemeToggle from '$lib/components/motion/theme-toggle.svelte';
	import TiltCard from '$lib/components/motion/tilt-card.svelte';
	import Tooltip from '$lib/components/motion/tooltip/tooltip.svelte';
	import WheelPicker from '$lib/components/motion/wheel-picker.svelte';
	import AdaptiveStepper from '$lib/components/motion/adaptive-stepper.svelte';
	import AdaptiveStepperDecrement from '$lib/components/motion/adaptive-stepper-decrement.svelte';
	import AdaptiveStepperIncrement from '$lib/components/motion/adaptive-stepper-increment.svelte';
	import AdaptiveStepperValue from '$lib/components/motion/adaptive-stepper-value.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';
	import { cn } from '$lib/utils';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const entry = $derived(data.entry);
	const categoryLabel = $derived(
		{
			components: 'Components',
			blocks: 'Blocks',
			charts: 'Charts',
			casino: 'Casino',
			micro: 'Micro-interactions',
			agents: 'AI agents',
			sounds: 'Sounds'
		}[entry.collection] ?? entry.collection
	);
	const githubUrl = $derived(
		`https://github.com/maulanashalihin/beui-svelte/${entry.srcIsDir ? 'tree' : 'blob'}/main/src/${entry.src}`
	);

	let activeFile = $state(0);
	$effect(() => {
		void entry.slug;
		activeFile = 0;
	});
	const currentFile = $derived(data.files[activeFile] ?? data.files[0]);

	let copied = $state(false);
	async function copySource() {
		if (!currentFile) return;
		try {
			await navigator.clipboard.writeText(currentFile.content);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			copied = false;
		}
	}

	// Inline preview state (each component page renders one live preview).
	let pvLiked = $state(false);
	let pvStars = $state(3);
	let pvSwitch = $state(true);
	let pvCheck = $state(true);
	let pvRadio = $state('pro');
	let pvSelect = $state<string | undefined>('jp');
	let pvInput = $state('');
	let pvSlider = $state(65);
	let pvFluid = $state(42);
	let pvWave = $state(55);
	let pvBubble = $state(35);
	let pvRuler = $state(72);
	let pvInline = $state(40);
	let pvMonth = $state('June');
	let pvOtp = $state('');
	let pvColor = $state('#6e56cf');
	let pvQty = $state(2);
	let pvPage = $state(3);
	let pvDark = $state(false);
	let pvNumber = $state(48273);
	const PV_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
	const PV_SPARK = [3, 5, 4, 6, 5, 8, 7, 9, 8, 10, 9, 12, 11, 13, 12, 14];
	const PV_SWATCHES = [
		{ value: '#e5484d', label: 'Red' },
		{ value: '#30a46c', label: 'Green' },
		{ value: '#0090ff', label: 'Blue' },
		{ value: '#6e56cf', label: 'Violet' },
		{ value: '#d6409f', label: 'Pink' }
	];
	const PV_MEMBERS = [
		{ id: 'maya', name: 'Maya Chen' },
		{ id: 'leo', name: 'Leo Hart' },
		{ id: 'ines', name: 'Ines Duarte' },
		{ id: 'sam', name: 'Sam Okafor' },
		{ id: 'noah', name: 'Noah Berg' },
		{ id: 'aria', name: 'Aria Patel' }
	];
	const PV_FAQ = [
		{ id: 'shipping', title: 'Shipping', description: 'Orders ship within 24 hours, tracked door to door.' },
		{ id: 'returns', title: 'Returns', description: 'Free returns within 30 days, no questions asked.' },
		{ id: 'support', title: 'Support', description: 'Real humans, seven days a week, in under five minutes.' }
	];
</script>

{#snippet pvTip()}
	More context
{/snippet}
{#snippet pvBefore()}
	<div class="h-full w-full bg-[repeating-linear-gradient(45deg,#d4d4d8_0_14px,#e4e4e7_14px_28px)]"></div>
{/snippet}
{#snippet pvAfter()}
	<div class="h-full w-full bg-[repeating-linear-gradient(45deg,#6366f1_0_14px,#a5b4fc_14px_28px)]"></div>
{/snippet}

{#snippet previewArea()}
	{#if entry.slug === 'button-base' || entry.slug === 'button'}
		<div class="flex gap-2">
			<Button variant="primary" size="md" sound>Continue</Button>
			<Button variant="secondary" size="md">Cancel</Button>
			<Button variant="outline" size="md">Outline</Button>
		</div>
	{:else if entry.slug === 'switch'}
		<Switch bind:checked={pvSwitch} label="Enable notifications" sound />
	{:else if entry.slug === 'checkbox'}
		<Checkbox bind:checked={pvCheck} label="Accept terms and conditions" description="One email a month. No spam." />
	{:else if entry.slug === 'radio-group' || entry.slug === 'radio'}
		<RadioGroup bind:value={pvRadio}>
			<RadioGroupItem value="starter" label="Starter, free" />
			<RadioGroupItem value="pro" label="Pro, $12/mo" />
			<RadioGroupItem value="team" label="Team, $29/mo" />
		</RadioGroup>
	{:else if entry.slug === 'input'}
		<Input label="Email" type="email" placeholder="you@example.com" bind:value={pvInput} class="w-72" />
	{:else if entry.slug === 'select'}
		<Select bind:value={pvSelect} class="w-56">
			<SelectTrigger><SelectValue placeholder="Select country" /></SelectTrigger>
			<SelectContent>
				<SelectItem value="us" labelText="United States">United States</SelectItem>
				<SelectItem value="id" labelText="Indonesia">Indonesia</SelectItem>
				<SelectItem value="jp" labelText="Japan">Japan</SelectItem>
				<SelectItem value="de" labelText="Germany">Germany</SelectItem>
			</SelectContent>
		</Select>
	{:else if entry.slug === 'tabs'}
		<Tabs defaultValue="overview" variant="pill">
			<TabsList>
				<TabsTrigger value="overview">Overview</TabsTrigger>
				<TabsTrigger value="activity">Activity</TabsTrigger>
				<TabsTrigger value="settings">Settings</TabsTrigger>
			</TabsList>
		</Tabs>
	{:else if entry.slug === 'tooltip'}
		<Tooltip content={pvTip} side="top" arrow>
			<Button variant="outline" size="md">Hover me</Button>
		</Tooltip>
	{:else if entry.slug === 'sparkline'}
		<div class="w-full max-w-64">
			<Sparkline data={PV_SPARK} label="Revenue, last 16 days" variant="area" interactive height={64} />
		</div>
	{:else if entry.slug === 'range-slider'}
		<div class="w-full max-w-80"><RangeSlider bind:value={pvSlider} sound aria-label="Volume" /></div>
	{:else if entry.slug === 'range-slider-fluid'}
		<div class="w-full max-w-80"><FluidSlider bind:value={pvFluid} label="Opacity" sound aria-label="Opacity" /></div>
	{:else if entry.slug === 'range-slider-wave'}
		<div class="w-full max-w-80"><RangeSliderWave bind:value={pvWave} sound aria-label="Wave volume" /></div>
	{:else if entry.slug === 'range-slider-bubble'}
		<div class="w-full max-w-80"><BubbleSlider bind:value={pvBubble} sound aria-label="Bubble volume" format={(v) => `${v}%`} /></div>
	{:else if entry.slug === 'range-slider-ruler'}
		<div class="w-full max-w-80"><RulerSlider bind:value={pvRuler} step={0.5} unit="kg" sound aria-label="Weight" /></div>
	{:else if entry.slug === 'range-slider-inline'}
		<div class="w-full max-w-80"><InlineSlider bind:value={pvInline} label="Brightness" sound aria-label="Brightness" /></div>
	{:else if entry.slug === 'wheel-picker'}
		<WheelPicker options={PV_MONTHS} bind:value={pvMonth} aria-label="Month" class="w-40" />
	{:else if entry.slug === 'otp-input'}
		<OTPInput length={4} bind:value={pvOtp} aria-label="Passcode" />
	{:else if entry.slug === 'like-button'}
		<LikeButton bind:liked={pvLiked} count={128} sound />
	{:else if entry.slug === 'star-rating'}
		<StarRating bind:value={pvStars} size={32} />
	{:else if entry.slug === 'color-selector'}
		<ColorSelector bind:value={pvColor} name="preview-color">
			<ColorSelectorList>
				{#each PV_SWATCHES as s (s.value)}
					<ColorSelectorItem value={s.value} color={s.value} label={s.label} />
				{/each}
			</ColorSelectorList>
		</ColorSelector>
	{:else if entry.slug === 'loader'}
		<Loader variant="morph" size={48} />
	{:else if entry.slug === 'animated-badge'}
		<AnimatedBadge status="success" size="md" labelText="Synced">Synced</AnimatedBadge>
	{:else if entry.slug === 'animated-number'}
		<AnimatedNumber value={129480} format={(n) => `$${Math.round(n).toLocaleString()}`} class="text-4xl font-semibold" />
	{:else if entry.slug === 'number-ticker'}
		<NumberTicker value={pvNumber} class="text-4xl font-semibold" format={(n) => n.toLocaleString('en-US')} />
	{:else if entry.slug === 'digit-swap'}
		<DigitSwap value="4242 4242" class="font-mono text-xl tabular-nums" />
	{:else if entry.slug === 'before-after-slider'}
		<div class="w-full max-w-sm"><BeforeAfterSlider before={pvBefore} after={pvAfter} /></div>
	{:else if entry.slug === 'adaptive-stepper'}
		<AdaptiveStepper bind:value={pvQty} min={0} max={10} name="qty">
			<AdaptiveStepperDecrement />
			<AdaptiveStepperValue />
			<AdaptiveStepperIncrement />
		</AdaptiveStepper>
	{:else if entry.slug === 'pagination'}
		<Pagination totalPages={12} bind:page={pvPage} aria-label="Preview pagination" />
	{:else if entry.slug === 'theme-toggle'}
		<ThemeToggle bind:dark={pvDark} variant="circle" class="size-6" iconClass="size-6" />
	{:else if entry.slug === 'collapsible'}
		<Collapsible class="w-full max-w-sm rounded-2xl border border-border">
			<CollapsibleTrigger>
				Product details
				<CollapsibleIndicator />
			</CollapsibleTrigger>
			<CollapsibleContent>
				<p class="px-3 pb-3 text-sm text-neutral-500">Hand-finished in small batches. Ships plastic-free.</p>
			</CollapsibleContent>
		</Collapsible>
	{:else if entry.slug === 'bouncy-accordion'}
		<div class="w-full max-w-sm"><BouncyAccordion items={PV_FAQ} defaultValue="shipping" /></div>
	{:else if entry.slug === 'avatar-group'}
		<AvatarGroup members={PV_MEMBERS} max={4} size="lg" label="Project members" />
	{:else if entry.slug === 'marquee'}
		<Marquee class="max-w-sm">
			{#each ['Motion', 'Spring', 'Gesture', 'Layout', 'Presence', 'A11y'] as word (word)}
				<span class="rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium whitespace-nowrap">{word}</span>
			{/each}
		</Marquee>
	{:else if entry.slug === 'tilt-card'}
		<TiltCard class="w-56 border border-border bg-card p-6 text-center">
			<p class="font-semibold">Hover me</p>
			<p class="text-sm text-neutral-500">The card tilts toward your cursor.</p>
		</TiltCard>
	{:else if entry.slug === 'text-reveal'}
		<TextReveal text={['Motion that feels', 'considered.']} class="text-3xl font-semibold tracking-tight" />
	{:else}
		<div class="max-w-sm text-center">
			<p class="font-medium text-foreground">No inline preview for this component yet</p>
			<p class="mt-1 text-sm text-muted-foreground">
				Read its source below and copy it into your project to try it live.
			</p>
		</div>
	{/if}
{/snippet}

<svelte:head>
	<title>{entry.title} — beUI Svelte</title>
</svelte:head>

<nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
	<a href="/directory" class="transition-colors outline-none hover:text-foreground focus-visible:underline">Directory</a>
	<span aria-hidden="true">/</span>
	<a href="/directory?col={entry.collection}" class="transition-colors outline-none hover:text-foreground focus-visible:underline">{categoryLabel}</a>
	<span aria-hidden="true">/</span>
	<span aria-current="page" class="text-foreground">{entry.title}</span>
</nav>

<header class="mt-6">
	<div class="flex flex-wrap items-center gap-3">
		<h1 class="text-4xl font-semibold tracking-tight text-foreground">{entry.title}</h1>
		<span class="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
			{categoryLabel}
		</span>
	</div>
	<p class="mt-2 font-mono text-sm text-muted-foreground">{entry.slug}</p>
</header>

<!-- Live preview: the real component, rendered inline -->
<section aria-label="Live preview" class="mt-8">
	<h2 class="text-xl font-semibold tracking-tight text-foreground">Preview</h2>
	<SoundProvider>
		<div class="mt-4 grid min-h-56 place-items-center overflow-hidden rounded-3xl border border-border bg-card px-6 py-10">
			{@render previewArea()}
		</div>
	</SoundProvider>
	<p class="mt-3 text-sm text-muted-foreground">
		This is the component itself, running live. Interact with it, then copy the source below.
	</p>
</section>

<div class="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
	<!-- Source -->
	<section aria-label="Source code" class="min-w-0">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<h2 class="text-xl font-semibold tracking-tight text-foreground">Source</h2>
			<a
				href={githubUrl}
				target="_blank"
				rel="noreferrer"
				class="inline-flex items-center gap-1 text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline"
			>
				View on GitHub
				<ArrowUpRight class="size-3.5" />
			</a>
		</div>

		{#if data.files.length > 1}
			<div class="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Files">
				{#each data.files as file, i (file.path)}
					<button
						type="button"
						role="tab"
						aria-selected={activeFile === i}
						onclick={() => (activeFile = i)}
						class={cn(
							'rounded-full px-3 py-1.5 font-mono text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
							activeFile === i
								? 'bg-primary text-primary-foreground'
								: 'bg-muted text-muted-foreground hover:text-foreground'
						)}
					>
						{file.path.split('/').pop()}
					</button>
				{/each}
			</div>
		{/if}

		<div class="mt-4 overflow-hidden rounded-3xl bg-neutral-950 text-neutral-100">
			<div class="flex items-center justify-between border-b border-white/10 px-5 py-3">
				<span class="truncate font-mono text-xs text-neutral-400">{currentFile?.path}</span>
				<button
					type="button"
					onclick={copySource}
					class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40"
				>
					{#if copied}<Check class="size-3.5" /> Copied{:else}<Copy class="size-3.5" /> Copy{/if}
				</button>
			</div>
			<pre class="max-h-[640px] overflow-auto px-5 py-5 font-mono text-[12.5px] leading-relaxed">{currentFile?.content}</pre>
		</div>
	</section>

	<!-- Install rail -->
	<aside class="flex flex-col gap-8">
		<section aria-label="Install">
			<h2 class="text-lg font-semibold tracking-tight text-foreground">Install</h2>
			<ol class="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
				<li>Paste <code class="font-mono text-foreground">src/lib/theme.css</code> into your globals CSS once.</li>
				<li>Copy the file{#if data.files.length > 1}s{/if} below, keeping the folder layout — imports are relative.</li>
				<li>Copy every shared file listed below that you do not have yet.</li>
				{#if data.libraries.length > 0}
					<li>Install: <code class="font-mono text-foreground">{data.libraries.join(' ')}</code></li>
				{/if}
			</ol>
			<div class="mt-4 rounded-2xl border border-border bg-card p-4">
				<p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">Files to copy</p>
				<ul class="mt-2 space-y-1 font-mono text-xs break-all text-foreground">
					{#each data.files as file (file.path)}
						<li>src/{file.path}</li>
					{/each}
				</ul>
				{#if data.shared.length > 0}
					<p class="mt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">Shared files</p>
					<ul class="mt-2 space-y-1 font-mono text-xs break-all text-muted-foreground">
						{#each data.shared as f (f)}
							<li>src/{f}</li>
						{/each}
					</ul>
				{/if}
			</div>
		</section>

		{#if data.related.length > 0}
			<section aria-label="Related components">
				<h2 class="text-lg font-semibold tracking-tight text-foreground">Related</h2>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#each data.related as rel (rel.slug)}
						<a
							href="/components/{rel.slug}"
							class="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							{rel.title}
						</a>
					{/each}
				</div>
			</section>
		{/if}
	</aside>
</div>

<!-- Prev / next -->
<nav aria-label="More components" class="mt-14 grid gap-3 border-t border-border pt-8 sm:grid-cols-2">
	{#if data.prev}
		<a
			href="/components/{data.prev.slug}"
			class="group rounded-3xl border border-border bg-card p-5 outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span class="inline-flex items-center gap-1 text-sm text-muted-foreground">
				<ArrowLeft class="size-3.5 transition-transform group-hover:-translate-x-0.5" /> Previous
			</span>
			<span class="mt-1 block font-medium text-foreground">{data.prev.title}</span>
			<span class="font-mono text-xs text-muted-foreground">{data.prev.slug}</span>
		</a>
	{:else}
		<span></span>
	{/if}
	{#if data.next}
		<a
			href="/components/{data.next.slug}"
			class="group rounded-3xl border border-border bg-card p-5 text-right outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span class="inline-flex items-center gap-1 text-sm text-muted-foreground">
				Next <ArrowRight class="size-3.5 transition-transform group-hover:translate-x-0.5" />
			</span>
			<span class="mt-1 block font-medium text-foreground">{data.next.title}</span>
			<span class="font-mono text-xs text-muted-foreground">{data.next.slug}</span>
		</a>
	{/if}
</nav>
