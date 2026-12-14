<script lang="ts" module>
	import {
		ShaderMount,
		ShaderFitOptions,
		getShaderColorFromString,
		meshGradientFragmentShader,
		grainGradientFragmentShader,
		dotGridFragmentShader,
		dotOrbitFragmentShader,
		warpFragmentShader,
		wavesFragmentShader,
		waterFragmentShader,
		voronoiFragmentShader,
		swirlFragmentShader,
		smokeRingFragmentShader,
		staticRadialGradientFragmentShader,
		neuroNoiseFragmentShader,
		metaballsFragmentShader,
		godRaysFragmentShader,
		spiralFragmentShader,
		ditheringFragmentShader,
		pulsingBorderFragmentShader,
		colorPanelsFragmentShader,
		staticMeshGradientFragmentShader,
		simplexNoiseFragmentShader,
		perlinNoiseFragmentShader
	} from '@paper-design/shaders';
	import * as Shaders from '@paper-design/shaders';
	import { SHADER_DEFAULT_PARAMS } from '../../shader-defaults';

	export type ShaderBackgroundVariant =
		| 'mesh-gradient'
		| 'grain-gradient'
		| 'dot-grid'
		| 'dot-orbit'
		| 'warp'
		| 'waves'
		| 'water'
		| 'voronoi'
		| 'swirl'
		| 'smoke-ring'
		| 'static-radial-gradient'
		| 'neuro-noise'
		| 'metaballs'
		| 'god-rays'
		| 'spiral'
		| 'dithering'
		| 'pulsing-border'
		| 'color-panels'
		| 'static-mesh-gradient'
		| 'simplex-noise'
		| 'perlin-noise';

	export const SHADER_BACKGROUND_VARIANTS = Object.keys(
		SHADER_DEFAULT_PARAMS
	) as ShaderBackgroundVariant[];

	const FRAGMENTS: Record<ShaderBackgroundVariant, string> = {
		'mesh-gradient': meshGradientFragmentShader,
		'grain-gradient': grainGradientFragmentShader,
		'dot-grid': dotGridFragmentShader,
		'dot-orbit': dotOrbitFragmentShader,
		warp: warpFragmentShader,
		waves: wavesFragmentShader,
		water: waterFragmentShader,
		voronoi: voronoiFragmentShader,
		swirl: swirlFragmentShader,
		'smoke-ring': smokeRingFragmentShader,
		'static-radial-gradient': staticRadialGradientFragmentShader,
		'neuro-noise': neuroNoiseFragmentShader,
		metaballs: metaballsFragmentShader,
		'god-rays': godRaysFragmentShader,
		spiral: spiralFragmentShader,
		dithering: ditheringFragmentShader,
		'pulsing-border': pulsingBorderFragmentShader,
		'color-panels': colorPanelsFragmentShader,
		'static-mesh-gradient': staticMeshGradientFragmentShader,
		'simplex-noise': simplexNoiseFragmentShader,
		'perlin-noise': perlinNoiseFragmentShader
	};

	/** Variants with no `speed` param: static patterns that never animate. */
	const STATIC_VARIANTS = new Set<ShaderBackgroundVariant>(['dot-grid', 'waves']);

	const SIZING_UNIFORMS: Record<string, string> = {
		scale: 'u_scale',
		rotation: 'u_rotation',
		offsetX: 'u_offsetX',
		offsetY: 'u_offsetY',
		originX: 'u_originX',
		originY: 'u_originY',
		worldWidth: 'u_worldWidth',
		worldHeight: 'u_worldHeight'
	};

	function snake(key: string) {
		return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
	}

	function enumValue(value: string) {
		for (const exported of Object.values(Shaders)) {
			if (
				exported &&
				typeof exported === 'object' &&
				value in (exported as Record<string, unknown>)
			) {
				const v = (exported as Record<string, unknown>)[value];
				if (typeof v === 'number') return v;
			}
		}
		return value;
	}

	/**
	 * Build ShaderMount uniforms from React-style params. Generic conversion:
	 * sizing keys map explicitly, `colors` becomes vec4 array + count, single
	 * `color*` strings become vec4, enum strings resolve via the exported
	 * shape/option maps, everything else snake_cases to `u_<key>`.
	 */
	function buildUniforms(params: Record<string, unknown>) {
		const uniforms: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(params)) {
			if (key === 'speed' || key === 'frame') continue;
			if (key === 'fit') {
				uniforms.u_fit =
					ShaderFitOptions[value as keyof typeof ShaderFitOptions] ?? value;
				continue;
			}
			if (key in SIZING_UNIFORMS) {
				uniforms[SIZING_UNIFORMS[key]] = value;
				continue;
			}
			if (key === 'colors' && Array.isArray(value)) {
				uniforms.u_colors = value.map((c) => getShaderColorFromString(String(c)));
				uniforms.u_colorsCount = value.length;
				continue;
			}
			if (key.startsWith('color') && typeof value === 'string') {
				uniforms[`u_${snake(key)}`] = getShaderColorFromString(value);
				continue;
			}
			if (typeof value === 'string') {
				uniforms[`u_${snake(key)}`] = enumValue(value);
				continue;
			}
			if (typeof value === 'boolean') {
				uniforms[`u_${snake(key)}`] = value ? 1 : 0;
				continue;
			}
			uniforms[`u_${snake(key)}`] = value;
		}
		return uniforms;
	}

	export interface ShaderBackgroundProps {
		/** Which shader pattern to render. */
		variant: ShaderBackgroundVariant;
		/**
		 * Shader params in React prop names (colors, distortion, …), merged over
		 * the variant's defaults from @paper-design/shaders-react presets.
		 */
		params?: Record<string, unknown>;
		/** Animation speed multiplier. Reduced motion freezes animating variants at 0. */
		speed?: number;
		/** Classes merged onto the root element. */
		class?: string;
		/** Inline styles for the root element. */
		style?: string;
	}
</script>

<script lang="ts">
	import { useReducedMotion } from '../../hooks/use-reduced-motion.svelte';
	import { cn } from '../../utils';

	let {
		variant,
		params = {},
		speed,
		class: className,
		style
	}: ShaderBackgroundProps = $props();

	const reduce = useReducedMotion();
	let hostEl = $state<HTMLDivElement | null>(null);

	const mergedParams = $derived({ ...SHADER_DEFAULT_PARAMS[variant], ...params });
	const uniforms = $derived(buildUniforms(mergedParams));
	const effectiveSpeed = $derived(
		reduce.current && !STATIC_VARIANTS.has(variant)
			? 0
			: (speed ?? (mergedParams.speed as number) ?? 1)
	);
	const frame = $derived((mergedParams.frame as number) ?? 0);
	
	$effect(() => {
		const host = hostEl;
		if (!host) return;
		void variant;
		void frame;
		const mount = new ShaderMount(
			host,
			FRAGMENTS[variant],
			uniforms as never,
			undefined,
			effectiveSpeed,
			frame
		);
		return () => mount.dispose();
	});
</script>

<div bind:this={hostEl} class={cn('h-full w-full', className)} {style}></div>
