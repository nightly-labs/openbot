### Changed

- Agents now draw charts more reliably and with fewer words: they draw a chart block in place of text art
  and do not repeat the chart values in a table.

### Fixed

- A chart block with no header line no longer loses its first row in a timeline, a calendar, a flow, a
  candlestick or a scatter chart.
- A chart block with a chart type as its fence name, such as ```` ```gauge ````, now draws.
- A gauge shows its label, such as "CPU", and a unit "percent" shows as "%".
- A pie chart legend no longer shows the same percent two times.
- Whole currency amounts in charts no longer show ".00".
