// Clima no app (ESCOPO_V18, D393/D394): contas puras sobre a previsão normalizada que a Edge
// Function `weather` devolve. O app nunca fala com o provedor nem vê campo dele.
import {
  type Cond,
  type Day,
  type ForecastResponse,
  type PlaceResult,
  roundGrid,
} from '../../supabase/functions/_shared/weather';
import { currentLocale, tr } from './i18n-ref';

export type { Cond, Day, ForecastResponse, PlaceResult };

/** Lugar guardado no perfil: sempre já na grade de 0,1° (V18-4). */
export type WeatherPlace = {
  name: string;
  admin1: string | null;
  country: string | null;
  lat: number;
  lon: number;
  tz: string;
};

export type WeatherUnits = 'c' | 'f';

/** `ui_prefs.weather` (WX2). */
export type WeatherPrefs = {
  enabled: boolean;
  place: WeatherPlace | null;
  units: WeatherUnits;
  /** Selo na linha de toda tarefa com data (padrão: só as "ao ar livre") */
  showOnTasks: boolean;
  /** "Agora não" no convite da Hoje: some para sempre */
  dismissed: boolean;
};

/** A partir desta chance de chuva (%) a tarefa ao ar livre mostra "chuva provável" (V18-6). */
export const RAIN_LIKELY_POP = 60;
/** Do 8º dia em diante (índice 7) é "previsão distante" (V18-7). */
export const FAR_FROM_DAY = 7;
/** No selo da linha, só os próximos 7 dias (hoje + 6). */
export const ROW_DAYS = 7;
/** Previsão guardada com mais de 1 h: pede de novo ao abrir (o servidor responde do cache). */
export const REFRESH_MS = 60 * 60 * 1000;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function readPlace(v: unknown): WeatherPlace | null {
  if (!isObj(v)) return null;
  const name = str(v.name);
  const lat = num(v.lat);
  const lon = num(v.lon);
  const tz = str(v.tz);
  if (!name || lat === null || lon === null || !tz) return null;
  return { name, admin1: str(v.admin1), country: str(v.country), lat, lon, tz };
}

/** Lê `ui_prefs.weather` com os padrões do WX2 (ligado só com cidade escolhida). */
export function readWeatherPrefs(raw: unknown): WeatherPrefs {
  const v = isObj(raw) ? raw : {};
  const place = readPlace(v.place);
  return {
    enabled: v.enabled === true && !!place,
    place,
    units: v.units === 'f' ? 'f' : 'c',
    showOnTasks: v.showOnTasks === true,
    dismissed: v.dismissed === true,
  };
}

/** Clima aparece em algum lugar? Só ligado e com cidade (V18-10). */
export const weatherActive = (p: WeatherPrefs) => p.enabled && !!p.place;

/** Resultado da busca → lugar do perfil, já arredondado (o perfil nunca guarda o ponto exato). */
export function placeFromResult(r: PlaceResult): WeatherPlace {
  return {
    name: r.name,
    admin1: r.admin1,
    country: r.country,
    lat: roundGrid(r.lat),
    lon: roundGrid(r.lon),
    tz: r.tz,
  };
}

/** "Pelotas, Rio Grande do Sul, Brasil" (sem repetir o estado quando é o nome da cidade). */
export function placeLabel(p: { name: string; admin1: string | null; country: string | null }) {
  const parts = [p.name];
  if (p.admin1 && p.admin1 !== p.name) parts.push(p.admin1);
  if (p.country) parts.push(p.country);
  return parts.join(', ');
}

/** °C → unidade da pessoa, arredondado (V18-8). */
export function temp(c: number | null | undefined, units: WeatherUnits): number | null {
  if (typeof c !== 'number' || !Number.isFinite(c)) return null;
  const v = units === 'f' ? (c * 9) / 5 + 32 : c;
  const r = Math.round(v);
  return r === 0 ? 0 : r;
}

