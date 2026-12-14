<script lang="ts" module>
	export interface ParachuteProps {
		/** Classes merged onto the root group. */
		class?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils';

	let { class: className }: ParachuteProps = $props();
</script>

<!-- The parachute that opens at a cash out: a scalloped canopy, three lines and the player. -->
<g class={cn('text-primary', className)}>
	<path d="M-9,0Q-9,-11 0,-11Q9,-11 9,0Q6,-3 3,0Q0,-3 -3,0Q-6,-3 -9,0Z" fill="currentColor" />
	<path d="M-9,0L0,10M0,0L0,10M9,0L0,10" stroke="currentColor" stroke-width="0.75" opacity="0.6" fill="none" />
	<circle cy="11.5" r="2" fill="currentColor" />
</g>
