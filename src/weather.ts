export type UnitSystem = 'imperial' | 'metric';

export interface GeoLocation {
  id: string;
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface WeatherCondition {
  code: number;
  label: string;
  shortLabel: string;
  category: 'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
}

export interface HourlyPoint {
  time: string;
  hour: number;
  temperatureC: number;
  apparentTempC: number;
  humidity: number;
  dewPointC: number;
  precipProb: number;
  precipMm: number;
  weatherCode: number;
  cloudCover: number;
  pressureHpa: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  uvIndex: number;
  visibilityM: number;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  apparentMaxC: number;
  apparentMinC: number;
  sunrise: string;
  sunset: string;
  daylightSec: number;
  uvMax: number;
  precipSumMm: number;
  precipProbMax: number;
  windMaxKmh: number;
  windDirDominant: number;
}

export interface WindowSummary {
  tempMaxC: number;
  tempMinC: number;
  precipSumMm: number;
  uvMax: number;
  windMaxKmh: number;
}

export interface FeelsLikeBreakdown {
  airTempC: number;
  feelsLikeC: number;
  totalDeltaC: number;
  windEffectC: number;
  humidityEffectC: number;
  radiativeEffectC: number;
}

export interface ComparisonMetrics {
  tempDeltaC: number;
  apparentDeltaC: number;
  humidityDelta: number;
  dewPointDeltaC: number;
  windDeltaKmh: number;
  cloudDeltaPct: number;
  pressureDeltaHpa: number;
  highDeltaC: number;
  lowDeltaC: number;
  daylightDeltaSec: number;
  precipDeltaMm: number;
}

export interface WeatherData {
  location: GeoLocation;
  timezone: string;
  utcOffsetSeconds: number;
  currentTime: string;
  currentClockHour: number;
  isDay: boolean;
  current: HourlyPoint;
  prevSameHour: HourlyPoint;
  prev24Hourly: HourlyPoint[];
  next24Hourly: HourlyPoint[];
  prev24Summary: WindowSummary;
  next24Summary: WindowSummary;
  yesterdayDaily: DailyPoint;
  todayDaily: DailyPoint;
  tomorrowDaily: DailyPoint;
  comparison: ComparisonMetrics;
  feelsLikeBreakdown: FeelsLikeBreakdown;
  summary: string;
  source: 'live' | 'fallback';
}

export interface ComfortBand {
  label: 'Dry' | 'Comfortable' | 'Humid' | 'Muggy' | 'Oppressive';
  level: 0 | 1 | 2 | 3 | 4;
  rangeDescription: string;
}

export const PRESET_LOCATIONS: readonly GeoLocation[] = [
  {
    id: 'sf',
    name: 'San Francisco',
    admin1: 'California',
    country: 'United States',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
  },
  {
    id: 'nyc',
    name: 'New York',
    admin1: 'New York',
    country: 'United States',
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'America/New_York',
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    admin1: 'Tokyo',
    country: 'Japan',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
  },
  {
    id: 'london',
    name: 'London',
    admin1: 'England',
    country: 'United Kingdom',
    latitude: 51.5072,
    longitude: -0.1276,
    timezone: 'Europe/London',
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik',
    admin1: 'Capital Region',
    country: 'Iceland',
    latitude: 64.1466,
    longitude: -21.9426,
    timezone: 'Atlantic/Reykjavik',
  },
];

interface OpenMeteoHourlyResponse {
  time: string[];
  temperature_2m: number[];
  apparent_temperature: number[];
  relative_humidity_2m: number[];
  dew_point_2m: number[];
  precipitation_probability: number[];
  precipitation: number[];
  weather_code: number[];
  cloud_cover: number[];
  surface_pressure: number[];
  wind_speed_10m: number[];
  wind_gusts_10m: number[];
  wind_direction_10m: number[];
  uv_index: number[];
  visibility: number[];
}

interface OpenMeteoDailyResponse {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  apparent_temperature_max: number[];
  apparent_temperature_min: number[];
  sunrise: string[];
  sunset: string[];
  daylight_duration: number[];
  uv_index_max: number[];
  precipitation_sum: number[];
  precipitation_probability_max: number[];
  wind_speed_10m_max: number[];
  wind_direction_10m_dominant: number[];
}

interface OpenMeteoCurrentResponse {
  time: string;
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  precipitation: number;
  weather_code: number;
  cloud_cover: number;
  surface_pressure: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  wind_gusts_10m: number;
}

interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  utc_offset_seconds: number;
  timezone: string;
  current: OpenMeteoCurrentResponse;
  hourly: OpenMeteoHourlyResponse;
  daily: OpenMeteoDailyResponse;
}

