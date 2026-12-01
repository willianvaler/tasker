// Clima (ESCOPO_V18, WX1): o que a Edge Function `weather` faz, em código puro (sem imports), para
// rodar igual no Deno e nos testes do Jest. O app usa daqui os tipos e as condições.
//
// - O app nunca vê campo do provedor: tudo sai no formato normalizado (`Forecast`, §3 do escopo).
// - Lugar sempre arredondado à grade de 0,1° (V18-4) antes do cache e do provedor.
// - Cache de 2 h por grade; guarda de orçamento (8 mil por dia, 4 mil por hora, V18-5): passou
//   disso, devolve o cache vencido com `stale: true`, ou 503 sem cache. Nunca estoura o provedor.
// - Provedor trocável (`WeatherProvider`): Open-Meteo de verdade ou `fake` (WEATHER_PROVIDER=fake,
//   desenvolvimento e E2E, como o PHOTO_READER=fake).

/** As 10 condições que o app desenha (§3). */
export const CONDS = [
  'clear',
  'mostly_clear',
  'partly_cloudy',
  'overcast',
  'fog',
  'drizzle',
  'rain',
  'heavy_rain',
  'thunder',
  'snow',
] as const;
export type Cond = (typeof CONDS)[number];

const WMO: Record<number, Cond> = {
  0: 'clear',
  1: 'mostly_clear',
  2: 'partly_cloudy',
  3: 'overcast',
  45: 'fog',
  48: 'fog',
  51: 'drizzle',
  53: 'drizzle',
  55: 'drizzle',
  56: 'drizzle',
  57: 'drizzle',
  61: 'rain',
  63: 'rain',
  66: 'rain',
  80: 'rain',
  81: 'rain',
  65: 'heavy_rain',
  67: 'heavy_rain',
  82: 'heavy_rain',
  95: 'thunder',
  96: 'thunder',
  97: 'thunder',
  99: 'thunder',
  71: 'snow',
  73: 'snow',
  75: 'snow',
  77: 'snow',
  85: 'snow',
  86: 'snow',
};

/** Código WMO → condição; desconhecido (ou vazio) vira `overcast` e não derruba nada. */
export function condFromWmo(code: unknown): Cond {
  return typeof code === 'number' ? (WMO[code] ?? 'overcast') : 'overcast';
}

export type Place = { lat: number; lon: number; tz: string };

export type PlaceResult = {
  name: string;
  admin1: string | null;
  country: string | null;
  country_code: string | null;
  lat: number;
  lon: number;
  tz: string;
};

export type Hour = {
  time: string;
  t: number | null;
  pop: number | null;
  mm: number | null;
  cond: Cond;
  is_day: boolean;
};

export type Day = {
  date: string;
  cond: Cond;
  tmin: number | null;
  tmax: number | null;
  pop: number | null;
  mm: number | null;
  wind_max: number | null;
  uv_max: number | null;
  sunrise: string | null;
  sunset: string | null;
};

export type Forecast = {
  provider: string;
  fetched_at: string;
  place: Place;
  current: { t: number | null; feels: number | null; cond: Cond; is_day: boolean; mm: number | null };
  hourly: Hour[];
  daily: Day[];
};

export type ForecastResponse = Forecast & { stale: boolean };

/** Grade de 0,1° (cerca de 11 km): arredonda e nunca devolve -0. */
export function roundGrid(n: number): number {
  const r = Math.round(n * 10) / 10;
  return r === 0 ? 0 : r;
}

/** Fuso IANA que o motor de datas conhece (o Open-Meteo recusa os outros). */
export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length < 1 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Lugar pedido pelo app, validado e já na grade; null = 400. */
export function parsePlace(body: unknown): Place | null {
  if (!body || typeof body !== 'object') return null;
  const { lat, lon, tz } = body as Record<string, unknown>;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon))
    return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  if (!isValidTimeZone(tz)) return null;
  return { lat: roundGrid(lat), lon: roundGrid(lon), tz };
}

/** Busca de cidade: 2 a 60 caracteres (depois de aparar); null = 400. */
export function parseQuery(q: unknown): string | null {
  if (typeof q !== 'string') return null;
  const t = q.trim();
  return t.length >= 2 && t.length <= 60 ? t : null;
}

