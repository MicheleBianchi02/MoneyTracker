/** Colours of the categories in a chart, defined in app.css. */
export const CHART_COLORS = 8;

/** index: the position among the categories of the chart. Undefined: those added together. */
export const chartColor = (index: number | undefined) => `var(--mt-chart-${index ?? 'other'})`;

/** Two things side by side: distinct for colour-blind people in both themes. */
export const FIRST_COLOR = chartColor(0);
export const SECOND_COLOR = chartColor(3);

/** The key of the categories added together. No category can have it. */
export const OTHER = '';

/** One amount per month or year. */
export type ChartSeries = { key: string; name: string; color: string; values: number[] };
/** A month or a year. label is the short name for the scale. */
export type ChartColumn = { key: string; name: string; label: string };