interface OpenMeteoGeoResult {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

interface OpenMeteoGeoResponse {
  results?: OpenMeteoGeoResult[];
}

export function decodeWeatherCode(code: number): WeatherCondition {
  if (code === 0) {
    return { code, label: 'Clear Sky', shortLabel: 'Clear', category: 'clear' };
  }
  if (code === 1) {
    return { code, label: 'Mainly Clear', shortLabel: 'Mostly Clear', category: 'clear' };
  }
  if (code === 2) {
    return { code, label: 'Partly Cloudy', shortLabel: 'Partly Cloudy', category: 'partly-cloudy' };
  }
  if (code === 3) {
    return { code, label: 'Overcast', shortLabel: 'Overcast', category: 'cloudy' };
  }
  if (code === 45 || code === 48) {
    return { code, label: code === 48 ? 'Rime Fog' : 'Fog', shortLabel: 'Fog', category: 'fog' };
  }
  if (code === 51 || code === 53 || code === 55 || code === 56 || code === 57) {
    return {
      code,
      label: code >= 56 ? 'Freezing Drizzle' : 'Drizzle',
      shortLabel: 'Drizzle',
      category: 'drizzle',
    };
  }
  if (
    code === 61 ||
    code === 63 ||
    code === 65 ||
    code === 66 ||
    code === 67 ||
    code === 80 ||
    code === 81 ||
    code === 82
  ) {
    const label =
      code === 65 || code === 82 ? 'Heavy Rain' : code === 61 || code === 80 ? 'Light Rain' : 'Rain';
    return { code, label, shortLabel: 'Rain', category: 'rain' };
  }
  if (code === 71 || code === 73 || code === 75 || code === 77 || code === 85 || code === 86) {
    return {
      code,
      label: code === 75 || code === 86 ? 'Heavy Snow' : 'Snow',
      shortLabel: 'Snow',
      category: 'snow',
    };
  }
  if (code >= 95) {
    return { code, label: 'Thunderstorm', shortLabel: 'Storm', category: 'storm' };
  }
  return { code, label: 'Mixed Conditions', shortLabel: 'Mixed', category: 'partly-cloudy' };
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

export function deltaCToDeltaF(deltaC: number): number {
  return (deltaC * 9) / 5;
}

export function kmhToMph(kmh: number): number {
  return kmh * 0.621371;
}

export function hpaToInHg(hpa: number): number {
  return hpa * 0.02953;
}

export function mmToInches(mm: number): number {
  return mm * 0.0393701;
}

export function formatTemp(c: number, unit: UnitSystem, decimals = 0): string {
  const val = unit === 'imperial' ? cToF(c) : c;
  const rounded = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();
  return `${rounded}°`;
}

export function formatTempDelta(deltaC: number, unit: UnitSystem, decimals = 1): string {
  const val = unit === 'imperial' ? deltaCToDeltaF(deltaC) : deltaC;
  const threshold = decimals > 0 ? 0.05 : 0.5;
  if (Math.abs(val) < threshold) {
    return '0°';
  }
  const sign = val > 0 ? '+' : '−';
  const abs = decimals > 0 ? Math.abs(val).toFixed(decimals) : Math.round(Math.abs(val)).toString();
  return `${sign}${abs}°`;
}

export function formatSpeed(kmh: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${Math.round(kmhToMph(kmh))} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function formatSpeedDelta(deltaKmh: number, unit: UnitSystem): string {
  const val = unit === 'imperial' ? kmhToMph(deltaKmh) : deltaKmh;
  const rounded = Math.round(val);
  if (rounded === 0) {
    return 'same';
  }
  const sign = rounded > 0 ? '+' : '−';
  const suffix = unit === 'imperial' ? 'mph' : 'km/h';
  return `${sign}${Math.abs(rounded)} ${suffix}`;
}

export function formatPressure(hpa: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${hpaToInHg(hpa).toFixed(2)} inHg`;
  }
  return `${Math.round(hpa)} hPa`;
}

export function formatPressureDelta(deltaHpa: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    const d = hpaToInHg(deltaHpa);
    if (Math.abs(d) < 0.01) return 'steady';
    return `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(2)} inHg`;
  }
  const rounded = Math.round(deltaHpa);
  if (rounded === 0) return 'steady';
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)} hPa`;
}

export function formatPrecip(mm: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    const inches = mmToInches(mm);
    return inches < 0.01 && mm > 0 ? '<0.01 in' : `${inches.toFixed(2)} in`;
  }
  return mm < 0.1 && mm > 0 ? '<0.1 mm' : `${mm.toFixed(1)} mm`;
}

export function formatCardinal(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 22.5) % 16] ?? 'N';
}

