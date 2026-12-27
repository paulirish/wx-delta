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

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function deltaTone(val: number, threshold = 0.5): 'warm' | 'cool' | 'flat' {
  if (val >= threshold) return 'warm';
  if (val <= -threshold) return 'cool';
  return 'flat';
}

export function renderStackedRibbonReadout(
  data: WeatherData,
  scrubHour: number,
  unit: UnitSystem,
): string {
  const idx = Math.min(23, Math.max(0, scrubHour));
  const t = data.todayHourly[idx] ?? data.current;
  const y = data.yesterdayHourly[idx] ?? data.yesterdaySameHour;
  const isNow = idx === data.currentHourIndex;

  const tempDeltaC = t.temperatureC - y.temperatureC;
  const feelsGapC = t.apparentTempC - t.temperatureC;
  const windDeltaKmh = t.windSpeedKmh - y.windSpeedKmh;
  const dewDeltaC = t.dewPointC - y.dewPointC;
  const comfort = getDewPointComfort(t.dewPointC);

  const timeBadge = isNow
    ? `NOW · ${formatClockTime(data.currentTime)}`
    : formatHourLabel(idx);

  return `
    <div class="ribbon-readout">
      <div class="ribbon-readout__time">
        <span class="time-pill ${isNow ? 'time-pill--now' : ''}">${escapeHtml(timeBadge)}</span>
        ${!isNow ? `<button type="button" class="reset-now-btn" data-action="reset-now">Reset to now</button>` : ''}
      </div>
      <div class="ribbon-readout__metrics">
        <span class="readout-item">
          <span class="readout-label">Temp</span>
          <strong class="tabular">${formatTemp(t.temperatureC, unit)}</strong>
          <span class="delta delta--${deltaTone(tempDeltaC, 0.3)} tabular">(${formatTempDelta(tempDeltaC, unit, 1)})</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Feels</span>
          <strong class="tabular">${formatTemp(t.apparentTempC, unit)}</strong>
          <span class="muted tabular">(${formatTempDelta(feelsGapC, unit, 0)} vs air)</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Sky</span>
          <strong class="tabular">${Math.round(t.cloudCover)}%</strong>
          <span class="muted tabular">(yest ${Math.round(y.cloudCover)}%)</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Wind</span>
          <strong class="tabular">${formatSpeed(t.windSpeedKmh, unit)} ${formatCardinal(t.windDirectionDeg)}</strong>
          <span class="delta delta--${deltaTone(windDeltaKmh, 2)} tabular">(${windDeltaKmh > 1 ? '+' : windDeltaKmh < -1 ? '−' : ''}${Math.round(Math.abs(unit === 'imperial' ? kmhToMph(windDeltaKmh) : windDeltaKmh))})</span>
        </span>
        <span class="readout-item">
          <span class="readout-label">Dew</span>
          <strong class="tabular">${formatTemp(t.dewPointC, unit)}</strong>
          <span class="muted">${comfort.label} (${formatTempDelta(dewDeltaC, unit, 0)})</span>
        </span>
        ${t.precipMm > 0 || t.precipProb >= 15 ? `
          <span class="readout-item">
            <span class="readout-label">Precip</span>
            <strong class="tabular">${formatPrecip(t.precipMm, unit)}</strong>
            <span class="muted tabular">(${Math.round(t.precipProb)}%)</span>
          </span>
        ` : ''}
      </div>
    </div>
  `;
}