/** Idioma do app → idioma da busca do provedor (pt, en, es). */
export function searchLanguage(language: unknown): 'pt' | 'en' | 'es' {
  const l = typeof language === 'string' ? language.toLowerCase() : '';
  return l.startsWith('en') ? 'en' : l.startsWith('es') ? 'es' : 'pt';
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const at = (arr: unknown, i: number): unknown => (Array.isArray(arr) ? arr[i] : undefined);

/** Resposta do Open-Meteo (/v1/forecast) → formato do app. */
export function normalizeOpenMeteo(raw: unknown, place: Place, fetchedAt: string): Forecast {
  const r = (raw ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const c = r.current ?? {};
  const h = r.hourly ?? {};
  const d = r.daily ?? {};
  const hourTimes = Array.isArray(h.time) ? (h.time as unknown[]) : [];
  const dayTimes = Array.isArray(d.time) ? (d.time as unknown[]) : [];
  return {
    provider: 'open-meteo',
    fetched_at: fetchedAt,
    place,
    current: {
      t: num(c.temperature_2m),
      feels: num(c.apparent_temperature),
      cond: condFromWmo(c.weather_code),
      is_day: c.is_day !== 0,
      mm: num(c.precipitation),
    },
    hourly: hourTimes.slice(0, 48).map((time, i) => ({
      time: String(time),
      t: num(at(h.temperature_2m, i)),
      pop: num(at(h.precipitation_probability, i)),
      mm: num(at(h.precipitation, i)),
      cond: condFromWmo(at(h.weather_code, i)),
      is_day: at(h.is_day, i) !== 0,
    })),
    daily: dayTimes.slice(0, 16).map((date, i) => ({
      date: String(date),
      cond: condFromWmo(at(d.weather_code, i)),
      tmin: num(at(d.temperature_2m_min, i)),
      tmax: num(at(d.temperature_2m_max, i)),
      pop: num(at(d.precipitation_probability_max, i)),
      mm: num(at(d.precipitation_sum, i)),
      wind_max: num(at(d.wind_speed_10m_max, i)),
      uv_max: num(at(d.uv_index_max, i)),
      sunrise: str(at(d.sunrise, i)),
      sunset: str(at(d.sunset, i)),
    })),
  };
}

/** Resultados da busca do Open-Meteo (Geocoding, dados do GeoNames) → lugares do app, até 8. */
export function normalizeSearch(raw: unknown): PlaceResult[] {
  const results = (raw as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: PlaceResult[] = [];
  for (const r of results as Record<string, unknown>[]) {
    const lat = num(r.latitude);
    const lon = num(r.longitude);
    const name = str(r.name);
    if (lat === null || lon === null || !name || !isValidTimeZone(r.timezone)) continue;
    out.push({
      name,
      admin1: str(r.admin1),
      country: str(r.country),
      country_code: str(r.country_code),
      lat,
      lon,
      tz: r.timezone as string,
    });
    if (out.length === 8) break;
  }
  return out;
}

export interface WeatherProvider {
  name: string;
  search(q: string, language: 'pt' | 'en' | 'es'): Promise<PlaceResult[]>;
  forecast(place: Place): Promise<Forecast>;
}

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const DAILY =
  'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max,sunrise,sunset';
const HOURLY = 'temperature_2m,precipitation_probability,precipitation,weather_code,is_day';
const CURRENT = 'temperature_2m,apparent_temperature,weather_code,is_day,precipitation';

/** Endereço do pedido de previsão (exportado para o teste conferir os parâmetros). */
export function forecastUrl(place: Place): string {
  const p = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lon),
    timezone: place.tz,
    forecast_days: '16',
    forecast_hours: '48',
    daily: DAILY,
    hourly: HOURLY,
    current: CURRENT,
  });
  return `${FORECAST_URL}?${p}`;
}

export function searchUrl(q: string, language: 'pt' | 'en' | 'es'): string {
  const p = new URLSearchParams({ name: q, count: '8', language, format: 'json' });
  return `${SEARCH_URL}?${p}`;
}

type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

/** Open-Meteo (V18-1). Plano comercial, quando houver, entra aqui (apikey e servidor customer-). */
export function openMeteo(fetchFn: Fetch, now: () => Date = () => new Date()): WeatherProvider {
  const get = async (url: string) => {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    return res.json();
  };
  return {
    name: 'open-meteo',
    search: async (q, language) => normalizeSearch(await get(searchUrl(q, language))),
    forecast: async (place) =>
      normalizeOpenMeteo(await get(forecastUrl(place)), place, now().toISOString()),
  };
}

/** Data e hora locais ('YYYY-MM-DD', 0 a 23) de um instante num fuso. */
export function localParts(date: Date, tz: string): { day: string; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
}

/** 'YYYY-MM-DD' + n dias (sem fuso: conta no calendário). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const FAKE_DAYS: [Cond, number, number, number, number][] = [
  // cond, mín, máx, chance de chuva, mm
  ['partly_cloudy', 18, 27, 10, 0],
  ['rain', 17, 23, 80, 12.4],
  ['clear', 16, 28, 0, 0],
  ['thunder', 19, 30, 70, 18],
  ['overcast', 18, 24, 20, 0.2],
  ['drizzle', 15, 21, 40, 1.1],
  ['mostly_clear', 14, 26, 5, 0],
];

/** Previsão fixa (WEATHER_PROVIDER=fake): sempre os mesmos 16 dias a partir de hoje no fuso. */
export function fakeForecast(place: Place, now: Date): Forecast {
  const { day, hour } = localParts(now, place.tz);
  const daily: Day[] = Array.from({ length: 16 }, (_, i) => {
    const [cond, tmin, tmax, pop, mm] = FAKE_DAYS[i % FAKE_DAYS.length];
    const date = addDays(day, i);
    return {
      date,
      cond,
      tmin,
      tmax,
      pop,
      mm,
      wind_max: 18,
      uv_max: 9,
      sunrise: `${date}T05:30`,
      sunset: `${date}T19:20`,
    };
  });
  const hourly: Hour[] = Array.from({ length: 48 }, (_, i) => {
    const h = (hour + i) % 24;
    const date = addDays(day, Math.floor((hour + i) / 24));
    return {
      time: `${date}T${String(h).padStart(2, '0')}:00`,
      t: 18 + Math.round(8 * Math.sin(((h - 9) / 24) * 2 * Math.PI)),
      pop: i >= 3 && i < 6 ? 40 : 10,
      mm: i >= 3 && i < 6 ? 0.4 : 0,
      cond: i >= 3 && i < 6 ? 'drizzle' : 'partly_cloudy',
      is_day: h >= 6 && h < 19,
    };
  });
  return {
    provider: 'fake',
    fetched_at: now.toISOString(),
    place,
    current: { t: 24, feels: 26, cond: 'partly_cloudy', is_day: hour >= 6 && hour < 19, mm: 0 },
    hourly,
    daily,
  };
}