export function getDewPointComfort(dewPointC: number): ComfortBand {
  const dewF = cToF(dewPointC);
  if (dewF < 50) {
    return { label: 'Dry', level: 0, rangeDescription: 'Crisp & dry air' };
  }
  if (dewF < 60) {
    return { label: 'Comfortable', level: 1, rangeDescription: 'Pleasant comfort' };
  }
  if (dewF < 65) {
    return { label: 'Humid', level: 2, rangeDescription: 'Noticeable moisture' };
  }
  if (dewF < 70) {
    return { label: 'Muggy', level: 3, rangeDescription: 'Sticky & muggy' };
  }
  return { label: 'Oppressive', level: 4, rangeDescription: 'Heavy tropical air' };
}

export function getUvCategory(uv: number): string {
  if (uv < 3) return 'Low';
  if (uv < 6) return 'Moderate';
  if (uv < 8) return 'High';
  if (uv < 11) return 'Very High';
  return 'Extreme';
}

export function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

export function formatClockTime(isoLocal: string): string {
  const timePart = isoLocal.split('T')[1];
  if (!timePart) return isoLocal;
  const [hhStr, mmStr] = timePart.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr ?? '0');
  if (Number.isNaN(hh) || Number.isNaN(mm)) return isoLocal;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm.toString().padStart(2, '0')} ${suffix}`;
}

export function parseLocalHourFraction(isoLocal: string): number {
  const timePart = isoLocal.split('T')[1];
  if (!timePart) return 0;
  const [hhStr, mmStr] = timePart.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr ?? '0');
  if (Number.isNaN(hh) || Number.isNaN(mm)) return 0;
  return hh + mm / 60;
}

export function formatDaylightDuration(seconds: number): string {
  const totalMin = Math.round(seconds / 60);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${mins}m`;
}

export function formatDaylightDelta(deltaSec: number): string {
  const rounded = Math.round(deltaSec);
  if (Math.abs(rounded) < 5) return 'same as yest';
  const sign = rounded > 0 ? '+' : '−';
  const abs = Math.abs(rounded);
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  if (mins === 0) {
    return `${sign}${secs}s vs yest`;
  }
  return `${sign}${mins}m ${secs}s vs yest`;
}

export function formatWeekdayShort(isoDateOrDateTime: string): string {
  const datePart = isoDateOrDateTime.split('T')[0] ?? isoDateOrDateTime;
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(date);
}

