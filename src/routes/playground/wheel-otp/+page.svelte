<script lang="ts">
	import WheelPicker from '$lib/components/motion/wheel-picker.svelte';
	import OTPInput, { type OTPStatus } from '$lib/components/motion/otp-input.svelte';
	import Switch from '$lib/components/motion/switch.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	const MONTHS = [
		'January', 'February', 'March', 'April', 'May', 'June',
		'July', 'August', 'September', 'October', 'November', 'December'
	];
	const YEARS = Array.from({ length: 60 }, (_, i) => String(1980 + i));

	let month = $state('June');
	let year = $state('2004');
	let day = $state('9');
	let soundOn = $state(false);

	const monthIndex = $derived(MONTHS.indexOf(month));
	const dayCount = $derived(new Date(Number(year), monthIndex + 1, 0).getDate());
	const days = $derived(Array.from({ length: dayCount }, (_, i) => String(i + 1)));

	$effect(() => {
		if (Number(day) > dayCount) day = String(dayCount);
	});

	let code = $state('');
	let otpStatus = $state<OTPStatus>('idle');
	let completedCode = $state('');

	function validate(value: string) {
		code = value;
		if (value.length === 6) {
			otpStatus = value === '123456' ? 'success' : 'error';
		} else {
			otpStatus = 'idle';
		}
	}
</script>

<svelte:head><title>Wheel picker & OTP — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Wheel picker &amp; OTP</h1>

<SoundProvider>
	<div class="mt-10 flex flex-col items-center gap-14">
		<section id="wheel-picker" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">Wheel picker — drag, scroll, or use arrow keys</h2>
			<span class="text-sm text-neutral-500">
				Born
				<span class="font-medium text-foreground tabular-nums">{month} {day}, {year}</span>
			</span>
			<div class="flex items-start gap-3">
				<WheelPicker options={MONTHS} bind:value={month} sound={soundOn} aria-label="Month" class="w-36" />
				<WheelPicker options={days} bind:value={day} sound={soundOn} aria-label="Day" class="w-20" />
				<WheelPicker options={YEARS} bind:value={year} sound={soundOn} aria-label="Year" class="w-24" />
			</div>
			<Switch bind:checked={soundOn} label="Tick sound" />
		</section>

		<section id="otp-input" class="flex flex-col items-center gap-4">
			<h2 class="text-sm font-medium text-neutral-500">OTP input — try 123456</h2>
			<OTPInput
				bind:value={code}
				onChange={validate}
				onComplete={(v) => (completedCode = v)}
				label="Verification code"
				hint="Enter the 6-digit code. 123456 succeeds, anything else fails."
				successMessage="Verified — welcome back."
				errorMessage="That code doesn't match. Try 123456."
				status={otpStatus}
			/>
			<p class="text-xs text-neutral-400" aria-live="polite">
				{code ? `Code: ${code}` : 'Nothing entered yet'}{completedCode ? ` · completed: ${completedCode}` : ''}
			</p>
			<OTPInput length={4} mask label="PIN (masked)" class="mt-4" />
		</section>
	</div>
</SoundProvider>
