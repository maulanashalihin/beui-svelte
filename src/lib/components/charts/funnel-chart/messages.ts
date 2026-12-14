/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const funnelChartMessages = {
	label: 'Conversion funnel',
	unit: 'people',
	empty: 'No funnel data',
	stages: 'Funnel stages',
	fromPrevious: '{percent} from previous stage',
	gained: '{value} gained',
	dropped: '{value} dropped',
	ofStart: '{percent} of starting total',
	stage: '{stage}: {value} {unit}, {percent} of starting total',
	range: '{first} → {last} {unit}',
	overall: 'Overall conversion'
};

export type FunnelChartMessages = typeof funnelChartMessages;