export function summarizeWindow(points: HourlyPoint[]): WindowSummary {
  if (points.length === 0) {
    return { tempMaxC: 0, tempMinC: 0, precipSumMm: 0, uvMax: 0, windMaxKmh: 0 };
  }
  let tempMaxC = -Infinity;
  let tempMinC = Infinity;
  let precipSumMm = 0;
  let uvMax = 0;
  let windMaxKmh = 0;
  for (const p of points) {
    if (p.temperatureC > tempMaxC) tempMaxC = p.temperatureC;
    if (p.temperatureC < tempMinC) tempMinC = p.temperatureC;
    precipSumMm += p.precipMm;
    if (p.uvIndex > uvMax) uvMax = p.uvIndex;
    if (p.windSpeedKmh > windMaxKmh) windMaxKmh = p.windSpeedKmh;
  }
  return { tempMaxC, tempMinC, precipSumMm, uvMax, windMaxKmh };
}

export function computeFeelsLikeBreakdown(point: HourlyPoint, isDay: boolean): FeelsLikeBreakdown {
  const airTempC = point.temperatureC;
  const feelsLikeC = point.apparentTempC;
  const totalDeltaC = feelsLikeC - airTempC;

  const windFactor = Math.max(0, point.windSpeedKmh - 4) * 0.14;
  const rawWindEffect =
    airTempC < 24
      ? -Math.min(8, windFactor * ((26 - airTempC) / 22))
      : -Math.min(1.5, windFactor * 0.25);

  const rawHumidityEffect =
    airTempC > 18 && point.dewPointC > 13
      ? Math.min(8, (point.dewPointC - 13) * 0.42 * ((airTempC - 16) / 14))
      : 0;

  let windEffectC = rawWindEffect;
  let humidityEffectC = rawHumidityEffect;
  let radiativeEffectC = totalDeltaC - windEffectC - humidityEffectC;

  if (Math.abs(totalDeltaC) < 0.4) {
    windEffectC = 0;
    humidityEffectC = 0;
    radiativeEffectC = totalDeltaC;
  } else if (!isDay && radiativeEffectC > 0.6) {
    windEffectC += radiativeEffectC;
    radiativeEffectC = 0;
  }

  return {
    airTempC,
    feelsLikeC,
    totalDeltaC,
    windEffectC,
    humidityEffectC,
    radiativeEffectC,
  };
}

export function buildComparisonSummary(
  current: HourlyPoint,
  prevSameHour: HourlyPoint,
  next24Summary: WindowSummary,
  prev24Summary: WindowSummary,
  comparison: ComparisonMetrics,
  unit: UnitSystem,
): string {
  const tempDiffAbs = Math.abs(
    unit === 'imperial' ? deltaCToDeltaF(comparison.tempDeltaC) : comparison.tempDeltaC,
  );
  const tempPhrase =
    tempDiffAbs < 1.5
      ? 'Tracking right alongside 24h ago'
      : `${formatTempDelta(comparison.tempDeltaC, unit, 1)} ${comparison.tempDeltaC > 0 ? 'warmer' : 'cooler'} than 24h ago`;

  const highDiffAbs = Math.abs(
    unit === 'imperial' ? deltaCToDeltaF(comparison.highDeltaC) : comparison.highDeltaC,
  );
  const highPhrase =
    highDiffAbs < 1.5
      ? `peaking near the prior 24h (${formatTemp(next24Summary.tempMaxC, unit)})`
      : `peaking ${formatTempDelta(comparison.highDeltaC, unit, 0)} ${comparison.highDeltaC > 0 ? 'higher' : 'lower'} over the next 24h (${formatTemp(next24Summary.tempMaxC, unit)} vs ${formatTemp(prev24Summary.tempMaxC, unit)})`;

  const extras: string[] = [];
  if (next24Summary.precipSumMm >= 1 && prev24Summary.precipSumMm < 0.5) {
    extras.push(`${formatPrecip(next24Summary.precipSumMm, unit)} rain ahead`);
  } else if (prev24Summary.precipSumMm >= 1 && next24Summary.precipSumMm < 0.5) {
    extras.push(`drying out after ${formatPrecip(prev24Summary.precipSumMm, unit)} in the past 24h`);
  } else if (Math.abs(comparison.cloudDeltaPct) >= 15) {
    extras.push(
      comparison.cloudDeltaPct < 0
        ? `${Math.abs(Math.round(comparison.cloudDeltaPct))}% clearer skies`
        : `${Math.round(comparison.cloudDeltaPct)}% more cloud cover`,
    );
  }
  const windDiff = Math.abs(
    unit === 'imperial' ? kmhToMph(comparison.windDeltaKmh) : comparison.windDeltaKmh,
  );
  if (windDiff >= 4 && extras.length < 2) {
    extras.push(
      comparison.windDeltaKmh > 0
        ? `breezier (${formatSpeed(current.windSpeedKmh, unit)} vs ${formatSpeed(prevSameHour.windSpeedKmh, unit)})`
        : `calmer winds (${formatSpeed(current.windSpeedKmh, unit)})`,
    );
  }

  const tail = extras.length > 0 ? `, with ${extras.join(' and ')}.` : '.';
  return `${tempPhrase}, ${highPhrase}${tail}`;
}