export function renderStackedRibbonSvg(
  data: WeatherData,
  scrubHour: number,
  unit: UnitSystem,
): string {
  const W = 820;
  const H = 456;
  const padL = 86;
  const padR = 18;
  const plotW = W - padL - padR;

  const xOf = (hourFloat: number): number => padL + (hourFloat / 23) * plotW;
  const idx = Math.min(23, Math.max(0, scrubHour));
  const scrubX = xOf(idx);
  const nowFrac = Math.min(23, Math.max(0, parseLocalHourFraction(data.currentTime)));
  const nowX = xOf(nowFrac);

  const today = data.todayHourly;
  const yest = data.yesterdayHourly;

  const toTemp = (c: number): number => (unit === 'imperial' ? cToF(c) : c);
  const toSpeed = (kmh: number): number => (unit === 'imperial' ? kmhToMph(kmh) : kmh);

  // =========================================================================
  // TRACK 1: DAYLIGHT & TWILIGHT (y: 12..34)
  // =========================================================================
  const srH = Math.min(23, Math.max(0, parseLocalHourFraction(data.todayDaily.sunrise)));
  const ssH = Math.min(23, Math.max(0, parseLocalHourFraction(data.todayDaily.sunset)));
  const srX = xOf(srH);
  const ssX = xOf(ssH);
  const twL = Math.max(padL, xOf(srH - 0.65));
  const twR = Math.min(W - padR, xOf(ssH + 0.65));
  const daylightStr = `${formatDaylightDuration(data.todayDaily.daylightSec)} (${formatDaylightDelta(data.comparison.daylightDeltaSec)})`;

  // =========================================================================
  // TRACK 2: SKY COVER & PRECIPITATION (y: 48..94)
  // =========================================================================
  const maxPrecipMm = Math.max(2.5, ...today.map((p) => p.precipMm), ...yest.map((p) => p.precipMm));
  const cellW = plotW / 24;
  const skyCells = today
    .map((p, h) => {
      const x = padL + h * cellW;
      const yCloud = yest[h]?.cloudCover ?? 0;
      const opT = (p.cloudCover / 100) * 0.56;
      const opY = (yCloud / 100) * 0.45;
      const rainH = p.precipMm > 0 ? Math.max(3, Math.min(24, (p.precipMm / maxPrecipMm) * 24)) : 0;
      const yRainH = (yest[h]?.precipMm ?? 0) > 0 ? Math.max(2, Math.min(8, ((yest[h]?.precipMm ?? 0) / maxPrecipMm) * 8)) : 0;
      return `
        <rect x="${x.toFixed(1)}" y="50" width="${(cellW + 0.5).toFixed(1)}" height="24" fill="var(--ink)" fill-opacity="${opT.toFixed(2)}" />
        ${rainH > 0 ? `<rect x="${(x + 2).toFixed(1)}" y="${(74 - rainH).toFixed(1)}" width="${Math.max(4, cellW - 4).toFixed(1)}" height="${rainH.toFixed(1)}" fill="var(--cool)" rx="1" />` : ''}
        <rect x="${x.toFixed(1)}" y="78" width="${(cellW + 0.5).toFixed(1)}" height="8" fill="var(--ink-muted)" fill-opacity="${opY.toFixed(2)}" />
        ${yRainH > 0 ? `<rect x="${(x + 2).toFixed(1)}" y="${(86 - yRainH).toFixed(1)}" width="${Math.max(4, cellW - 4).toFixed(1)}" height="${yRainH.toFixed(1)}" fill="var(--cool)" fill-opacity="0.55" rx="0.5" />` : ''}
      `;
    })
    .join('');

  // =========================================================================
  // TRACK 3: TEMPERATURE TODAY VS YESTERDAY (y: 108..232)
  // =========================================================================
  const tTemps = today.map((p) => toTemp(p.temperatureC));
  const yTemps = yest.map((p) => toTemp(p.temperatureC));
  const allTemps = [...tTemps, ...yTemps];
  const stepT = unit === 'imperial' ? (Math.max(...allTemps) - Math.min(...allTemps) > 32 ? 10 : 5) : 5;
  const minT = Math.floor((Math.min(...allTemps) - 2) / stepT) * stepT;
  const maxT = Math.ceil((Math.max(...allTemps) + 2) / stepT) * stepT;
  const spanT = Math.max(stepT, maxT - minT);
  const yTempOf = (v: number): number => 112 + 114 - ((v - minT) / spanT) * 114;

  let tempGrid = '';
  for (let v = minT; v <= maxT; v += stepT) {
    const y = yTempOf(v);
    tempGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--rule-subtle)" stroke-dasharray="2 3" />`;
    tempGrid += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="svg-axis">${Math.round(v)}°</text>`;
  }

  let tempRibbons = '';
  for (let h = 0; h < 23; h += 1) {
    const x1 = xOf(h);
    const x2 = xOf(h + 1);
    const ty1 = yTempOf(tTemps[h] ?? 0);
    const ty2 = yTempOf(tTemps[h + 1] ?? 0);
    const yy1 = yTempOf(yTemps[h] ?? 0);
    const yy2 = yTempOf(yTemps[h + 1] ?? 0);
    const d1 = (tTemps[h] ?? 0) - (yTemps[h] ?? 0);
    const d2 = (tTemps[h + 1] ?? 0) - (yTemps[h + 1] ?? 0);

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

  const yTempPath = yTemps.map((v, h) => `${h === 0 ? 'M' : 'L'}${xOf(h).toFixed(1)},${yTempOf(v).toFixed(1)}`).join(' ');
  const tTempPath = tTemps.map((v, h) => `${h === 0 ? 'M' : 'L'}${xOf(h).toFixed(1)},${yTempOf(v).toFixed(1)}`).join(' ');

  // High / Low annotation dots on Today's curve
  const tPeakVal = Math.max(...tTemps);
  const tPeakIdx = tTemps.indexOf(tPeakVal);
  const tLowVal = Math.min(...tTemps);
  const tLowIdx = tTemps.indexOf(tLowVal);

  // =========================================================================
  // TRACK 4: FEELS-LIKE GAP (FEELS - AIR) (y: 248..294)
  // =========================================================================
  const feelsMidY = 271;
  const maxFeelsGap = Math.max(
    unit === 'imperial' ? 8 : 5,
    ...today.map((p) => Math.abs(toTemp(p.apparentTempC) - toTemp(p.temperatureC))),
  );
  const feelsBars = today
    .map((p, h) => {
      const gap = toTemp(p.apparentTempC) - toTemp(p.temperatureC);
      const yGap = yest[h] ? toTemp(yest[h].apparentTempC) - toTemp(yest[h].temperatureC) : 0;
      const barH = Math.min(20, (Math.abs(gap) / maxFeelsGap) * 20);
      const yBarH = Math.min(20, (Math.abs(yGap) / maxFeelsGap) * 20);
      const barY = gap >= 0 ? feelsMidY - barH : feelsMidY;
      const yBarY = yGap >= 0 ? feelsMidY - yBarH : feelsMidY;
      const fill = gap >= 0 ? 'var(--warm)' : 'var(--cool)';
      return `
        <rect x="${(xOf(h) - 6).toFixed(1)}" y="${yBarY.toFixed(1)}" width="12" height="${Math.max(1, yBarH).toFixed(1)}" fill="none" stroke="var(--ink-muted)" stroke-opacity="0.35" stroke-width="1" rx="1" />
        <rect x="${(xOf(h) - 5).toFixed(1)}" y="${barY.toFixed(1)}" width="10" height="${Math.max(1.5, barH).toFixed(1)}" fill="${fill}" fill-opacity="0.72" rx="1" />
      `;
    })
    .join('');

  // =========================================================================
  // TRACK 5: WIND SPEED & DIRECTION (y: 308..362)
  // =========================================================================
  const tWind = today.map((p) => toSpeed(p.windSpeedKmh));
  const yWind = yest.map((p) => toSpeed(p.windSpeedKmh));
  const maxWind = Math.max(unit === 'imperial' ? 20 : 30, Math.ceil(Math.max(...tWind, ...yWind) / 5) * 5);
  const yWindOf = (v: number): number => 312 + 46 - (v / maxWind) * 46;
  const twPath = tWind.map((v, h) => `${h === 0 ? 'M' : 'L'}${xOf(h).toFixed(1)},${yWindOf(v).toFixed(1)}`).join(' ');
  const ywPath = yWind.map((v, h) => `${h === 0 ? 'M' : 'L'}${xOf(h).toFixed(1)},${yWindOf(v).toFixed(1)}`).join(' ');

  const windArrows = [0, 3, 6, 9, 12, 15, 18, 21]
    .map((h) => {
      const deg = (today[h]?.windDirectionDeg ?? 0) + 180; // Arrow points in direction wind blows toward
      const cx = xOf(h);
      return `<g transform="translate(${cx.toFixed(1)}, 366) rotate(${Math.round(deg)})" opacity="0.75">
        <line x1="0" y1="4.5" x2="0" y2="-4.5" stroke="var(--ink-muted)" stroke-width="1.3" stroke-linecap="round" />
        <polyline points="-2.6,-1.5 0,-4.5 2.6,-1.5" fill="none" stroke="var(--ink-muted)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
      </g>`;
    })
    .join('');

  // =========================================================================
  // TRACK 6: DEW POINT COMFORT (y: 382..424)
  // =========================================================================
  const tDew = today.map((p) => toTemp(p.dewPointC));
  const yDew = yest.map((p) => toTemp(p.dewPointC));
  const minDew = Math.min(unit === 'imperial' ? 35 : 2, Math.floor((Math.min(...tDew, ...yDew) - 4) / 5) * 5);
  const maxDew = Math.max(unit === 'imperial' ? 75 : 24, Math.ceil((Math.max(...tDew, ...yDew) + 4) / 5) * 5);
  const yDewOf = (v: number): number => 384 + 38 - ((v - minDew) / Math.max(5, maxDew - minDew)) * 38;
  const tdPath = tDew.map((v, h) => `${h === 0 ? 'M' : 'L'}${xOf(h).toFixed(1)},${yDewOf(v).toFixed(1)}`).join(' ');
  const ydPath = yDew.map((v, h) => `${h === 0 ? 'M' : 'L'}${xOf(h).toFixed(1)},${yDewOf(v).toFixed(1)}`).join(' ');
  const muggyThreshold = unit === 'imperial' ? 65 : 18.3;
  const muggyY = yDewOf(muggyThreshold);

  // X-axis labels
  const xTicks = [0, 3, 6, 9, 12, 15, 18, 21, 23]
    .map((h) => `<text x="${xOf(h).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="svg-axis">${fmtShortHour(h)}</text>`)
    .join('');

  return `
    <svg
      class="ribbon-svg"
      id="stacked-ribbon-svg"
      viewBox="0 0 ${W} ${H}"
      role="img"
      aria-label="Synchronized 6-track 24-hour comparison meteogram showing today versus yesterday across daylight, sky cover, temperature, feels-like deviation, wind, and dew point"
    >
      <!-- Left Track Labels -->
      <text x="4" y="27" class="svg-track-label">DAYLIGHT</text>
      <text x="4" y="67" class="svg-track-label">SKY / RAIN</text>
      <text x="4" y="85" class="svg-sub-label">yest sky</text>
      <text x="4" y="172" class="svg-track-label">TEMP</text>
      <text x="4" y="275" class="svg-track-label">FEELS ±</text>
      <text x="4" y="338" class="svg-track-label">WIND</text>
      <text x="4" y="407" class="svg-track-label">DEW PT</text>

      <!-- Track 1: Daylight & Twilight -->
      <rect x="${padL}" y="12" width="${plotW}" height="20" rx="3" fill="var(--ink)" fill-opacity="0.11" />
      <rect x="${twL.toFixed(1)}" y="12" width="${Math.max(0, twR - twL).toFixed(1)}" height="20" fill="var(--warm)" fill-opacity="0.18" />
      <rect x="${srX.toFixed(1)}" y="12" width="${Math.max(0, ssX - srX).toFixed(1)}" height="20" fill="var(--warm)" fill-opacity="0.32" />
      <text x="${((srX + ssX) / 2).toFixed(1)}" y="26" text-anchor="middle" class="svg-daylight-text">${escapeHtml(daylightStr)}</text>

      <!-- Track 2: Sky Cover & Precip -->
      <rect x="${padL}" y="50" width="${plotW}" height="24" fill="none" stroke="var(--rule)" stroke-width="1" />
      ${skyCells}
      <line x1="${padL}" y1="76" x2="${W - padR}" y2="76" stroke="var(--rule-subtle)" stroke-width="1" />

      <!-- Track 3: Temperature Delta -->
      <rect x="${srX.toFixed(1)}" y="112" width="${Math.max(0, ssX - srX).toFixed(1)}" height="114" fill="var(--ink)" fill-opacity="0.025" />
      ${tempGrid}
      ${tempRibbons}
      <path d="${yTempPath}" fill="none" stroke="var(--ink-muted)" stroke-width="1.75" stroke-dasharray="4 4" />
      <path d="${tTempPath}" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
      <text x="${xOf(tPeakIdx).toFixed(1)}" y="${(yTempOf(tPeakVal) - 8).toFixed(1)}" text-anchor="middle" class="svg-callout">${Math.round(tPeakVal)}°</text>
      <text x="${xOf(tLowIdx).toFixed(1)}" y="${(yTempOf(tLowVal) + 15).toFixed(1)}" text-anchor="middle" class="svg-callout">${Math.round(tLowVal)}°</text>

      <!-- Track 4: Feels-Like Deviation from Air Temp -->
      <line x1="${padL}" y1="${feelsMidY}" x2="${W - padR}" y2="${feelsMidY}" stroke="var(--rule)" stroke-width="1" />
      <text x="${padL - 8}" y="${feelsMidY + 4}" text-anchor="end" class="svg-axis">0°</text>
      ${feelsBars}

      <!-- Track 5: Wind Speed & Direction -->
      <line x1="${padL}" y1="312" x2="${W - padR}" y2="312" stroke="var(--rule-subtle)" stroke-dasharray="2 3" />
      <line x1="${padL}" y1="358" x2="${W - padR}" y2="358" stroke="var(--rule)" stroke-width="1" />
      <text x="${padL - 8}" y="316" text-anchor="end" class="svg-axis">${maxWind}</text>
      <text x="${padL - 8}" y="361" text-anchor="end" class="svg-axis">0</text>
      <path d="${ywPath}" fill="none" stroke="var(--ink-muted)" stroke-width="1.5" stroke-dasharray="4 4" />
      <path d="${twPath}" fill="none" stroke="var(--cool)" stroke-width="2" stroke-linejoin="round" />
      ${windArrows}

      <!-- Track 6: Dew Point Comfort -->
      ${muggyY >= 384 && muggyY <= 422 ? `
        <rect x="${padL}" y="384" width="${plotW}" height="${(muggyY - 384).toFixed(1)}" fill="var(--warm)" fill-opacity="0.1" />
        <line x1="${padL}" y1="${muggyY.toFixed(1)}" x2="${W - padR}" y2="${muggyY.toFixed(1)}" stroke="var(--warm)" stroke-opacity="0.45" stroke-dasharray="2 3" />
      ` : ''}
      <line x1="${padL}" y1="422" x2="${W - padR}" y2="422" stroke="var(--rule)" stroke-width="1" />
      <text x="${padL - 8}" y="390" text-anchor="end" class="svg-axis">${Math.round(maxDew)}°</text>
      <text x="${padL - 8}" y="424" text-anchor="end" class="svg-axis">${Math.round(minDew)}°</text>
      <path d="${ydPath}" fill="none" stroke="var(--ink-muted)" stroke-width="1.5" stroke-dasharray="4 4" />
      <path d="${tdPath}" fill="none" stroke="var(--ink)" stroke-width="1.85" stroke-linejoin="round" />

      <!-- Current-Time Dashed Reference Line (when scrubbed elsewhere) -->
      ${idx !== data.currentHourIndex ? `
        <line x1="${nowX.toFixed(1)}" y1="8" x2="${nowX.toFixed(1)}" y2="426" stroke="var(--ink-muted)" stroke-width="1" stroke-dasharray="3 3" opacity="0.6" />
      ` : ''}

      <!-- Unified Interactive Scrub Crosshair across ALL 6 tracks -->
      <line x1="${scrubX.toFixed(1)}" y1="8" x2="${scrubX.toFixed(1)}" y2="428" stroke="var(--ink)" stroke-width="1.35" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yTempOf(yTemps[idx] ?? 0).toFixed(1)}" r="3.5" fill="var(--surface-card)" stroke="var(--ink-muted)" stroke-width="1.75" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yTempOf(tTemps[idx] ?? 0).toFixed(1)}" r="4.5" fill="var(--ink)" stroke="var(--surface-card)" stroke-width="1.75" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yWindOf(tWind[idx] ?? 0).toFixed(1)}" r="3.5" fill="var(--cool)" stroke="var(--surface-card)" stroke-width="1.5" />
      <circle cx="${scrubX.toFixed(1)}" cy="${yDewOf(tDew[idx] ?? 0).toFixed(1)}" r="3.5" fill="var(--ink)" stroke="var(--surface-card)" stroke-width="1.5" />

      ${xTicks}
    </svg>
  `;
}
