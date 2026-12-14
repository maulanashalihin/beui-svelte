import { getContext } from 'svelte';
import type { DateRangePickerContextValue } from './use-date-range-picker.svelte';

export type { DateRangePickerContextValue };

export const DATE_RANGE_PICKER_KEY = 'beui-date-range-picker';

export function useDateRangePickerContext(component: string): DateRangePickerContextValue {
	const ctx = getContext<DateRangePickerContextValue>(DATE_RANGE_PICKER_KEY);
	if (!ctx) throw new Error(`${component} must be used within <DateRangePicker>`);
	return ctx;
}
