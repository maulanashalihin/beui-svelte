import { getContext } from 'svelte';
import type { VolumeProfileMessages } from './messages';
import type { buildVolumeProfile } from './model';

export type VolumeProfileModel = ReturnType<typeof buildVolumeProfile>;
export type VolumeProfileRowData = VolumeProfileModel['rows'][number];

export interface VolumeProfileContextValue {
	rows: VolumeProfileRowData[];
	poc: VolumeProfileRowData | null;
	valueArea: VolumeProfileModel['valueArea'];
	totalVolume: number;
	maxVolume: number;
	priceLow: number;
	priceHigh: number;
	label: string;
	unit: string;
	t: (key: keyof VolumeProfileMessages, values?: Record<string, string | number>) => string;
	formatPrice: (value: number) => string;
	formatVolume: (value: number) => string;
	color: string;
	pocColor: string;
	describe: (row: VolumeProfileRowData) => string;
	active: VolumeProfileRowData | null;
	activeIndex: number;
	setActive: (id: string | null) => void;
	setActiveIndex: (index: number) => void;
	plotEl: HTMLElement | null;
	tooltipId: string;
	tooltipOpen: boolean;
	setTooltipOpen: (open: boolean) => void;
	reduce: boolean;
	canHover: boolean;
}

export const VOLUME_PROFILE_KEY = 'beui-volume-profile';

export function getVolumeProfile(component = 'VolumeProfile'): VolumeProfileContextValue {
	const ctx = getContext<VolumeProfileContextValue>(VOLUME_PROFILE_KEY);
	if (!ctx) throw new Error(`${component} parts must be rendered inside VolumeProfile.`);
	return ctx;
}
