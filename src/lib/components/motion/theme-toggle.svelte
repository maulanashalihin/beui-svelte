<script lang="ts" module>
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type {
		RectStart,
		ThemeVariant
	} from '../../hooks/use-theme-toggle.svelte';

	export type { RectStart, ThemeVariant };

	/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
	export const themeToggleMessages = {
		switchToLight: 'Switch to light mode',
		switchToDark: 'Switch to dark mode'
	};

	export type ThemeToggleMessages = typeof themeToggleMessages;

	export interface ThemeToggleProps extends Omit<HTMLButtonAttributes, 'class'> {
		/** Animation variant. Default: "rectangle" */
		variant?: ThemeVariant;
		/** Origin direction for the reveal. Default: "bottom-up" */
		start?: RectStart;
		/** Whether dark mode is on (`bind:dark`). */
		dark?: boolean;
		/** Whether dark mode starts on when uncontrolled. Default: false */
		defaultDark?: boolean;
		/** Called with the next state when toggled. */
		onDarkChange?: (dark: boolean) => void;
		/** Classes merged onto the sun and moon icons. */
		iconClass?: string;
		/** Override any built-in string. */
		labels?: Partial<ThemeToggleMessages>;
		/** Classes merged onto the root element. */
		class?: string;
	}
</script>

<script lang="ts">
	import { Moon, Sun } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { useMessages } from '../../hooks/use-messages.svelte';
	import { useThemeToggle } from '../../hooks/use-theme-toggle.svelte';
	import { cn } from '../../utils';
	import ActionSwapIcon from './action-swap/action-swap-icon.svelte';

	let {
		variant = 'rectangle',
		start = 'bottom-up',
		dark: darkProp = $bindable(),
		defaultDark = false,
		onDarkChange,
		iconClass,
		labels,
		class: className,
		onclick,
		...rest
	}: ThemeToggleProps = $props();

	const t = useMessages('themeToggle', themeToggleMessages, () => labels);

	let internalDark = $state(untrack(() => defaultDark));
	const dark = $derived(darkProp === undefined ? internalDark : darkProp);

	const theme = useThemeToggle({
		variant: () => variant,
		start: () => start,
		dark: () => dark,
		setDark: (next) => {
			if (darkProp === undefined) internalDark = next;
			else darkProp = next;
			onDarkChange?.(next);
		}
	});
</script>

{#snippet sunIcon()}
	<Sun class={iconClass} />
{/snippet}
{#snippet moonIcon()}
	<Moon class={iconClass} />
{/snippet}

<button
	type="button"
	aria-label={t(theme.mounted && theme.isDark ? 'switchToLight' : 'switchToDark')}
	onclick={(e) => {
		onclick?.(e);
		if (!e.defaultPrevented) theme.toggle();
	}}
	class={cn('flex items-center justify-center', className)}
	{...rest}
>
	{#if theme.mounted}
		<ActionSwapIcon
			value={theme.isDark ? 'dark' : 'light'}
			animation="blur"
			class={iconClass}
			icon={theme.isDark ? sunIcon : moonIcon}
		/>
	{:else}
		<span class={iconClass} aria-hidden="true"></span>
	{/if}
</button>
