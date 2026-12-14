<script lang="ts">
	import { Mail, Search } from 'lucide-svelte';
	import Checkbox from '$lib/components/motion/checkbox.svelte';
	import Input from '$lib/components/motion/input.svelte';
	import RadioGroup from '$lib/components/motion/radio-group.svelte';
	import RadioGroupItem from '$lib/components/motion/radio-group-item.svelte';
	import Select from '$lib/components/motion/select.svelte';
	import SelectContent from '$lib/components/motion/select-content.svelte';
	import SelectItem from '$lib/components/motion/select-item.svelte';
	import SelectTrigger from '$lib/components/motion/select-trigger.svelte';
	import SelectValue from '$lib/components/motion/select-value.svelte';
	import Switch from '$lib/components/motion/switch.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	let notifications = $state(true);
	let terms = $state(true);
	let updates = $state(false);
	let plan = $state('pro');
	let country = $state<string | undefined>('jp');
	let email = $state('');
	let query = $state('');

	const emailError = $derived(
		email.length > 0 && !email.includes('@') ? 'Enter a valid email address' : undefined
	);
</script>

{#snippet searchIcon()}
	<Search />
{/snippet}
{#snippet mailIcon()}
	<Mail />
{/snippet}

<svelte:head><title>Form — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Form primitives</h1>

<SoundProvider>
	<div class="mt-10 flex flex-col gap-12">
		<section id="switch" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Switch</h2>
			<Switch sound bind:checked={notifications} label="Enable notifications" />
			<Switch sound checked={false} label="Off" />
			<Switch checked disabled label="Disabled" />
		</section>

		<section id="checkbox" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Checkbox</h2>
			<Checkbox bind:checked={terms} label="Accept terms and conditions" />
			<Checkbox
				bind:checked={updates}
				label="Email me product updates"
				description="One email a month. No spam."
			/>
			<Checkbox checked indeterminate label="Select all (partial)" />
			<Checkbox checked disabled label="Disabled" />
		</section>

		<section id="radio-group" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Radio group</h2>
			<RadioGroup bind:value={plan} class="min-w-48">
				<RadioGroupItem value="starter" label="Starter, free" />
				<RadioGroupItem value="pro" label="Pro, $12/mo" />
				<RadioGroupItem value="team" label="Team, $29/mo" />
				<RadioGroupItem value="legacy" label="Legacy plan" disabled />
			</RadioGroup>
			<p class="text-xs text-neutral-400">Selected: {plan} — arrow keys move &amp; select</p>
		</section>

		<section id="select" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Select</h2>
			<Select bind:value={country} sound class="w-56">
				<SelectTrigger>
					<SelectValue placeholder="Select country" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="us" labelText="United States">United States</SelectItem>
					<SelectItem value="id" labelText="Indonesia">Indonesia</SelectItem>
					<SelectItem value="jp" labelText="Japan">Japan</SelectItem>
					<SelectItem value="de" labelText="Germany">Germany</SelectItem>
					<SelectItem value="br" disabled labelText="Brazil (soon)">Brazil (soon)</SelectItem>
				</SelectContent>
			</Select>
			<p class="text-xs text-neutral-400">Value: {country}</p>
		</section>

		<section id="input" class="flex flex-col gap-3">
			<h2 class="text-sm font-medium text-neutral-500">Input</h2>
			<Input
				label="Email"
				type="email"
				placeholder="you@example.com"
				bind:value={email}
				error={emailError}
				leftIcon={mailIcon}
				class="w-72"
			/>
			<Input
				label="Search"
				placeholder="Search…"
				bind:value={query}
				leftIcon={searchIcon}
				success={query.length > 2}
				reserveErrorLine
				class="w-72"
			/>
			<Input label="Disabled" value="Can't touch this" disabled class="w-72" />
		</section>
	</div>
</SoundProvider>