/** Milímetros no formato do idioma ("12,4" em pt-BR e es, "12.4" em en). */
export function mmNumber(mm: number) {
  return new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 1 }).format(mm);
}

/** "24°" ou "—". */
export function tempLabel(c: number | null | undefined, units: WeatherUnits) {
  const v = temp(c, units);
  return v === null ? '—' : `${v}°`;
}

/** Dias entre duas datas 'YYYY-MM-DD' (b − a). */
export function daysBetween(a: string, b: string) {
  const ms = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

export type DayForecast = Day & {
  /** Quantos dias depois de hoje (0 = hoje) */
  offset: number;
  /** Do 8º dia em diante: "previsão distante" */
  far: boolean;
};

/** Previsão de uma data; nada para data passada, sem previsão ou além do alcance (WX4). */
export function dayFor(
  forecast: Pick<ForecastResponse, 'daily'> | null | undefined,
  date: string | null | undefined,
  today: string,
): DayForecast | null {
  if (!forecast || !date) return null;
  const offset = daysBetween(today, date);
  if (offset < 0) return null;
  const day = forecast.daily.find((d) => d.date === date);
  if (!day) return null;
  return { ...day, offset, far: offset >= FAR_FROM_DAY };
}

/** "Chuva provável": 60% ou mais, ou chuva forte/trovoada (V18-6). */
export function rainLikely(day: Pick<Day, 'pop' | 'cond'> | null | undefined) {
  if (!day) return false;
  return (day.pop ?? 0) >= RAIN_LIKELY_POP || day.cond === 'heavy_rain' || day.cond === 'thunder';
}

/** A linha da tarefa mostra o selo? Ao ar livre (ou todas, pela preferência), aberta, nos 7 dias. */
export function showOnRow(
  task: { due_date?: string | null; status?: string | null; meta?: unknown },
  today: string,
  prefs: WeatherPrefs,
) {
  if (!weatherActive(prefs) || !task.due_date || task.status === 'done') return false;
  if (!prefs.showOnTasks && !isOutdoor(task.meta)) return false;
  const offset = daysBetween(today, task.due_date);
  return offset >= 0 && offset < ROW_DAYS;
}

/** A tarefa é "ao ar livre" (`tasks.meta.outdoor`, V18-6)? */
export function isOutdoor(meta: unknown) {
  return isObj(meta) && meta.outdoor === true;
}

/** Liga ou desliga "ao ar livre" preservando as outras chaves de `meta`; desligado some a chave. */
export function withOutdoor(meta: unknown, on: boolean): Record<string, unknown> | null {
  const base = isObj(meta) ? { ...meta } : {};
  if (on) base.outdoor = true;
  else delete base.outdoor;
  return Object.keys(base).length ? base : null;
}

/** Idade da previsão em ms (pelo `fetched_at` do servidor, não pelo relógio da consulta). */
export function forecastAge(f: Pick<ForecastResponse, 'fetched_at'>, now: number) {
  const at = Date.parse(f.fetched_at);
  return Number.isFinite(at) ? Math.max(0, now - at) : Infinity;
}

/** "há 5 min", "há 3 h", "há 2 dias". */
export function ageLabel(ms: number) {
  const min = Math.floor(ms / 60_000);
  if (min < 60) return tr('weather.ageMinutes', { count: Math.max(1, min) });
  const h = Math.floor(min / 60);
  if (h < 48) return tr('weather.ageHours', { count: h });
  return tr('weather.ageDays', { count: Math.floor(h / 24) });
}

/** Nome da condição no idioma da pessoa (leitor de tela e legenda). */
export const condLabel = (cond: Cond) => tr(`weather.cond.${cond}`);

/** As próximas `n` horas a partir de agora (as 48 h começam na hora cheia atual). */
export function nextHours<T extends { time: string }>(hourly: T[], nowLocal: string, n: number) {
  const hour = nowLocal.slice(0, 13);
  const from = hourly.findIndex((h) => h.time.slice(0, 13) >= hour);
  return from < 0 ? [] : hourly.slice(from, from + n);
}
