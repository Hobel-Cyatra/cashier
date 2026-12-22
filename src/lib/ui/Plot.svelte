<script lang="ts">
  import { onMount, type ComponentProps } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import {
    BarChartSimple,
    BarChartGrouped,
    BarChartStacked,
    LineChart,
    BarEvent,
    LineEvent,
    ScaleTypes,
    type BarChartOptions,
  } from '@carbon/charts-svelte';
  import { carbonTheme, settings } from '../preferences.svelte.js';
  import { plotAxis, plotIndex, displayValue, type Point, type Kind, type Datum } from './plot.js';
  import { fitChartTooltips } from './chart-tooltip.js';

  let {
    data,
    kind,
    title,
    money,
    axis,
    unit,
    select,
    failed,
  }: {
    data: Point[];
    kind: Kind;
    title: string;
    money: boolean;
    axis: string;
    unit: string;
    select: (index: number) => void;
    failed: () => void;
  } = $props();

  const systemDark = new MediaQuery('prefers-color-scheme: dark');
  const Graph = $derived(
    {
      horizontal: BarChartSimple,
      bar: BarChartSimple,
      grouped: BarChartGrouped,
      stacked: BarChartStacked,
      line: LineChart,
    }[kind],
  );
  let chart = $state.raw<ComponentProps<InstanceType<typeof Graph>>['chart']>();
  const coords = $derived(
    data.map(({ label, group, value }) => ({ label, group, value: Number(value) })),
  );

  function tooltip(_items: unknown, _html: string, datum: Datum) {
    const row = data[plotIndex(data, datum)];
    if (!row) return '';
    const content = document.createElement('span');
    content.textContent =
      row.label + ' · ' + row.group + ' · ' + (money ? 'Rp' : '') + displayValue(row.value, money);
    return content.outerHTML;
  }
  const options = $derived.by((): BarChartOptions => {
    const horizontal = kind === 'horizontal';
    const categories = {
      mapsTo: 'label',
      title: axis,
      scaleType: ScaleTypes.LABELS,
      domain: [...new Set(data.map((p) => p.label))],
    };
    const values = {
      ...plotAxis(data, kind === 'stacked', money),
      title: unit,
      scaleType: ScaleTypes.LINEAR,
    };
    return {
      accessibility: { svgAriaLabel: title },
      locale: { code: 'id-ID', translations: { group: 'Seri', total: 'Jumlah' } },
      theme: carbonTheme(settings.theme, systemDark.current) === 'g80' ? 'g90' : 'g10',
      height: Math.max(300, horizontal ? data.length * 40 + 100 : 340) + 'px',
      animations: false,
      toolbar: { enabled: false },
      axes: horizontal
        ? { left: categories, bottom: values }
        : { bottom: categories, left: values },
      legend: { enabled: new Set(data.map((d) => d.group)).size > 1, clickable: false },
      tooltip: { customHTML: tooltip, showTotal: false },
    };
  });

  onMount(() => {
    const events = chart?.services.events;
    if (!events) {
      failed();
      return;
    }
    const name = kind === 'line' ? LineEvent.POINT_CLICK : BarEvent.BAR_CLICK;
    function click(event: CustomEvent<{ datum: Datum }>) {
      const i = plotIndex(data, event.detail.datum);
      if (i >= 0) select(i);
    }
    events.addEventListener(name, click);
    return () => events.removeEventListener(name, click);
  });
</script>

<!-- The adjacent controls present the exact source values instead of SVG coordinates. -->
<div class="plot" aria-hidden="true" {@attach fitChartTooltips}>
  <Graph bind:chart data={coords} {options} />
</div>

<style>
  .plot {
    min-width: 0;
  }
  .plot :global([role='tooltip']) {
    max-width: min(20rem, calc(100vw - 1rem));
    max-height: calc(100dvh - 1rem);
    overflow: auto;
    overflow-wrap: anywhere;
    white-space: normal;
    pointer-events: auto;
  }
</style>
