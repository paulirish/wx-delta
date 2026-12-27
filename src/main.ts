import { renderStackedRibbonReadout, renderStackedRibbonSvg } from './meteogram.ts';
import {
  PRESET_LOCATIONS,
  buildComparisonSummary,
  buildFallbackWeather,
  computeFeelsLikeBreakdown,
  decodeWeatherCode,
  fetchWeather,
  formatCardinal,
  formatClockTime,
  formatHourLabel,
  formatPrecip,
  formatPressure,
  formatPressureDelta,
  formatSpeed,
  formatSpeedDelta,
  formatTemp,
  formatTempDelta,
  getDewPointComfort,
  getUvCategory,
  searchLocations,
  type GeoLocation,
  type UnitSystem,
  type WeatherData,
} from './weather.ts';

interface AppState {
  unit: UnitSystem;
  savedLocations: GeoLocation[];
  activeLocation: GeoLocation;
  data: WeatherData | null;
  scrubHour: number;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  searchResults: GeoLocation[];
  searchOpen: boolean;
  searchActiveIdx: number;
}

const STORAGE_UNIT_KEY = 'yest-today:unit';
const STORAGE_LOCATIONS_KEY = 'yest-today:locations';
const STORAGE_ACTIVE_KEY = 'yest-today:active';

