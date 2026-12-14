<script lang="ts" module>
	import type { TodoItemStatus } from './todo-list.svelte';

	export interface TodoStatusIconProps {
		/** Task state; sets the icon and text tone. */
		status: TodoItemStatus;
		/** Ring fill from 0 to 100 while in progress; unset spins a partial ring. */
		progress?: number;
	}
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { easeOut } from '../../easing';
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let { status, progress }: TodoStatusIconProps = $props();

	const reduce = useReducedMotion();
	const normalizedProgress = $derived(
		progress === undefined ? 0.68 : Math.min(100, Math.max(0, progress)) / 100
	);
	const spinning = $derived(status === 'in-progress' && progress === undefined && !reduce.current);

	const fillOpacity = new Tween(0, { duration: 180, easing: easeOut });
	const ringProgress = new Tween(0, { duration: 260, easing: easeOut });
	const checkProgress = new Tween(0, { duration: 240, easing: easeOut });
	const xProgress = new Tween(0, { duration: 200, easing: easeOut });

	$effect(() => {
		const dur = (ms: number) => (reduce.current ? 0 : ms);
		void fillOpacity.set(status === 'completed' ? 0.06 : 0, {
			duration: dur(180),
			easing: easeOut
		});
		void ringProgress.set(status === 'in-progress' ? normalizedProgress : 0, {
			duration: dur(260),
			easing: easeOut
		});
		void checkProgress.set(status === 'completed' ? 1 : 0, {
			duration: dur(240),
			easing: easeOut
		});
		void xProgress.set(status === 'cancelled' ? 1 : 0, {
			duration: dur(200),
			easing: easeOut
		});
	});
</script>

<svg
	aria-hidden="true"
	viewBox="0 0 24 24"
	class={cn(
		'mx-0.5 size-5 shrink-0 overflow-visible text-muted-foreground',
		status === 'in-progress' && 'text-foreground',
		status === 'cancelled' && 'text-rose-600 dark:text-rose-400'
	)}
>
	<circle
		cx="12"
		cy="12"
		r="9"
		fill="currentColor"
		fill-opacity={fillOpacity.current}
		stroke="currentColor"
		stroke-width="1.5"
		stroke-dasharray={status === 'pending' ? '2 3' : undefined}
		stroke-linecap="round"
		class={cn(status === 'in-progress' && 'opacity-20')}
	/>
	<circle
		cx="12"
		cy="12"
		r="9"
		pathLength={1}
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-dasharray="1"
		stroke-dashoffset={1 - ringProgress.current}
		opacity={status === 'in-progress' ? 1 : 0}
		class={cn(spinning && 'todo-ring-spin')}
		style="transform-origin: 12px 12px; transform: rotate({spinning ? 0 : -90}deg);"
	/>
	<path
		d="M7.5 12.25 10.5 15.25 16.75 8.75"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		pathLength={1}
		stroke-dasharray="1"
		stroke-dashoffset={1 - checkProgress.current}
		opacity={status === 'completed' ? 1 : 0}
	/>
	<path
		d="M8.5 8.5 15.5 15.5M15.5 8.5 8.5 15.5"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		pathLength={1}
		stroke-dasharray="1"
		stroke-dashoffset={1 - xProgress.current}
		opacity={status === 'cancelled' ? 1 : 0}
	/>
</svg>

<style>
	.todo-ring-spin {
		animation: beui-todo-ring-spin 1.1s linear infinite;
	}
	@keyframes beui-todo-ring-spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