export function parseForecastResponse(
  raw: OpenMeteoForecastResponse,
  location: GeoLocation,
  source: 'live' | 'fallback' = 'live',
): WeatherData {
  const hourlyCount = raw.hourly.time.length;
  const allHourly: HourlyPoint[] = [];

  for (let i = 0; i < hourlyCount; i += 1) {
    const time = raw.hourly.time[i] ?? '';
    const hourStr = time.split('T')[1]?.split(':')[0] ?? '0';
    allHourly.push({
      time,
      hour: Number(hourStr) || 0,
      temperatureC: raw.hourly.temperature_2m[i] ?? 0,
      apparentTempC: raw.hourly.apparent_temperature[i] ?? 0,
      humidity: raw.hourly.relative_humidity_2m[i] ?? 0,
      dewPointC: raw.hourly.dew_point_2m[i] ?? 0,
      precipProb: raw.hourly.precipitation_probability[i] ?? 0,
      precipMm: raw.hourly.precipitation[i] ?? 0,
      weatherCode: raw.hourly.weather_code[i] ?? 0,
      cloudCover: raw.hourly.cloud_cover[i] ?? 0,
      pressureHpa: raw.hourly.surface_pressure[i] ?? 1013,
      windSpeedKmh: raw.hourly.wind_speed_10m[i] ?? 0,
      windGustsKmh: raw.hourly.wind_gusts_10m[i] ?? 0,
      windDirectionDeg: raw.hourly.wind_direction_10m[i] ?? 0,
      uvIndex: raw.hourly.uv_index[i] ?? 0,
      visibilityM: raw.hourly.visibility[i] ?? 16000,
    });
  }

  // Locate current hour in the full 72h+ array (past_days=1 => indices 0..23 are yesterday, 24..47 today, 48..71 tomorrow)
  const currentHourPrefix = `${raw.current.time.slice(0, 13)}:00`;
  let nowAbsIdx = allHourly.findIndex((h) => h.time === currentHourPrefix);
  if (nowAbsIdx < 24 || nowAbsIdx + 24 > allHourly.length) {
    const parsedHour = Math.floor(parseLocalHourFraction(raw.current.time));
    nowAbsIdx = Math.min(allHourly.length - 24, Math.max(24, 24 + parsedHour));
  }

  const prev24Hourly = allHourly.slice(nowAbsIdx - 24, nowAbsIdx);
  const next24Hourly = allHourly.slice(nowAbsIdx, nowAbsIdx + 24);

  const nowHourPoint = next24Hourly[0] ?? allHourly[24] ?? allHourly[0];
  const prevSameHour = prev24Hourly[0] ?? allHourly[0] ?? nowHourPoint;

  const current: HourlyPoint = {
    time: raw.current.time,
    hour: nowHourPoint.hour,
    temperatureC: raw.current.temperature_2m,
    apparentTempC: raw.current.apparent_temperature,
    humidity: raw.current.relative_humidity_2m,
    dewPointC: nowHourPoint.dewPointC,
    precipProb: nowHourPoint.precipProb,
    precipMm: raw.current.precipitation,
    weatherCode: raw.current.weather_code,
    cloudCover: raw.current.cloud_cover,
    pressureHpa: raw.current.surface_pressure,
    windSpeedKmh: raw.current.wind_speed_10m,
    windGustsKmh: raw.current.wind_gusts_10m,
    windDirectionDeg: raw.current.wind_direction_10m,
    uvIndex: nowHourPoint.uvIndex,
    visibilityM: nowHourPoint.visibilityM,
  };

  const dailyCount = raw.daily.time.length;
  const allDaily: DailyPoint[] = [];
  for (let i = 0; i < dailyCount; i += 1) {
    allDaily.push({
      date: raw.daily.time[i] ?? '',
      weatherCode: raw.daily.weather_code[i] ?? 0,
      tempMaxC: raw.daily.temperature_2m_max[i] ?? 0,
      tempMinC: raw.daily.temperature_2m_min[i] ?? 0,
      apparentMaxC: raw.daily.apparent_temperature_max[i] ?? 0,
      apparentMinC: raw.daily.apparent_temperature_min[i] ?? 0,
      sunrise: raw.daily.sunrise[i] ?? '',
      sunset: raw.daily.sunset[i] ?? '',
      daylightSec: raw.daily.daylight_duration[i] ?? 43200,
      uvMax: raw.daily.uv_index_max[i] ?? 0,
      precipSumMm: raw.daily.precipitation_sum[i] ?? 0,
      precipProbMax: raw.daily.precipitation_probability_max[i] ?? 0,
      windMaxKmh: raw.daily.wind_speed_10m_max[i] ?? 0,
      windDirDominant: raw.daily.wind_direction_10m_dominant[i] ?? 0,
    });
  }

  const yesterdayDaily = allDaily[0];
  const todayDaily = allDaily[1] ?? allDaily[0];
  const tomorrowDaily = allDaily[2] ?? todayDaily;

  const prev24Summary = summarizeWindow(prev24Hourly);
  const next24Summary = summarizeWindow(next24Hourly);

  const comparison: ComparisonMetrics = {
    tempDeltaC: current.temperatureC - prevSameHour.temperatureC,
    apparentDeltaC: current.apparentTempC - prevSameHour.apparentTempC,
    humidityDelta: current.humidity - prevSameHour.humidity,
    dewPointDeltaC: current.dewPointC - prevSameHour.dewPointC,
    windDeltaKmh: current.windSpeedKmh - prevSameHour.windSpeedKmh,
    cloudDeltaPct: current.cloudCover - prevSameHour.cloudCover,
    pressureDeltaHpa: current.pressureHpa - prevSameHour.pressureHpa,
    highDeltaC: next24Summary.tempMaxC - prev24Summary.tempMaxC,
    lowDeltaC: next24Summary.tempMinC - prev24Summary.tempMinC,
    daylightDeltaSec: todayDaily.daylightSec - yesterdayDaily.daylightSec,
    precipDeltaMm: next24Summary.precipSumMm - prev24Summary.precipSumMm,
  };

  const isDay = raw.current.is_day === 1;
  const feelsLikeBreakdown = computeFeelsLikeBreakdown(current, isDay);
  const summary = buildComparisonSummary(
    current,
    prevSameHour,
    next24Summary,
    prev24Summary,
    comparison,
    'imperial',
  );

  return {
    location: {
      ...location,
      timezone: raw.timezone,
    },
    timezone: raw.timezone,
    utcOffsetSeconds: raw.utc_offset_seconds,
    currentTime: raw.current.time,
    currentClockHour: nowHourPoint.hour,
    isDay,
    current,
    prevSameHour,
    prev24Hourly,
    next24Hourly,
    prev24Summary,
    next24Summary,
    yesterdayDaily,
    todayDaily,
    tomorrowDaily,
    comparison,
    feelsLikeBreakdown,
    summary,
    source,
  };
}