function loadUnit(): UnitSystem {
  try {
    const saved = localStorage.getItem(STORAGE_UNIT_KEY);
    if (saved === 'metric' || saved === 'imperial') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'imperial';
}

function loadSavedLocations(): GeoLocation[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOCATIONS_KEY);
    if (raw) {
      const parsed: GeoLocation[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return [...PRESET_LOCATIONS];
}

function loadActiveLocation(saved: GeoLocation[]): GeoLocation {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_KEY);
    if (raw) {
      const parsed: GeoLocation = JSON.parse(raw);
      if (parsed && typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return saved[0] ?? PRESET_LOCATIONS[0];
}

function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_UNIT_KEY, state.unit);
    localStorage.setItem(STORAGE_LOCATIONS_KEY, JSON.stringify(state.savedLocations));
    localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(state.activeLocation));
  } catch {
    // Ignore storage errors
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function deltaTone(val: number, threshold = 0.4): 'warm' | 'cool' | 'flat' {
  if (val >= threshold) return 'warm';
  if (val <= -threshold) return 'cool';
  return 'flat';
}

const initialSaved = loadSavedLocations();
const state: AppState = {
  unit: loadUnit(),
  savedLocations: initialSaved,
  activeLocation: loadActiveLocation(initialSaved),
  data: null,
  scrubHour: 7,
  loading: true,
  error: null,
  searchQuery: '',
  searchResults: [],
  searchOpen: false,
  searchActiveIdx: -1,
};

let weatherAbort: AbortController | null = null;
let searchAbort: AbortController | null = null;
let searchDebounce: number | null = null;

function announce(message: string): void {
  const el = document.getElementById('live-status');
  if (el) {
    el.textContent = message;
  }
}

function isPinned(loc: GeoLocation): boolean {
  return state.savedLocations.some((item) => item.id === loc.id);
}

function formatLocationSubtitle(loc: GeoLocation): string {
  return [loc.admin1, loc.country].filter(Boolean).join(', ');
}

function renderLedger(data: WeatherData, scrubHour: number, unit: UnitSystem): string {
  const idx = Math.min(23, Math.max(0, scrubHour));
  const t = data.todayHourly[idx] ?? data.current;
  const y = data.yesterdayHourly[idx] ?? data.yesterdaySameHour;
  const tDaily = data.todayDaily;
  const yDaily = data.yesterdayDaily;

  const tempDeltaC = t.temperatureC - y.temperatureC;
  const feelsDeltaC = t.apparentTempC - y.apparentTempC;
  const dewDeltaC = t.dewPointC - y.dewPointC;
  const windDeltaKmh = t.windSpeedKmh - y.windSpeedKmh;
  const cloudDelta = t.cloudCover - y.cloudCover;
  const pressDeltaHpa = t.pressureHpa - y.pressureHpa;
  const precipDeltaMm = tDaily.precipSumMm - yDaily.precipSumMm;
  const highDeltaC = tDaily.tempMaxC - yDaily.tempMaxC;
  const lowDeltaC = tDaily.tempMinC - yDaily.tempMinC;

  const tComfort = getDewPointComfort(t.dewPointC);
  const yComfort = getDewPointComfort(y.dewPointC);

  const rows = [
    {
      label: `Temperature (${formatHourLabel(idx)})`,
      yest: formatTemp(y.temperatureC, unit),
      today: formatTemp(t.temperatureC, unit),
      delta: formatTempDelta(tempDeltaC, unit, 1),
      tone: deltaTone(tempDeltaC, 0.3),
      context: `Feels ${formatTemp(t.apparentTempC, unit)} vs ${formatTemp(y.apparentTempC, unit)} (${formatTempDelta(feelsDeltaC, unit, 0)})`,
    },
    {
      label: 'Daily High / Low',
      yest: `${formatTemp(yDaily.tempMaxC, unit)} / ${formatTemp(yDaily.tempMinC, unit)}`,
      today: `${formatTemp(tDaily.tempMaxC, unit)} / ${formatTemp(tDaily.tempMinC, unit)}`,
      delta: `${formatTempDelta(highDeltaC, unit, 0)} / ${formatTempDelta(lowDeltaC, unit, 0)}`,
      tone: deltaTone(highDeltaC, 0.5),
      context: decodeWeatherCode(tDaily.weatherCode).label,
    },
    {
      label: 'Dew Point (Comfort)',
      yest: `${formatTemp(y.dewPointC, unit)} ${yComfort.label}`,
      today: `${formatTemp(t.dewPointC, unit)} ${tComfort.label}`,
      delta: formatTempDelta(dewDeltaC, unit, 0),
      tone: deltaTone(dewDeltaC, 0.5),
      context: tComfort.rangeDescription,
    },
    {
      label: 'Wind Speed',
      yest: `${formatSpeed(y.windSpeedKmh, unit)} ${formatCardinal(y.windDirectionDeg)}`,
      today: `${formatSpeed(t.windSpeedKmh, unit)} ${formatCardinal(t.windDirectionDeg)}`,
      delta: formatSpeedDelta(windDeltaKmh, unit),
      tone: deltaTone(windDeltaKmh, 2),
      context: `Gusts to ${formatSpeed(t.windGustsKmh, unit)}`,
    },
    {
      label: 'Cloud Cover',
      yest: `${Math.round(y.cloudCover)}%`,
      today: `${Math.round(t.cloudCover)}%`,
      delta: `${cloudDelta > 0.5 ? '+' : cloudDelta < -0.5 ? '−' : ''}${Math.round(Math.abs(cloudDelta))}%`,
      tone: deltaTone(cloudDelta, 5),
      context: cloudDelta <= -15 ? 'Clearer sky' : cloudDelta >= 15 ? 'Cloudier sky' : 'Similar sky cover',
    },
    {
      label: 'Surface Pressure',
      yest: formatPressure(y.pressureHpa, unit),
      today: formatPressure(t.pressureHpa, unit),
      delta: formatPressureDelta(pressDeltaHpa, unit),
      tone: deltaTone(pressDeltaHpa, 1.5),
      context: pressDeltaHpa >= 2 ? 'Rising pressure' : pressDeltaHpa <= -2 ? 'Falling pressure' : 'Steady barometer',
    },
    {
      label: '24h Precipitation',
      yest: formatPrecip(yDaily.precipSumMm, unit),
      today: formatPrecip(tDaily.precipSumMm, unit),
      delta: `${precipDeltaMm > 0.1 ? '+' : precipDeltaMm < -0.1 ? '−' : ''}${formatPrecip(Math.abs(precipDeltaMm), unit)}`,
      tone: deltaTone(precipDeltaMm, 0.2),
      context: `Peak UV ${tDaily.uvMax.toFixed(1)} (${getUvCategory(tDaily.uvMax)})`,
    },
  ];

  const breakdown = computeFeelsLikeBreakdown(t, idx >= 6 && idx <= 19);

  return `
    <div class="lower-grid">
      <section aria-labelledby="feels-heading">
        <h2 id="feels-heading" class="section-kicker">Feels-Like Decomposition (${formatHourLabel(idx)})</h2>
        <div class="feels-strip tabular">
          <div class="feels-equation">
            <span class="feels-chip">Air <strong>${formatTemp(breakdown.airTempC, unit, 1)}</strong></span>
            <span>+</span>
            <span class="feels-chip">Wind <strong class="delta--${deltaTone(breakdown.windEffectC, 0.2)}">${formatTempDelta(breakdown.windEffectC, unit, 1)}</strong></span>
            <span>+</span>
            <span class="feels-chip">Humidity <strong class="delta--${deltaTone(breakdown.humidityEffectC, 0.2)}">${formatTempDelta(breakdown.humidityEffectC, unit, 1)}</strong></span>
            <span>+</span>
            <span class="feels-chip">Sun/Rad <strong class="delta--${deltaTone(breakdown.radiativeEffectC, 0.2)}">${formatTempDelta(breakdown.radiativeEffectC, unit, 1)}</strong></span>
            <span>=</span>
            <strong>Feels ${formatTemp(breakdown.feelsLikeC, unit, 1)}</strong>
          </div>
        </div>
      </section>

      <section aria-labelledby="ledger-heading">
        <h2 id="ledger-heading" class="section-kicker">Quantitative Comparison Ledger</h2>
        <div class="ledger-wrap">
          <table class="ledger-table">
            <caption class="visually-hidden">Today versus yesterday weather metrics comparison</caption>
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col" class="num">Yesterday</th>
                <th scope="col" class="num">Today</th>
                <th scope="col" class="num">Delta</th>
                <th scope="col" class="ledger-context-col">Context</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (r) => `
                <tr>
                  <td>${escapeHtml(r.label)}</td>
                  <td class="num muted">${escapeHtml(r.yest)}</td>
                  <td class="num"><strong>${escapeHtml(r.today)}</strong></td>
                  <td class="num delta-col delta--${r.tone}">${escapeHtml(r.delta)}</td>
                  <td class="muted ledger-context-col">${escapeHtml(r.context)}</td>
                </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function renderMainSheet(): string {
  if (state.loading && !state.data) {
    return `
      <section class="instrument-sheet" aria-busy="true">
        <p class="muted" style="margin: 0;">Fetching yesterday and today observations for ${escapeHtml(state.activeLocation.name)}…</p>
      </section>
    `;
  }

  const data = state.data;
  if (!data) {
    return `
      <section class="instrument-sheet">
        <div role="alert" class="status-banner status-banner--error">
          <span>${escapeHtml(state.error ?? 'Unable to load weather data.')}</span>
          <button type="button" class="icon-btn" data-action="retry">Retry</button>
        </div>
      </section>
    `;
  }

  const unit = state.unit;
  const nowDeltaC = data.comparison.tempDeltaC;
  const summaryText = buildComparisonSummary(
    data.current,
    data.yesterdaySameHour,
    data.todayDaily,
    data.yesterdayDaily,
    data.comparison,
    unit,
  );
  const pinned = isPinned(data.location);
  const subtitle = formatLocationSubtitle(data.location);
  const scrubbedPoint = data.todayHourly[state.scrubHour] ?? data.current;
  const yestPoint = data.yesterdayHourly[state.scrubHour] ?? data.yesterdaySameHour;
  const ariaValueText = `${formatHourLabel(state.scrubHour)}: ${formatTemp(scrubbedPoint.temperatureC, unit)} today versus ${formatTemp(yestPoint.temperatureC, unit)} yesterday (${formatTempDelta(scrubbedPoint.temperatureC - yestPoint.temperatureC, unit, 1)})`;

  return `
    ${state.error ? `
      <div role="alert" class="status-banner status-banner--error">
        <span>${escapeHtml(state.error)}</span>
        <button type="button" class="icon-btn" data-action="retry">Retry live fetch</button>
      </div>
    ` : ''}

    <article class="instrument-sheet">
      <div class="location-header">
        <div class="location-title-group">
          <h1 id="main-forecast" class="location-name" tabindex="-1">${escapeHtml(data.location.name)}</h1>
          <span class="location-meta">${escapeHtml(subtitle)} · ${formatClockTime(data.currentTime)} · ${escapeHtml(data.timezone)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:0.5rem;">
          ${data.source === 'fallback' ? `<span class="location-meta">offline sample</span>` : ''}
          <button type="button" class="pin-btn" data-action="toggle-pin" aria-pressed="${pinned}">
            ${pinned ? 'Pinned ✓' : '+ Pin city'}
          </button>
        </div>
      </div>

      <div class="verdict-row">
        <div class="hero-now">
          <span class="hero-temp tabular">${formatTemp(data.current.temperatureC, unit)}</span>
          <div class="hero-delta-stack">
            <span class="hero-delta delta--${deltaTone(nowDeltaC, 0.3)} tabular">
              ${formatTempDelta(nowDeltaC, unit, 1)} vs. yesterday
            </span>
            <span class="hero-sub tabular">
              Yesterday ${formatHourLabel(data.currentHourIndex)}: ${formatTemp(data.yesterdaySameHour.temperatureC, unit)} · Feels ${formatTemp(data.current.apparentTempC, unit)}
            </span>
          </div>
        </div>
        <p class="verdict-copy">${escapeHtml(summaryText)}</p>
      </div>

      <section class="ribbon-section" aria-label="24-hour synchronized comparison ribbon">
        <div id="ribbon-readout-slot">
          ${renderStackedRibbonReadout(data, state.scrubHour, unit)}
        </div>

        <div class="ribbon-scroll">
          <div
            id="ribbon-stage"
            class="ribbon-stage"
            tabindex="0"
            role="slider"
            aria-label="Scrub 24-hour timeline"
            aria-valuemin="0"
            aria-valuemax="23"
            aria-valuenow="${state.scrubHour}"
            aria-valuetext="${escapeHtml(ariaValueText)}"
          >
            ${renderStackedRibbonSvg(data, state.scrubHour, unit)}
          </div>
        </div>

        <div class="ribbon-legend">
          <div class="legend-items">
            <span class="legend-swatch"><span class="swatch-line"></span>Today</span>
            <span class="legend-swatch"><span class="swatch-dashed"></span>Yesterday</span>
            <span class="legend-swatch"><span class="swatch-warm"></span>Warmer than yest</span>
            <span class="legend-swatch"><span class="swatch-cool"></span>Cooler than yest</span>
          </div>
          <span class="muted">Hover, drag, or use ← / → keys to scrub hours</span>
        </div>
      </section>

      <div id="ledger-slot">
        ${renderLedger(data, state.scrubHour, unit)}
      </div>
    </article>
  `;
}

function renderSearchDropdown(): string {
  if (!state.searchOpen || state.searchResults.length === 0) {
    return `<ul id="search-results" class="search-results" role="listbox" hidden></ul>`;
  }
  return `
    <ul id="search-results" class="search-results" role="listbox" aria-label="Matching cities">
      ${state.searchResults
        .map(
          (loc, idx) => `
        <li role="option" aria-selected="${idx === state.searchActiveIdx}">
          <button
            type="button"
            class="search-result-btn"
            data-select-result="${idx}"
            aria-selected="${idx === state.searchActiveIdx}"
          >
            <span>${escapeHtml(loc.name)}</span>
            <span class="search-result-meta">${escapeHtml(formatLocationSubtitle(loc))}</span>
          </button>
        </li>`,
        )
        .join('')}
    </ul>
  `;
}

function updateDocumentTitle(): void {
  if (!state.data) {
    document.title = 'wx-delta — Today vs. Yesterday Weather';
    return;
  }
  const temp = formatTemp(state.data.current.temperatureC, state.unit);
  const delta = formatTempDelta(state.data.comparison.tempDeltaC, state.unit, 0);
  document.title = `${state.data.location.name} ${temp} (${delta} vs yest) — wx-delta`;
}

function renderScrubOnly(): void {
  if (!state.data) return;
  const readoutSlot = document.getElementById('ribbon-readout-slot');
  const stage = document.getElementById('ribbon-stage');
  const ledgerSlot = document.getElementById('ledger-slot');
  if (readoutSlot) {
    readoutSlot.innerHTML = renderStackedRibbonReadout(state.data, state.scrubHour, state.unit);
  }
  if (stage) {
    stage.innerHTML = renderStackedRibbonSvg(state.data, state.scrubHour, state.unit);
    stage.setAttribute('aria-valuenow', String(state.scrubHour));
    const t = state.data.todayHourly[state.scrubHour] ?? state.data.current;
    const y = state.data.yesterdayHourly[state.scrubHour] ?? state.data.yesterdaySameHour;
    stage.setAttribute(
      'aria-valuetext',
      `${formatHourLabel(state.scrubHour)}: ${formatTemp(t.temperatureC, state.unit)} today versus ${formatTemp(y.temperatureC, state.unit)} yesterday (${formatTempDelta(t.temperatureC - y.temperatureC, state.unit, 1)})`,
    );
  }
  if (ledgerSlot) {
    ledgerSlot.innerHTML = renderLedger(state.data, state.scrubHour, state.unit);
  }
}

function render(): void {
  const app = document.getElementById('app');
  if (!app) return;

  updateDocumentTitle();

  app.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <span class="brand__title">wx-delta</span>
        <span class="brand__tag">Today vs. Yesterday</span>
      </div>

      <div class="topbar__controls">
        <div class="search-wrap">
          <form id="city-search-form" class="search-form" role="search">
            <label for="city-search-input" class="visually-hidden">Search for a city</label>
            <input
              id="city-search-input"
              class="search-input"
              type="search"
              autocomplete="off"
              placeholder="Search city…"
              value="${escapeHtml(state.searchQuery)}"
              aria-autocomplete="list"
              aria-controls="search-results"
              aria-expanded="${state.searchOpen && state.searchResults.length > 0}"
            />
            <button type="submit" class="icon-btn" aria-label="Search">Go</button>
          </form>
          ${renderSearchDropdown()}
        </div>

        <button type="button" class="icon-btn" data-action="locate" aria-label="Use current location">
          Locate
        </button>

        <div class="unit-toggle" role="group" aria-label="Temperature unit">
          <button type="button" class="unit-btn" data-unit="imperial" aria-pressed="${state.unit === 'imperial'}">°F</button>
          <button type="button" class="unit-btn" data-unit="metric" aria-pressed="${state.unit === 'metric'}">°C</button>
        </div>
      </div>
    </header>

    <nav class="city-strip" aria-label="Pinned cities">
      ${state.savedLocations
        .map(
          (loc) => `
        <button
          type="button"
          class="city-pill ${loc.id === state.activeLocation.id ? 'city-pill--active' : ''}"
          data-city-id="${escapeHtml(loc.id)}"
          aria-current="${loc.id === state.activeLocation.id ? 'true' : 'false'}"
        >
          ${escapeHtml(loc.name)}
        </button>`,
        )
        .join('')}
    </nav>

    <main>
      ${renderMainSheet()}
    </main>

    <footer class="app-footer">
      <span>Data: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (past 24h + today)</span>
      <span>Solid = Today · Dashed = Yesterday</span>
    </footer>
  `;

  bindDynamicHandlers();
}

function updateScrubFromPointer(stage: HTMLElement, clientX: number): void {
  const rect = stage.getBoundingClientRect();
  if (rect.width <= 0) return;
  const padRatioL = 86 / 820;
  const padRatioR = 18 / 820;
  const rel = (clientX - rect.left) / rect.width;
  const norm = Math.max(0, Math.min(1, (rel - padRatioL) / (1 - padRatioL - padRatioR)));
  const hr = Math.round(norm * 23);
  if (hr !== state.scrubHour) {
    state.scrubHour = hr;
    renderScrubOnly();
  }
}

function bindDynamicHandlers(): void {
  const stage = document.getElementById('ribbon-stage');
  if (stage) {
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || e.buttons > 0) {
        updateScrubFromPointer(stage, e.clientX);
      }
    });
    stage.addEventListener('pointerdown', (e) => {
      updateScrubFromPointer(stage, e.clientX);
    });
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        state.scrubHour = Math.max(0, state.scrubHour - 1);
        renderScrubOnly();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        state.scrubHour = Math.min(23, state.scrubHour + 1);
        renderScrubOnly();
      } else if (e.key === 'Home') {
        e.preventDefault();
        state.scrubHour = 0;
        renderScrubOnly();
      } else if (e.key === 'End') {
        e.preventDefault();
        state.scrubHour = 23;
        renderScrubOnly();
      }
    });
  }

  const form = document.getElementById('city-search-form');
  const input = document.getElementById('city-search-input');
  if (form instanceof HTMLFormElement && input instanceof HTMLInputElement) {
    input.addEventListener('input', () => {
      state.searchQuery = input.value;
      state.searchActiveIdx = -1;
      if (searchDebounce !== null) window.clearTimeout(searchDebounce);
      const q = input.value.trim();
      if (q.length < 2) {
        state.searchResults = [];
        state.searchOpen = false;
        refreshSearchDropdownOnly();
        return;
      }
      searchDebounce = window.setTimeout(() => {
        void runLocationSearch(q);
      }, 220);
    });

    // IME-safe Enter handling per Modern Web Guidance
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' && state.searchResults.length > 0) {
        event.preventDefault();
        state.searchActiveIdx = (state.searchActiveIdx + 1) % state.searchResults.length;
        refreshSearchDropdownOnly();
        return;
      }
      if (event.key === 'ArrowUp' && state.searchResults.length > 0) {
        event.preventDefault();
        state.searchActiveIdx =
          state.searchActiveIdx <= 0 ? state.searchResults.length - 1 : state.searchActiveIdx - 1;
        refreshSearchDropdownOnly();
        return;
      }
      if (event.key === 'Escape') {
        state.searchOpen = false;
        refreshSearchDropdownOnly();
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (event.isComposing || event.keyCode === 229) {
          return;
        }
        form.requestSubmit();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const picked =
        state.searchResults[state.searchActiveIdx >= 0 ? state.searchActiveIdx : 0];
      if (picked) {
        selectLocation(picked);
      } else if (state.searchQuery.trim().length >= 2) {
        void runLocationSearch(state.searchQuery.trim(), true);
      }
    });
  }
}

function refreshSearchDropdownOnly(): void {
  const existing = document.getElementById('search-results');
  const input = document.getElementById('city-search-input');
  if (existing) {
    const temp = document.createElement('div');
    temp.innerHTML = renderSearchDropdown();
    const next = temp.firstElementChild;
    if (next) existing.replaceWith(next);
  }
  if (input) {
    input.setAttribute(
      'aria-expanded',
      String(state.searchOpen && state.searchResults.length > 0),
    );
  }
}

async function runLocationSearch(query: string, autoPickFirst = false): Promise<void> {
  if (searchAbort) searchAbort.abort();
  searchAbort = new AbortController();
  try {
    const results = await searchLocations(query, searchAbort.signal);
    state.searchResults = results;
    state.searchOpen = results.length > 0;
    state.searchActiveIdx = results.length > 0 ? 0 : -1;
    if (autoPickFirst && results[0]) {
      selectLocation(results[0]);
      return;
    }
    refreshSearchDropdownOnly();
  } catch {
    // Ignore aborted or failed lookup
  }
}

function selectLocation(loc: GeoLocation): void {
  state.activeLocation = loc;
  state.searchQuery = '';
  state.searchResults = [];
  state.searchOpen = false;
  state.searchActiveIdx = -1;
  saveState(state);
  void loadWeatherFor(loc);
}

async function loadWeatherFor(loc: GeoLocation): Promise<void> {
  if (weatherAbort) weatherAbort.abort();
  weatherAbort = new AbortController();
  state.loading = true;
  state.error = null;
  render();

  try {
    const data = await fetchWeather(loc, weatherAbort.signal);
    state.data = data;
    state.scrubHour = data.currentHourIndex;
    state.loading = false;
    state.error = null;
    render();
    announce(
      `Loaded weather for ${data.location.name}: ${formatTemp(data.current.temperatureC, state.unit)}, ${formatTempDelta(data.comparison.tempDeltaC, state.unit, 1)} compared to yesterday.`,
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return;
    }
    const fallback = buildFallbackWeather(loc);
    state.data = fallback;
    state.scrubHour = fallback.currentHourIndex;
    state.loading = false;
    state.error = 'Live weather API unreachable — showing local sample data.';
    render();
  }
}

function handleGeolocate(): void {
  if (!('geolocation' in navigator)) {
    state.error = 'Geolocation is not supported in this browser.';
    render();
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const loc: GeoLocation = {
        id: `coords-${pos.coords.latitude.toFixed(2)}-${pos.coords.longitude.toFixed(2)}`,
        name: 'Current Location',
        country: `${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°`,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      selectLocation(loc);
    },
    () => {
      state.error = 'Location permission denied. Search for any city above.';
      render();
    },
    { timeout: 8000 },
  );
}

document.addEventListener('click', (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;

  const resultBtn = target.closest('[data-select-result]');
  if (resultBtn instanceof HTMLElement) {
    const idx = Number(resultBtn.dataset.selectResult);
    const picked = state.searchResults[idx];
    if (picked) selectLocation(picked);
    return;
  }

  const cityBtn = target.closest('[data-city-id]');
  if (cityBtn instanceof HTMLElement) {
    const found = state.savedLocations.find((c) => c.id === cityBtn.dataset.cityId);
    if (found) selectLocation(found);
    return;
  }

  const unitBtn = target.closest('[data-unit]');
  if (unitBtn instanceof HTMLElement) {
    const nextUnit = unitBtn.dataset.unit;
    if (nextUnit === 'imperial' || nextUnit === 'metric') {
      state.unit = nextUnit;
      saveState(state);
      render();
    }
    return;
  }

  const actionBtn = target.closest('[data-action]');
  if (actionBtn instanceof HTMLElement) {
    const action = actionBtn.dataset.action;
    if (action === 'reset-now' && state.data) {
      state.scrubHour = state.data.currentHourIndex;
      renderScrubOnly();
    } else if (action === 'retry') {
      void loadWeatherFor(state.activeLocation);
    } else if (action === 'locate') {
      handleGeolocate();
    } else if (action === 'toggle-pin' && state.data) {
      const loc = state.data.location;
      if (isPinned(loc)) {
        state.savedLocations = state.savedLocations.filter((c) => c.id !== loc.id);
      } else {
        state.savedLocations = [loc, ...state.savedLocations];
      }
      saveState(state);
      render();
    }
    return;
  }

  if (!target.closest('.search-wrap') && state.searchOpen) {
    state.searchOpen = false;
    refreshSearchDropdownOnly();
  }
});

void loadWeatherFor(state.activeLocation);
