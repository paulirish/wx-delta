import {
  cToF,
  formatCardinal,
  formatClockTime,
  formatDaylightDelta,
  formatDaylightDuration,
  formatHourLabel,
  formatPrecip,
  formatSpeed,
  formatTemp,
  formatTempDelta,
  formatWeekdayShort,
  getDewPointComfort,
  kmhToMph,
  parseLocalHourFraction,
  type UnitSystem,
  type WeatherData,
} from './weather.ts';

function fmtShortHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

function fmtCompactClock(isoLocal: string): string {
  const timePart = isoLocal.split('T')[1];
  if (!timePart) return '';
  const [hhStr, mmStr] = timePart.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr ?? '0');
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '';
  const suffix = hh >= 12 ? 'p' : 'a';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm.toString().padStart(2, '0')}${suffix}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function deltaTone(val: number, threshold = 1.0): 'warm' | 'cool' | 'flat' {
  if (val >= threshold) return 'warm';
  if (val <= -threshold) return 'cool';
  return 'flat';
}

export interface RibbonGeometry {
  width: number;
  padL: number;
  padR: number;
}

export function getRibbonGeometry(compact: boolean): RibbonGeometry {
  if (compact) {
    return { width: 360, padL: 38, padR: 12 };
  }
  return { width: 820, padL: 108, padR: 22 };
}

export function formatScrubTimeLabel(data: WeatherData, scrubIdx: number): string {
  const idx = Math.min(23, Math.max(0, scrubIdx));
  if (idx === 0) {
    return `NOW · ${formatClockTime(data.currentTime)}`;
  }
  const pt = data.next24Hourly[idx];
  if (!pt) return `+${idx}h`;
  const startDate = data.next24Hourly[0]?.time.split('T')[0] ?? '';
  const ptDate = pt.time.split('T')[0] ?? '';
  const dayPrefix = ptDate && ptDate !== startDate ? `${formatWeekdayShort(ptDate)} ` : '';
  return `${dayPrefix}${formatHourLabel(pt.hour)} (+${idx}h)`;
}

export function renderStackedRibbonReadout(
  data: WeatherData,
  scrubIdx: number,
  unit: UnitSystem,
): string {
  const idx = Math.min(23, Math.max(0, scrubIdx));
  const next = data.next24Hourly[idx] ?? data.current;
  const prev = data.prev24Hourly[idx] ?? data.prevSameHour;
  const isNow = idx === 0;

  const tempDeltaC = next.temperatureC - prev.temperatureC;
  const feelsGapC = next.apparentTempC - next.temperatureC;
  const windDeltaKmh = next.windSpeedKmh - prev.windSpeedKmh;
  const dewDeltaC = next.dewPointC - prev.dewPointC;
  const comfort = getDewPointComfort(next.dewPointC);

  const timeBadge = formatScrubTimeLabel(data, idx);

  const windDiffDisp = Math.round(
    Math.abs(unit === 'imperial' ? kmhToMph(windDeltaKmh) : windDeltaKmh),
  );
  const windDiffSign = windDeltaKmh > 1.5 ? '+' : windDeltaKmh < -1.5 ? '−' : '';
  const windDiffLabel = windDiffDisp === 0 ? '0' : `${windDiffSign}${windDiffDisp}`;

  return `
    <div class="ribbon-readout">
      <div class="ribbon-readout__time">
        <span class="time-pill ${isNow ? 'time-pill--now' : ''}">${escapeHtml(timeBadge)}</span>
        ${!isNow ? `<button type="button" class="reset-now-btn" data-action="reset-now">Reset to now</button>` : ''}
      </div>
      <div class="ribbon-readout__metrics">
        <span class="readout-item">
          <span class="readout-label">Temp</span>
          <strong class="tabular">${formatTemp(next.temperatureC, unit)}</strong>
          <span class="delta delta--${deltaTone(tempDeltaC, 1.0)} tabular">(${formatTempDelta(tempDeltaC, unit, 1)})</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Feels</span>
          <strong class="tabular">${formatTemp(next.apparentTempC, unit)}</strong>
          <span class="muted tabular">(${formatTempDelta(feelsGapC, unit, 0)})</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Sky</span>
          <strong class="tabular">${Math.round(next.cloudCover)}%</strong>
          <span class="muted tabular">(prev ${Math.round(prev.cloudCover)}%)</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Wind</span>
          <strong class="tabular">${formatSpeed(next.windSpeedKmh, unit)} ${formatCardinal(next.windDirectionDeg)}</strong>
          <span class="muted tabular">(${windDiffLabel})</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Dew</span>
          <strong class="tabular">${formatTemp(next.dewPointC, unit)}</strong>
          <span class="muted">${comfort.label} (${formatTempDelta(dewDeltaC, unit, 0)})</span>
        </span>
        ${next.precipMm > 0 || next.precipProb >= 15 ? `
          <span class="readout-item">
            <span class="readout-label">Rain</span>
            <strong class="tabular">${formatPrecip(next.precipMm, unit)}</strong>
            <span class="muted tabular">(${Math.round(next.precipProb)}%)</span>
          </span>
        ` : ''}
      </div>
    </div>
  `;
}

