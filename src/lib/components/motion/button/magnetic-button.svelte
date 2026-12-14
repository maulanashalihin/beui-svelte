<script lang="ts" module>
	import type { ButtonProps } from './button-base.svelte';

	export interface MagneticButtonProps extends ButtonProps {
		/** Magnetic pull strength. Default 0.25. */
		strength?: number;
		/** Class applied to the magnetic wrapper. */
		magneticClass?: string;
	}
</script>

<script lang="ts">
	import Magnetic from '../magnetic.svelte';
	import Button from './button-base.svelte';

	let {
		strength = 0.25,
		magneticClass,
		children,
		...rest
	}: MagneticButtonProps = $props();
</script>

<Magnetic {strength} class={magneticClass}>
	<Button {...rest}>
		{@render children?.()}
	</Button>
</Magnetic>
