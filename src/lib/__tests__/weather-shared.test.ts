import { afterEach, describe, expect, it, jest } from '@jest/globals';

import {
  addDays,
  condFromWmo,
  type Forecast,
  fakeForecast,
  fakeProvider,
  forecastUrl,
  handleWeather,
  LIMITS,
  normalizeOpenMeteo,
  normalizeSearch,
  parsePlace,
  parseQuery,
  type Place,
  roundGrid,
  searchLanguage,
  type WeatherProvider,
  type WeatherStore,
} from '../../../supabase/functions/_shared/weather';
import FORECAST from '../../../supabase/functions/_shared/weather/fixtures/open-meteo-forecast.json';
import SEARCH from '../../../supabase/functions/_shared/weather/fixtures/open-meteo-search.json';

const SP: Place = { lat: -23.5, lon: -46.6, tz: 'America/Sao_Paulo' };
const NOW = new Date('2026-12-01T18:15:00Z');

/** Banco em memória: cache por grade e orçamento contado. */
function memoryStore(budget = Infinity) {
  const cache = new Map<string, Forecast>();
  let used = 0;
  const k = (p: string, pl: Place) => `${p}|${pl.lat}|${pl.lon}|${pl.tz}`;
  const store: WeatherStore & { cache: typeof cache; used: () => number } = {
    cache,
    used: () => used,
    getCache: async (p, pl) => cache.get(k(p, pl)) ?? null,
    putCache: async (p, pl, f) => {
      cache.set(k(p, pl), f);
    },
    takeBudget: async () => (used < budget ? (used++, true) : false),
  };
  return store;
}

