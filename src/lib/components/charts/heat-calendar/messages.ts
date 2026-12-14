/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const heatCalendarMessages = {
	unit: 'commits',
	cell: '{count} {unit} on {date}',
	cellUndated: '{count} {unit}',
	range: '{start} – {end}',
	days: '{days} days',
	less: 'less',
	more: 'more',
	level: 'Show activity level {level}'
};

export type HeatCalendarMessages = typeof heatCalendarMessages;