export async function fetchWeather(location: GeoLocation, signal?: AbortSignal): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(4),
    longitude: location.longitude.toFixed(4),
    past_days: '1',
    forecast_days: '3',
    timezone: 'auto',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'apparent_temperature',
      'relative_humidity_2m',
      'dew_point_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_gusts_10m',
      'wind_direction_10m',
      'uv_index',
      'visibility',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'apparent_temperature_max',
      'apparent_temperature_min',
      'sunrise',
      'sunset',
      'daylight_duration',
      'uv_index_max',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_direction_10m_dominant',
    ].join(','),
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Weather API responded with status ${response.status}`);
  }
  const raw: OpenMeteoForecastResponse = await response.json();
  return parseForecastResponse(raw, location, 'live');
}

export async function searchLocations(query: string, signal?: AbortSignal): Promise<GeoLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }
  const params = new URLSearchParams({
    name: trimmed,
    count: '6',
    language: 'en',
    format: 'json',
  });
  const url = `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Geocoding API responded with status ${response.status}`);
  }
  const data: OpenMeteoGeoResponse = await response.json();
  const results = data.results ?? [];
  return results.map((item) => ({
    id: `geo-${item.id}`,
    name: item.name,
    admin1: item.admin1,
    country: item.country ?? '',
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone,
  }));
}

export function buildFallbackWeather(location: GeoLocation): WeatherData {
  const now = new Date();
  const currentHour = now.getHours();
  const pad = (n: number): string => n.toString().padStart(2, '0');
  const formatDate = (offsetDays: number): string => {
    const d = new Date(now.getTime() + offsetDays * 86_400_000);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const hourlyTime: string[] = [];
  const temp: number[] = [];
  const apparent: number[] = [];
  const hum: number[] = [];
  const dew: number[] = [];
  const pProb: number[] = [];
  const pMm: number[] = [];
  const wCode: number[] = [];
  const cloud: number[] = [];
  const press: number[] = [];
  const wind: number[] = [];
  const gusts: number[] = [];
  const windDir: number[] = [];
  const uv: number[] = [];
  const vis: number[] = [];

  for (let dayOffset = -1; dayOffset <= 2; dayOffset += 1) {
    const dateStr = formatDate(dayOffset);
    const dayShift = dayOffset === -1 ? -2.4 : dayOffset === 0 ? 0 : 1.4;
    for (let h = 0; h < 24; h += 1) {
      hourlyTime.push(`${dateStr}T${pad(h)}:00`);
      const diurnal = Math.sin(((h - 9) / 24) * Math.PI * 2) * 4.5;
      const t = 13.5 + diurnal + dayShift;
      const w = 12 + Math.sin((h / 24) * Math.PI * 2) * 5 + (dayOffset === -1 ? 4 : 0);
      const rh = Math.round(Math.min(92, Math.max(42, 68 - diurnal * 4 + (dayOffset === -1 ? 10 : 0))));
      const dp = t - (100 - rh) / 5;
      const cl =
        dayOffset === -1
          ? Math.round(58 + Math.sin(h * 0.4) * 20)
          : Math.round(24 + Math.cos(h * 0.35) * 18);
      temp.push(Number(t.toFixed(1)));
      apparent.push(Number((t - w * 0.11).toFixed(1)));
      hum.push(rh);
      dew.push(Number(dp.toFixed(1)));
      pProb.push(dayOffset === -1 ? 30 : 10);
      pMm.push(dayOffset === -1 && h >= 14 && h <= 17 ? 0.6 : 0);
      wCode.push(cl > 65 ? 3 : cl > 30 ? 2 : 1);
      cloud.push(Math.min(100, Math.max(0, cl)));
      press.push(Number((1016 + dayOffset * 1.4 + Math.sin(h * 0.25) * 1.1).toFixed(1)));
      wind.push(Number(w.toFixed(1)));
      gusts.push(Number((w * 1.45).toFixed(1)));
      windDir.push(295 + (h % 6) * 4);
      uv.push(h >= 8 && h <= 17 ? Number((Math.sin(((h - 7) / 11) * Math.PI) * 5.2).toFixed(1)) : 0);
      vis.push(16000);
    }
  }

  const dailyTime: string[] = [];
  const dCode: number[] = [];
  const dMax: number[] = [];
  const dMin: number[] = [];
  const dAppMax: number[] = [];
  const dAppMin: number[] = [];
  const dSunrise: string[] = [];
  const dSunset: string[] = [];
  const dDaylight: number[] = [];
  const dUv: number[] = [];
  const dPrecip: number[] = [];
  const dProb: number[] = [];
  const dWind: number[] = [];
  const dDir: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const offset = i - 1;
    const dateStr = formatDate(offset);
    const slice = temp.slice(i * 24, (i + 1) * 24);
    const maxT = Math.max(...slice);
    const minT = Math.min(...slice);
    dailyTime.push(dateStr);
    dCode.push(offset === -1 ? 3 : offset === 0 ? 1 : 2);
    dMax.push(maxT);
    dMin.push(minT);
    dAppMax.push(maxT - 1);
    dAppMin.push(minT - 1.5);
    dSunrise.push(`${dateStr}T07:22`);
    dSunset.push(`${dateStr}T16:58`);
    dDaylight.push(34560 + offset * 38);
    dUv.push(5.1);
    dPrecip.push(offset === -1 ? 1.8 : 0);
    dProb.push(offset === -1 ? 35 : 10);
    dWind.push(offset === -1 ? 22 : 17);
    dDir.push(300);
  }

  const todayIdx = 24 + currentHour;
  const raw: OpenMeteoForecastResponse = {
    latitude: location.latitude,
    longitude: location.longitude,
    utc_offset_seconds: -28800,
    timezone: location.timezone ?? 'America/Los_Angeles',
    current: {
      time: `${formatDate(0)}T${pad(currentHour)}:${pad(now.getMinutes())}`,
      temperature_2m: temp[todayIdx] ?? 14,
      relative_humidity_2m: hum[todayIdx] ?? 62,
      apparent_temperature: apparent[todayIdx] ?? 12.5,
      is_day: currentHour >= 7 && currentHour < 17 ? 1 : 0,
      precipitation: pMm[todayIdx] ?? 0,
      weather_code: wCode[todayIdx] ?? 1,
      cloud_cover: cloud[todayIdx] ?? 22,
      surface_pressure: press[todayIdx] ?? 1018,
      wind_speed_10m: wind[todayIdx] ?? 12,
      wind_direction_10m: windDir[todayIdx] ?? 300,
      wind_gusts_10m: gusts[todayIdx] ?? 19,
    },
    hourly: {
      time: hourlyTime,
      temperature_2m: temp,
      apparent_temperature: apparent,
      relative_humidity_2m: hum,
      dew_point_2m: dew,
      precipitation_probability: pProb,
      precipitation: pMm,
      weather_code: wCode,
      cloud_cover: cloud,
      surface_pressure: press,
      wind_speed_10m: wind,
      wind_gusts_10m: gusts,
      wind_direction_10m: windDir,
      uv_index: uv,
      visibility: vis,
    },
    daily: {
      time: dailyTime,
      weather_code: dCode,
      temperature_2m_max: dMax,
      temperature_2m_min: dMin,
      apparent_temperature_max: dAppMax,
      apparent_temperature_min: dAppMin,
      sunrise: dSunrise,
      sunset: dSunset,
      daylight_duration: dDaylight,
      uv_index_max: dUv,
      precipitation_sum: dPrecip,
      precipitation_probability_max: dProb,
      wind_speed_10m_max: dWind,
      wind_direction_10m_dominant: dDir,
    },
  };

  return parseForecastResponse(raw, location, 'fallback');
}