const FAKE_PLACES: PlaceResult[] = [
  { name: 'Pelotas', admin1: 'Rio Grande do Sul', country: 'Brasil', country_code: 'BR', lat: -31.76997, lon: -52.34101, tz: 'America/Sao_Paulo' },
  { name: 'Pelotas', admin1: 'Acre', country: 'Brasil', country_code: 'BR', lat: -10.06667, lon: -66.86667, tz: 'America/Rio_Branco' },
  { name: 'São Paulo', admin1: 'São Paulo', country: 'Brasil', country_code: 'BR', lat: -23.5475, lon: -46.63611, tz: 'America/Sao_Paulo' },
  { name: 'Lisboa', admin1: 'Lisboa', country: 'Portugal', country_code: 'PT', lat: 38.71667, lon: -9.13333, tz: 'Europe/Lisbon' },
];

/** Sem acento e sem caixa, como a busca do Open-Meteo. */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function fakeProvider(now: () => Date = () => new Date()): WeatherProvider {
  return {
    name: 'fake',
    search: async (q) => FAKE_PLACES.filter((p) => fold(p.name).startsWith(fold(q))),
    forecast: async (place) => fakeForecast(place, now()),
  };
}

export const LIMITS = { cacheMs: 2 * 60 * 60 * 1000, perDay: 8000, perHour: 4000 } as const;

/** O que a função precisa do banco: cache por grade e a guarda de orçamento. */
export interface WeatherStore {
  getCache(provider: string, place: Place): Promise<Forecast | null>;
  putCache(provider: string, place: Place, forecast: Forecast): Promise<void>;
  /** Reserva uma chamada ao provedor dentro do orçamento; false = passou do teto. */
  takeBudget(): Promise<boolean>;
}

export type Reply = { status: number; body: unknown };

/** Previsão de uma grade: cache válido → provedor (com orçamento) → cache vencido → 503. */
export async function forecastFor(
  place: Place,
  provider: WeatherProvider,
  store: WeatherStore,
  now: Date,
): Promise<Reply> {
  const cached = await store.getCache(provider.name, place);
  const age = cached ? now.getTime() - Date.parse(cached.fetched_at) : Infinity;
  if (cached && age >= 0 && age < LIMITS.cacheMs)
    return { status: 200, body: { ...cached, stale: false } satisfies ForecastResponse };
  const stale = (): Reply =>
    cached
      ? { status: 200, body: { ...cached, stale: true } satisfies ForecastResponse }
      : { status: 503, body: { error: 'busy' } };
  if (!(await store.takeBudget())) return stale();
  try {
    const fresh = await provider.forecast(place);
    await store.putCache(provider.name, place, fresh);
    return { status: 200, body: { ...fresh, stale: false } satisfies ForecastResponse };
  } catch {
    return stale();
  }
}

/** Busca de cidade: conta no mesmo orçamento (o limite do provedor é por IP). */
export async function searchFor(
  q: string,
  language: 'pt' | 'en' | 'es',
  provider: WeatherProvider,
  store: WeatherStore,
): Promise<Reply> {
  if (!(await store.takeBudget())) return { status: 503, body: { error: 'busy' } };
  try {
    return { status: 200, body: { results: await provider.search(q, language) } };
  } catch {
    return { status: 502, body: { error: 'failed' } };
  }
}

/** Pedido do app já com login: { action: 'search', q, language } ou { action: 'forecast', lat, lon, tz }. */
export async function handleWeather(
  body: unknown,
  provider: WeatherProvider,
  store: WeatherStore,
  now: Date,
): Promise<Reply> {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  if (b.action === 'search') {
    const q = parseQuery(b.q);
    if (!q) return { status: 400, body: { error: 'query' } };
    return searchFor(q, searchLanguage(b.language), provider, store);
  }
  if (b.action === 'forecast') {
    const place = parsePlace(b);
    if (!place) return { status: 400, body: { error: 'place' } };
    return forecastFor(place, provider, store, now);
  }
  return { status: 400, body: { error: 'action' } };
}