interface ClippedSpan {
  start: number;
  end: number;
  sunriseOffset: number;
  sunsetOffset: number;
  sunriseClock: string;
  sunsetClock: string;
  daylightSec: number;
}

function computeDaylightSpans(data: WeatherData, windowStartHour: number): ClippedSpan[] {
  const days = [
    { dayOffsetHours: 0, daily: data.todayDaily },
    { dayOffsetHours: 24, daily: data.tomorrowDaily },
  ];
  const spans: ClippedSpan[] = [];

  for (const { dayOffsetHours, daily } of days) {
    const srH = parseLocalHourFraction(daily.sunrise) + dayOffsetHours - windowStartHour;
    const ssH = parseLocalHourFraction(daily.sunset) + dayOffsetHours - windowStartHour;
    const start = Math.max(0, Math.min(24, srH));
    const end = Math.max(0, Math.min(24, ssH));
    if (end > start) {
      spans.push({
        start,
        end,
        sunriseOffset: srH,
        sunsetOffset: ssH,
        sunriseClock: fmtCompactClock(daily.sunrise),
        sunsetClock: fmtCompactClock(daily.sunset),
        daylightSec: daily.daylightSec,
      });
    }
  }
  return spans;
}

export function renderStackedRibbonSvg(
  data: WeatherData,
  scrubIdx: number,
  unit: UnitSystem,
  compact = false,
): string {
  const { width: W, padL, padR } = getRibbonGeometry(compact);
  const plotW = W - padL - padR;

  // Rolling 24h geometry: offset 0 = Now, offset 24 = +24h
  const xOfOffset = (offsetH: number): number => padL + (offsetH / 24) * plotW;
  const xOfBin = (i: number): number => padL + ((i + 0.5) / 24) * plotW;

  const idx = Math.min(23, Math.max(0, scrubIdx));
  const scrubX = xOfBin(idx);

  const next24 = data.next24Hourly;
  const prev24 = data.prev24Hourly;
  const windowStartHour = next24[0]?.hour ?? data.currentClockHour;

  const toTemp = (c: number): number => (unit === 'imperial' ? cToF(c) : c);
  const toSpeed = (kmh: number): number => (unit === 'imperial' ? kmhToMph(kmh) : kmh);

  // Vertical layout coordinates
  const yDaylightTop = compact ? 18 : 16;
  const ySkyTop = compact ? 60 : 54;
  const yTempTop = compact ? 128 : 118;
  const tempH = compact ? 102 : 114;
  const yFeelsTop = yTempTop + tempH + (compact ? 26 : 20);
  const feelsH = 44;
  const feelsMidY = yFeelsTop + feelsH / 2;
  const yWindTop = yFeelsTop + feelsH + (compact ? 28 : 20);
  const windH = 46;
  const yDewTop = yWindTop + windH + (compact ? 38 : 34);
  const dewH = 38;
  const H = yDewTop + dewH + 26;

  // Midnight boundary inside the rolling 24h window
  const midnightOffset = windowStartHour > 0 ? 24 - windowStartHour : null;
  const midnightX = midnightOffset !== null ? xOfOffset(midnightOffset) : null;
  const tomorrowLabel = formatWeekdayShort(data.tomorrowDaily.date);

  // =========================================================================
  // TRACK 1: DAYLIGHT & TWILIGHT (clipped to [now, now + 24h])
  // =========================================================================
  const spans = computeDaylightSpans(data, windowStartHour);
  const widestSpan = spans.reduce<ClippedSpan | null>(
    (best, cur) => (!best || cur.end - cur.start > best.end - best.start ? cur : best),
    null,
  );

  const daylightSvg = spans
    .map((sp) => {
      const twStart = Math.max(0, sp.sunriseOffset - 0.65);
      const twEnd = Math.min(24, sp.sunsetOffset + 0.65);
      const twX = xOfOffset(twStart);
      const twW = Math.max(0, xOfOffset(twEnd) - twX);
      const dlX = xOfOffset(sp.start);
      const dlW = Math.max(0, xOfOffset(sp.end) - dlX);

      let labels = '';
      // Show sunrise clock if sunrise occurs inside the window with room
      if (sp.sunriseOffset >= 0.4 && sp.sunriseOffset <= 23.6 && sp.sunriseClock) {
        const srX = xOfOffset(sp.sunriseOffset);
        if (srX - padL > 40) {
          labels += `<text x="${(srX - 5).toFixed(1)}" y="${yDaylightTop + 14}" text-anchor="end" class="svg-axis">${sp.sunriseClock}</text>`;
        }
      }
      // Show sunset clock if sunset occurs inside the window with room
      if (sp.sunsetOffset >= 0.4 && sp.sunsetOffset <= 23.6 && sp.sunsetClock) {
        const ssX = xOfOffset(sp.sunsetOffset);
        if (W - padR - ssX > 40) {
          labels += `<text x="${(ssX + 5).toFixed(1)}" y="${yDaylightTop + 14}" text-anchor="start" class="svg-axis">${sp.sunsetClock}</text>`;
        }
      }
      if (widestSpan === sp && dlW > 64) {
        const durStr = compact
          ? formatDaylightDuration(sp.daylightSec)
          : `${formatDaylightDuration(sp.daylightSec)} (${formatDaylightDelta(data.comparison.daylightDeltaSec)})`;
        labels += `<text x="${(dlX + dlW / 2).toFixed(1)}" y="${yDaylightTop + 14}" text-anchor="middle" class="svg-daylight-text">${escapeHtml(durStr)}</text>`;
      }

      return `
        <rect x="${twX.toFixed(1)}" y="${yDaylightTop}" width="${twW.toFixed(1)}" height="20" fill="var(--warm)" fill-opacity="0.16" />
        <rect x="${dlX.toFixed(1)}" y="${yDaylightTop}" width="${dlW.toFixed(1)}" height="20" fill="var(--warm)" fill-opacity="0.28" />
        ${labels}
      `;
    })
    .join('');

  // =========================================================================
  // TRACK 2: SKY COVER & PRECIPITATION
  // =========================================================================
  const maxPrecipMm = Math.max(
    2.5,
    ...next24.map((p) => p.precipMm),
    ...prev24.map((p) => p.precipMm),
  );
  const cellW = plotW / 24;
  const skyCells = next24
    .map((p, i) => {
      const x = xOfOffset(i);
      const prevCloud = prev24[i]?.cloudCover ?? 0;
      const opNext = (p.cloudCover / 100) * 0.68;
      const opPrev = (prevCloud / 100) * 0.52;
      const rainH = p.precipMm > 0 ? Math.max(3, Math.min(24, (p.precipMm / maxPrecipMm) * 24)) : 0;
      const prevRainH =
        (prev24[i]?.precipMm ?? 0) > 0
          ? Math.max(2, Math.min(8, ((prev24[i]?.precipMm ?? 0) / maxPrecipMm) * 8))
          : 0;
      return `
        <rect x="${x.toFixed(1)}" y="${ySkyTop}" width="${(cellW + 0.4).toFixed(1)}" height="24" fill="var(--cloud-fill)" fill-opacity="${opNext.toFixed(2)}" />
        ${rainH > 0 ? `<rect x="${(x + 1.5).toFixed(1)}" y="${(ySkyTop + 24 - rainH).toFixed(1)}" width="${Math.max(3, cellW - 3).toFixed(1)}" height="${rainH.toFixed(1)}" fill="var(--precip)" rx="1" />` : ''}
        <rect x="${x.toFixed(1)}" y="${ySkyTop + 28}" width="${(cellW + 0.4).toFixed(1)}" height="8" fill="var(--cloud-fill)" fill-opacity="${opPrev.toFixed(2)}" />
        ${prevRainH > 0 ? `<rect x="${(x + 1.5).toFixed(1)}" y="${(ySkyTop + 36 - prevRainH).toFixed(1)}" width="${Math.max(3, cellW - 3).toFixed(1)}" height="${prevRainH.toFixed(1)}" fill="var(--precip)" fill-opacity="0.6" rx="0.5" />` : ''}
      `;
    })
    .join('');

  // =========================================================================
  // TRACK 3: TEMPERATURE (NEXT 24H vs PREV 24H)
  // =========================================================================
  const nTemps = next24.map((p) => toTemp(p.temperatureC));
  const pTemps = prev24.map((p) => toTemp(p.temperatureC));
  const allTemps = [...nTemps, ...pTemps];
  const stepT = unit === 'imperial' ? (Math.max(...allTemps) - Math.min(...allTemps) > 32 ? 10 : 5) : 5;
  const minT = Math.floor((Math.min(...allTemps) - 2) / stepT) * stepT;
  const maxT = Math.ceil((Math.max(...allTemps) + 2) / stepT) * stepT;
  const spanT = Math.max(stepT, maxT - minT);
  const yTempOf = (v: number): number => yTempTop + tempH - ((v - minT) / spanT) * tempH;

  let tempGrid = '';
  for (let v = minT; v <= maxT; v += stepT) {
    const y = yTempOf(v);
    tempGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--rule-subtle)" stroke-dasharray="2 3" />`;
    tempGrid += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="svg-axis">${Math.round(v)}°</text>`;
  }

  let tempRibbons = '';
  for (let i = 0; i < 23; i += 1) {
    const x1 = xOfBin(i);
    const x2 = xOfBin(i + 1);
    const ty1 = yTempOf(nTemps[i] ?? 0);
    const ty2 = yTempOf(nTemps[i + 1] ?? 0);
    const yy1 = yTempOf(pTemps[i] ?? 0);
    const yy2 = yTempOf(pTemps[i + 1] ?? 0);
    const d1 = (nTemps[i] ?? 0) - (pTemps[i] ?? 0);
    const d2 = (nTemps[i + 1] ?? 0) - (pTemps[i + 1] ?? 0);

    if ((d1 >= 0 && d2 >= 0) || (d1 <= 0 && d2 <= 0)) {
      const fill = d1 + d2 >= 0 ? 'var(--warm)' : 'var(--cool)';
      tempRibbons += `<polygon points="${x1.toFixed(1)},${ty1.toFixed(1)} ${x2.toFixed(1)},${ty2.toFixed(1)} ${x2.toFixed(1)},${yy2.toFixed(1)} ${x1.toFixed(1)},${yy1.toFixed(1)}" fill="${fill}" fill-opacity="0.22" />`;
    } else {
      const frac = Math.abs(d1) / (Math.abs(d1) + Math.abs(d2));
      const xm = x1 + (x2 - x1) * frac;
      const ym = ty1 + (ty2 - ty1) * frac;
      const f1 = d1 >= 0 ? 'var(--warm)' : 'var(--cool)';
      const f2 = d2 >= 0 ? 'var(--warm)' : 'var(--cool)';
      tempRibbons += `<polygon points="${x1.toFixed(1)},${ty1.toFixed(1)} ${xm.toFixed(1)},${ym.toFixed(1)} ${x1.toFixed(1)},${yy1.toFixed(1)}" fill="${f1}" fill-opacity="0.22" />`;
      tempRibbons += `<polygon points="${xm.toFixed(1)},${ym.toFixed(1)} ${x2.toFixed(1)},${ty2.toFixed(1)} ${x2.toFixed(1)},${yy2.toFixed(1)}" fill="${f2}" fill-opacity="0.22" />`;
    }
  }

  const pTempPath = pTemps.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOfBin(i).toFixed(1)},${yTempOf(v).toFixed(1)}`).join(' ');
  const nTempPath = nTemps.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOfBin(i).toFixed(1)},${yTempOf(v).toFixed(1)}`).join(' ');

  const nPeakVal = Math.max(...nTemps);
  const nPeakIdx = nTemps.indexOf(nPeakVal);
  const nLowVal = Math.min(...nTemps);
  const nLowIdx = nTemps.indexOf(nLowVal);

  // Nighttime backdrop on Temp track: shade entire plot, then clear clipped daylight spans
  const tempDaylightClear = spans
    .map((sp) => {
      const x = xOfOffset(sp.start);
      const w = Math.max(0, xOfOffset(sp.end) - x);
      return `<rect x="${x.toFixed(1)}" y="${yTempTop}" width="${w.toFixed(1)}" height="${tempH}" fill="var(--surface-card)" />`;
    })
    .join('');

  // =========================================================================
  // TRACK 4: FEELS-LIKE GAP (FEELS - AIR)
  // =========================================================================
  const maxFeelsGap =
    Math.ceil(
      Math.max(
        unit === 'imperial' ? 6 : 4,
        ...next24.map((p) => Math.abs(toTemp(p.apparentTempC) - toTemp(p.temperatureC))),
      ) / 2,
    ) * 2;
  const barW = compact ? 6 : 10;
  const feelsBars = next24
    .map((p, i) => {
      const gap = toTemp(p.apparentTempC) - toTemp(p.temperatureC);
      const barH = Math.min(feelsH / 2 - 2, (Math.abs(gap) / maxFeelsGap) * (feelsH / 2 - 2));
      const barY = gap >= 0 ? feelsMidY - barH : feelsMidY;
      const fill = gap >= 0 ? 'var(--warm)' : 'var(--cool)';
      return `<rect x="${(xOfBin(i) - barW / 2).toFixed(1)}" y="${barY.toFixed(1)}" width="${barW}" height="${Math.max(1.5, barH).toFixed(1)}" fill="${fill}" fill-opacity="0.78" rx="1" />`;
    })
    .join('');

  // =========================================================================
  // TRACK 5: WIND SPEED & DIRECTION
  // =========================================================================
  const nWind = next24.map((p) => toSpeed(p.windSpeedKmh));
  const pWind = prev24.map((p) => toSpeed(p.windSpeedKmh));
  const maxWind = Math.max(
    unit === 'imperial' ? 20 : 30,
    Math.ceil(Math.max(...nWind, ...pWind) / 5) * 5,
  );
  const yWindOf = (v: number): number => yWindTop + windH - (v / maxWind) * windH;
  const nwPath = nWind.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOfBin(i).toFixed(1)},${yWindOf(v).toFixed(1)}`).join(' ');
  const pwPath = pWind.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOfBin(i).toFixed(1)},${yWindOf(v).toFixed(1)}`).join(' ');
  const windUnitShort = unit === 'imperial' ? 'mph' : 'km/h';

  const arrowBins = compact ? [1, 5, 9, 13, 17, 21] : [1, 4, 7, 10, 13, 16, 19, 22];
  const windArrows = arrowBins
    .map((i) => {
      const deg = (next24[i]?.windDirectionDeg ?? 0) + 180;
      const cx = xOfBin(i);
      const cy = yWindTop + windH + 10;
      return `<g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${Math.round(deg)})" opacity="0.78">
        <line x1="0" y1="4" x2="0" y2="-4" stroke="var(--ink-muted)" stroke-width="1.3" stroke-linecap="round" />
        <polyline points="-2.4,-1.3 0,-4 2.4,-1.3" fill="none" stroke="var(--ink-muted)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
      </g>`;
    })
    .join('');

  // =========================================================================
  // TRACK 6: DEW POINT COMFORT
  // =========================================================================
  const nDew = next24.map((p) => toTemp(p.dewPointC));
  const pDew = prev24.map((p) => toTemp(p.dewPointC));
  const rawMinDew = Math.min(...nDew, ...pDew);
  const rawMaxDew = Math.max(...nDew, ...pDew);
  const minDew = Math.floor((rawMinDew - 4) / 5) * 5;
  const maxDew = Math.max(
    minDew + (unit === 'imperial' ? 20 : 12),
    Math.ceil((rawMaxDew + 4) / 5) * 5,
  );
  const yDewOf = (v: number): number => yDewTop + dewH - ((v - minDew) / Math.max(5, maxDew - minDew)) * dewH;
  const ndPath = nDew.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOfBin(i).toFixed(1)},${yDewOf(v).toFixed(1)}`).join(' ');
  const pdPath = pDew.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOfBin(i).toFixed(1)},${yDewOf(v).toFixed(1)}`).join(' ');
  const muggyThreshold = unit === 'imperial' ? 65 : 18.3;
  const muggyY = yDewOf(muggyThreshold);
  const showMuggyBand = muggyY >= yDewTop + 2 && muggyY <= yDewTop + dewH - 4;

  // X-axis ticks: Now on left, then every 3h (desktop) or 6h (compact)
  const tickOffsets = compact ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24];
  const xTicks = tickOffsets
    .map((off) => {
      const x = xOfOffset(off);
      const anchor = off === 0 ? 'start' : off === 24 ? 'end' : 'middle';
      const label = off === 0 ? 'Now' : fmtShortHour(windowStartHour + off);
      return `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="${anchor}" class="svg-axis">${label}</text>`;
    })
    .join('');

  const trackLabels = compact
    ? `
      <text x="${padL}" y="${yDaylightTop - 5}" class="svg-track-label">DAYLIGHT</text>
      <text x="${padL}" y="${ySkyTop - 5}" class="svg-track-label">SKY / RAIN (lower: prev 24h)</text>
      <text x="${padL}" y="${yTempTop - 6}" class="svg-track-label">TEMP (NEXT vs PREV 24H)</text>
      <text x="${padL}" y="${yFeelsTop - 5}" class="svg-track-label">FEELS ± AIR</text>
      <text x="${padL}" y="${yWindTop - 5}" class="svg-track-label">WIND (${windUnitShort})</text>
      <text x="${padL}" y="${yDewTop - 5}" class="svg-track-label">DEW POINT</text>
    `
    : `
      <text x="4" y="${yDaylightTop + 14}" class="svg-track-label">DAYLIGHT</text>
      <text x="4" y="${ySkyTop + 16}" class="svg-track-label">SKY / RAIN</text>
      <text x="4" y="${ySkyTop + 35}" class="svg-sub-label">prev 24h</text>
      <text x="4" y="${yTempTop + tempH / 2 + 4}" class="svg-track-label">TEMP</text>
      <text x="4" y="${feelsMidY + 4}" class="svg-track-label">FEELS ±</text>
      <text x="4" y="${yWindTop + windH / 2 + 4}" class="svg-track-label">WIND</text>
      <text x="4" y="${yDewTop + dewH / 2 + 4}" class="svg-track-label">DEW PT</text>
    `;

  const topAxisWindLabel = compact ? `${maxWind}` : `${maxWind} ${windUnitShort}`;

  return `
    <svg
      class="ribbon-svg"
      id="stacked-ribbon-svg"
      viewBox="0 0 ${W} ${H}"
      role="img"
      aria-label="Synchronized 6-track rolling 24-hour comparison meteogram showing the next 24 hours versus the previous 24 hours"
    >
      ${trackLabels}

      <!-- Track 1: Daylight & Twilight -->
      <rect x="${padL}" y="${yDaylightTop}" width="${plotW}" height="20" rx="3" fill="var(--night-shade)" />
      ${daylightSvg}

      <!-- Track 2: Sky Cover & Precip -->
      <rect x="${padL}" y="${ySkyTop}" width="${plotW}" height="24" fill="none" stroke="var(--rule)" stroke-width="1" />
      ${skyCells}
      <line x1="${padL}" y1="${ySkyTop + 26}" x2="${W - padR}" y2="${ySkyTop + 26}" stroke="var(--rule-subtle)" stroke-width="1" />

      <!-- Track 3: Temperature Delta (nighttime shaded, daytime bright) -->
      <rect x="${padL}" y="${yTempTop}" width="${plotW}" height="${tempH}" fill="var(--night-shade)" />
      ${tempDaylightClear}
      ${tempGrid}
      ${tempRibbons}
      <path d="${pTempPath}" fill="none" stroke="var(--ink-muted)" stroke-width="1.65" stroke-dasharray="4 4" />
      <path d="${nTempPath}" fill="none" stroke="var(--ink)" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" />
      <text x="${xOfBin(nPeakIdx).toFixed(1)}" y="${(yTempOf(nPeakVal) - 7).toFixed(1)}" text-anchor="middle" class="svg-callout">${Math.round(nPeakVal)}°</text>
      <text x="${xOfBin(nLowIdx).toFixed(1)}" y="${(yTempOf(nLowVal) + 14).toFixed(1)}" text-anchor="middle" class="svg-callout">${Math.round(nLowVal)}°</text>

      <!-- Track 4: Feels-Like Deviation from Air Temp -->
      <line x1="${padL}" y1="${yFeelsTop}" x2="${W - padR}" y2="${yFeelsTop}" stroke="var(--rule-subtle)" stroke-dasharray="2 3" />
      <line x1="${padL}" y1="${feelsMidY}" x2="${W - padR}" y2="${feelsMidY}" stroke="var(--rule)" stroke-width="1" />
      <line x1="${padL}" y1="${yFeelsTop + feelsH}" x2="${W - padR}" y2="${yFeelsTop + feelsH}" stroke="var(--rule-subtle)" stroke-dasharray="2 3" />
      <text x="${padL - 6}" y="${yFeelsTop + 4}" text-anchor="end" class="svg-axis">+${maxFeelsGap}°</text>
      <text x="${padL - 6}" y="${feelsMidY + 4}" text-anchor="end" class="svg-axis">0°</text>
      <text x="${padL - 6}" y="${yFeelsTop + feelsH + 3}" text-anchor="end" class="svg-axis">−${maxFeelsGap}°</text>
      ${feelsBars}

      <!-- Track 5: Wind Speed & Direction -->
      <line x1="${padL}" y1="${yWindTop}" x2="${W - padR}" y2="${yWindTop}" stroke="var(--rule-subtle)" stroke-dasharray="2 3" />
      <line x1="${padL}" y1="${yWindTop + windH}" x2="${W - padR}" y2="${yWindTop + windH}" stroke="var(--rule)" stroke-width="1" />
      <text x="${padL - 6}" y="${yWindTop + 4}" text-anchor="end" class="svg-axis">${topAxisWindLabel}</text>
      <text x="${padL - 6}" y="${yWindTop + windH + 3}" text-anchor="end" class="svg-axis">0</text>
      <path d="${pwPath}" fill="none" stroke="var(--ink-muted)" stroke-width="1.5" stroke-dasharray="4 4" />
      <path d="${nwPath}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" />
      ${windArrows}

      <!-- Track 6: Dew Point Comfort -->
      ${showMuggyBand ? `
        <rect x="${padL}" y="${yDewTop}" width="${plotW}" height="${(muggyY - yDewTop).toFixed(1)}" fill="var(--warm)" fill-opacity="0.11" />
        <line x1="${padL}" y1="${muggyY.toFixed(1)}" x2="${W - padR}" y2="${muggyY.toFixed(1)}" stroke="var(--warm)" stroke-opacity="0.55" stroke-dasharray="2 3" />
        <text x="${(W - padR - 4).toFixed(1)}" y="${(muggyY - 4).toFixed(1)}" text-anchor="end" class="svg-muggy-label">${unit === 'imperial' ? '65° muggy' : '18° muggy'}</text>
      ` : ''}
      <line x1="${padL}" y1="${yDewTop + dewH}" x2="${W - padR}" y2="${yDewTop + dewH}" stroke="var(--rule)" stroke-width="1" />
      <text x="${padL - 6}" y="${yDewTop + 5}" text-anchor="end" class="svg-axis">${Math.round(maxDew)}°</text>
      <text x="${padL - 6}" y="${yDewTop + dewH + 3}" text-anchor="end" class="svg-axis">${Math.round(minDew)}°</text>
      <path d="${pdPath}" fill="none" stroke="var(--ink-muted)" stroke-width="1.5" stroke-dasharray="4 4" />
      <path d="${ndPath}" fill="none" stroke="var(--ink)" stroke-width="1.85" stroke-linejoin="round" />

      <!-- Subtle Midnight Day-Boundary Marker -->
      ${midnightX !== null ? `
        <line x1="${midnightX.toFixed(1)}" y1="${yDaylightTop - 2}" x2="${midnightX.toFixed(1)}" y2="${yDewTop + dewH + 4}" stroke="var(--rule)" stroke-width="1" stroke-dasharray="2 3" />
        <text x="${(midnightX + 4).toFixed(1)}" y="${yDaylightTop - 4}" text-anchor="start" class="svg-sub-label">${escapeHtml(tomorrowLabel)} 12a</text>
      ` : ''}

      <!-- Unified Interactive Scrub Crosshair across ALL 6 tracks -->
      <line x1="${scrubX.toFixed(1)}" y1="${yDaylightTop - 2}" x2="${scrubX.toFixed(1)}" y2="${yDewTop + dewH + 4}" stroke="var(--ink)" stroke-width="1.35" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yTempOf(pTemps[idx] ?? 0).toFixed(1)}" r="3.5" fill="var(--surface-card)" stroke="var(--ink-muted)" stroke-width="1.75" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yTempOf(nTemps[idx] ?? 0).toFixed(1)}" r="4.5" fill="var(--ink)" stroke="var(--surface-card)" stroke-width="1.75" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yWindOf(nWind[idx] ?? 0).toFixed(1)}" r="3.5" fill="var(--ink)" stroke="var(--surface-card)" stroke-width="1.5" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yDewOf(nDew[idx] ?? 0).toFixed(1)}" r="3.5" fill="var(--ink)" stroke="var(--surface-card)" stroke-width="1.5" />

      ${xTicks}
    </svg>
  `;
}
