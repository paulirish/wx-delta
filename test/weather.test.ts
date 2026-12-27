import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESET_LOCATIONS,
  buildFallbackWeather,
  computeFeelsLikeBreakdown,
  formatDaylightDelta,
  formatTemp,
  formatTempDelta,
  getDewPointComfort,
} from '../src/weather.ts';
import { renderStackedRibbonReadout, renderStackedRibbonSvg } from '../src/meteogram.ts';

test('temperature and delta formatting handles imperial and metric', () => {
  assert.equal(formatTemp(0, 'imperial'), '32°');
  assert.equal(formatTemp(20, 'metric'), '20°');
  assert.equal(formatTempDelta(2, 'metric', 1), '+2.0°');
  assert.equal(formatTempDelta(-2, 'imperial', 1), '−3.6°');
  assert.equal(formatTempDelta(0.01, 'metric', 1), '0°');
});

test('dew point comfort bands match WeatherSpark thresholds', () => {
  assert.equal(getDewPointComfort(8).label, 'Dry');
  assert.equal(getDewPointComfort(13).label, 'Comfortable');
  assert.equal(getDewPointComfort(17).label, 'Humid');
  assert.equal(getDewPointComfort(20).label, 'Muggy');
  assert.equal(getDewPointComfort(23).label, 'Oppressive');
});

test('daylight delta formatting handles positive, negative, and near-zero values', () => {
  assert.equal(formatDaylightDelta(95), '+1m 35s vs yest');
  assert.equal(formatDaylightDelta(-42), '−42s vs yest');
  assert.equal(formatDaylightDelta(2), 'same as yesterday');
});

test('fallback weather engine builds aligned 24h yesterday and today series', () => {
  const data = buildFallbackWeather(PRESET_LOCATIONS[0]);
  assert.equal(data.yesterdayHourly.length, 24);
  assert.equal(data.todayHourly.length, 24);
  assert.equal(data.source, 'fallback');

  const breakdown = computeFeelsLikeBreakdown(data.current, data.isDay);
  const reconstructed =
    breakdown.airTempC + breakdown.windEffectC + breakdown.humidityEffectC + breakdown.radiativeEffectC;
  assert.ok(Math.abs(reconstructed - breakdown.feelsLikeC) < 0.001);
});

test('stacked ribbon SVG and readout render all 6 tracks cleanly in desktop and compact modes', () => {
  const data = buildFallbackWeather(PRESET_LOCATIONS[0]);
  const svg = renderStackedRibbonSvg(data, 12, 'imperial', false);
  const compactSvg = renderStackedRibbonSvg(data, 12, 'imperial', true);
  const readout = renderStackedRibbonReadout(data, 12, 'imperial');

  assert.match(svg, /DAYLIGHT/);
  assert.match(svg, /SKY \/ RAIN/);
  assert.match(svg, /TEMP/);
  assert.match(svg, /FEELS ±/);
  assert.match(svg, /WIND/);
  assert.match(svg, /DEW PT/);
  assert.match(compactSvg, /viewBox="0 0 360 /);
  assert.match(compactSvg, /DEW POINT/);
  assert.match(readout, /12 PM|NOW/);
});