/** Provedor que conta as chamadas. */
function countingProvider(now: () => Date = () => NOW) {
  const base = fakeProvider(now);
  const calls = { forecast: 0, search: 0 };
  const p: WeatherProvider & { calls: typeof calls } = {
    name: 'fake',
    calls,
    forecast: async (pl) => (calls.forecast++, base.forecast(pl)),
    search: async (q, l) => (calls.search++, base.search(q, l)),
  };
  return p;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('condições WMO', () => {
  const casos: [number, string][] = [
    [0, 'clear'],
    [1, 'mostly_clear'],
    [2, 'partly_cloudy'],
    [3, 'overcast'],
    [45, 'fog'],
    [48, 'fog'],
    [51, 'drizzle'],
    [53, 'drizzle'],
    [55, 'drizzle'],
    [56, 'drizzle'],
    [57, 'drizzle'],
    [61, 'rain'],
    [63, 'rain'],
    [66, 'rain'],
    [80, 'rain'],
    [81, 'rain'],
    [65, 'heavy_rain'],
    [67, 'heavy_rain'],
    [82, 'heavy_rain'],
    [95, 'thunder'],
    [96, 'thunder'],
    [97, 'thunder'],
    [99, 'thunder'],
    [71, 'snow'],
    [73, 'snow'],
    [75, 'snow'],
    [77, 'snow'],
    [85, 'snow'],
    [86, 'snow'],
  ];
  it.each(casos)('código %i vira %s', (code, cond) => expect(condFromWmo(code)).toBe(cond));
  it('código desconhecido ou vazio vira overcast', () => {
    expect(condFromWmo(42)).toBe('overcast');
    expect(condFromWmo(null)).toBe('overcast');
    expect(condFromWmo('61')).toBe('overcast');
  });
});

describe('grade e validação', () => {
  it('arredonda a 0,1° sem -0', () => {
    expect(roundGrid(-31.76997)).toBe(-31.8);
    expect(roundGrid(-52.34101)).toBe(-52.3);
    expect(roundGrid(-0.04)).toBe(0);
    expect(Object.is(roundGrid(-0.04), -0)).toBe(false);
  });
  it('lugar válido já sai na grade', () => {
    expect(parsePlace({ lat: -31.76997, lon: -52.34101, tz: 'America/Sao_Paulo' })).toEqual({
      lat: -31.8,
      lon: -52.3,
      tz: 'America/Sao_Paulo',
    });
  });
  it.each([
    [{ lat: 91, lon: 0, tz: 'UTC' }],
    [{ lat: -91, lon: 0, tz: 'UTC' }],
    [{ lat: 0, lon: 181, tz: 'UTC' }],
    [{ lat: 0, lon: -181, tz: 'UTC' }],
    [{ lat: '0', lon: 0, tz: 'UTC' }],
    [{ lat: Number.NaN, lon: 0, tz: 'UTC' }],
    [{ lat: 0, lon: 0, tz: 'Mars/Olympus' }],
    [{ lat: 0, lon: 0 }],
    [null],
  ])('recusa %j', (body) => expect(parsePlace(body)).toBeNull());
  it('busca de 2 a 60 letras', () => {
    expect(parseQuery('p')).toBeNull();
    expect(parseQuery('  p ')).toBeNull();
    expect(parseQuery('pe')).toBe('pe');
    expect(parseQuery('x'.repeat(61))).toBeNull();
    expect(parseQuery(3)).toBeNull();
  });
  it('idioma da busca', () => {
    expect(searchLanguage('pt-BR')).toBe('pt');
    expect(searchLanguage('en')).toBe('en');
    expect(searchLanguage('es')).toBe('es');
    expect(searchLanguage(undefined)).toBe('pt');
  });
});

describe('Open-Meteo', () => {
  it('pede 16 dias e 48 horas com os campos do escopo', () => {
    const u = new URL(forecastUrl(SP));
    expect(u.searchParams.get('forecast_days')).toBe('16');
    expect(u.searchParams.get('forecast_hours')).toBe('48');
    expect(u.searchParams.get('timezone')).toBe('America/Sao_Paulo');
    expect(u.searchParams.get('daily')).toContain('precipitation_probability_max');
    expect(u.searchParams.get('latitude')).toBe('-23.5');
  });
  it('normaliza a resposta real (fixture)', () => {
    const f = normalizeOpenMeteo(FORECAST, SP, NOW.toISOString());
    expect(f.provider).toBe('open-meteo');
    expect(f.daily).toHaveLength(16);
    expect(f.hourly).toHaveLength(48);
    expect(f.current.cond).toBe(condFromWmo(FORECAST.current.weather_code));
    expect(f.current.t).toBe(FORECAST.current.temperature_2m);
    expect(f.daily[0]).toMatchObject({
      date: FORECAST.daily.time[0],
      tmax: FORECAST.daily.temperature_2m_max[0],
      pop: FORECAST.daily.precipitation_probability_max[0],
      sunrise: FORECAST.daily.sunrise[0],
    });
    // Nenhum campo do provedor vaza
    expect(JSON.stringify(f)).not.toMatch(/temperature_2m|weather_code|utc_offset/);
  });
  it('resposta vazia não derruba', () => {
    const f = normalizeOpenMeteo({}, SP, NOW.toISOString());
    expect(f.daily).toEqual([]);
    expect(f.current.cond).toBe('overcast');
  });
  it('normaliza a busca (fixture) e descarta o resto', () => {
    const r = normalizeSearch(SEARCH);
    expect(r[0]).toEqual({
      name: 'Pelotas',
      admin1: 'Rio Grande do Sul',
      country: 'Brasil',
      country_code: 'BR',
      lat: -31.76997,
      lon: -52.34101,
      tz: 'America/Sao_Paulo',
    });
    expect(normalizeSearch({})).toEqual([]);
  });
});

describe('modo fake', () => {
  it('16 dias a partir de hoje no fuso, 48 horas', () => {
    const f = fakeForecast(SP, NOW);
    expect(f.daily).toHaveLength(16);
    expect(f.daily[0].date).toBe('2026-12-01');
    expect(f.daily[15].date).toBe(addDays('2026-12-01', 15));
    expect(f.daily[1]).toMatchObject({ cond: 'rain', pop: 80 });
    expect(f.hourly).toHaveLength(48);
    expect(f.hourly[0].time).toBe('2026-12-01T15:00');
  });
  it('busca sem acento e sem caixa', async () => {
    const p = fakeProvider();
    expect((await p.search('PELOTAS', 'pt')).map((x) => x.admin1)).toEqual(['Rio Grande do Sul', 'Acre']);
    expect((await p.search('sao', 'pt'))[0].name).toBe('São Paulo');
  });
});

describe('handleWeather: cache, orçamento e erros', () => {
  it('mesma grade 2 vezes seguidas faz 1 chamada ao provedor', async () => {
    const provider = countingProvider();
    const store = memoryStore();
    const body = { action: 'forecast', lat: -31.77, lon: -52.34, tz: 'America/Sao_Paulo' };
    const a = await handleWeather(body, provider, store, NOW);
    const b = await handleWeather({ ...body, lat: -31.79 }, provider, store, NOW);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(provider.calls.forecast).toBe(1);
    expect((b.body as { stale: boolean }).stale).toBe(false);
    expect((b.body as { place: Place }).place).toEqual({ lat: -31.8, lon: -52.3, tz: 'America/Sao_Paulo' });
  });
  it('cache vencido (mais de 2 h) pede de novo', async () => {
    const provider = countingProvider();
    const store = memoryStore();
    const body = { action: 'forecast', ...SP };
    await handleWeather(body, provider, store, NOW);
    await handleWeather(body, provider, store, new Date(NOW.getTime() + LIMITS.cacheMs + 1));
    expect(provider.calls.forecast).toBe(2);
  });
  it('passou do orçamento: cache vencido com stale', async () => {
    const provider = countingProvider();
    const store = memoryStore(1);
    const body = { action: 'forecast', ...SP };
    await handleWeather(body, provider, store, NOW);
    const later = await handleWeather(body, provider, store, new Date(NOW.getTime() + LIMITS.cacheMs + 1));
    expect(later.status).toBe(200);
    expect((later.body as { stale: boolean }).stale).toBe(true);
    expect(provider.calls.forecast).toBe(1);
  });
  it('passou do orçamento sem cache: 503', async () => {
    const r = await handleWeather({ action: 'forecast', ...SP }, countingProvider(), memoryStore(0), NOW);
    expect(r).toEqual({ status: 503, body: { error: 'busy' } });
  });
  it('provedor fora do ar: cache vencido, ou 503', async () => {
    const broken: WeatherProvider = {
      name: 'fake',
      forecast: async () => {
        throw new Error('fora');
      },
      search: async () => {
        throw new Error('fora');
      },
    };
    const r = await handleWeather({ action: 'forecast', ...SP }, broken, memoryStore(), NOW);
    expect(r.status).toBe(503);
    const s = await handleWeather({ action: 'search', q: 'pel' }, broken, memoryStore(), NOW);
    expect(s.status).toBe(502);
  });
  it('coordenada fora da faixa: 400 e o provedor nem é chamado', async () => {
    const provider = countingProvider();
    const r = await handleWeather({ action: 'forecast', lat: 120, lon: 0, tz: 'UTC' }, provider, memoryStore(), NOW);
    expect(r).toEqual({ status: 400, body: { error: 'place' } });
    expect(provider.calls.forecast).toBe(0);
  });
  it('ação desconhecida e busca curta: 400', async () => {
    expect((await handleWeather({ action: 'x' }, countingProvider(), memoryStore(), NOW)).status).toBe(400);
    expect((await handleWeather({ action: 'search', q: 'p' }, countingProvider(), memoryStore(), NOW)).status).toBe(400);
    expect((await handleWeather(null, countingProvider(), memoryStore(), NOW)).status).toBe(400);
  });
  it('busca conta no orçamento', async () => {
    const store = memoryStore(1);
    const a = await handleWeather({ action: 'search', q: 'pel', language: 'pt-BR' }, countingProvider(), store, NOW);
    const b = await handleWeather({ action: 'search', q: 'pel' }, countingProvider(), store, NOW);
    expect(a.status).toBe(200);
    expect((a.body as { results: unknown[] }).results).toHaveLength(2);
    expect(b.status).toBe(503);
  });
  it('não escreve nada no log (nem coordenada nem busca)', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => {}),
    );
    await handleWeather({ action: 'forecast', lat: -31.77, lon: -52.34, tz: 'America/Sao_Paulo' }, countingProvider(), memoryStore(), NOW);
    await handleWeather({ action: 'search', q: 'pelotas' }, countingProvider(), memoryStore(), NOW);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});
