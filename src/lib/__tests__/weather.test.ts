import { describe, expect, it } from '@jest/globals';

import { fakeForecast } from '../../../supabase/functions/_shared/weather';
import {
  ageLabel,
  dayFor,
  daysBetween,
  forecastAge,
  isOutdoor,
  nextHours,
  placeFromResult,
  placeLabel,
  rainLikely,
  readWeatherPrefs,
  showOnRow,
  temp,
  tempLabel,
  weatherActive,
  withOutdoor,
} from '../weather';

const TODAY = '2026-12-01';
const PLACE = { name: 'Pelotas', admin1: 'Rio Grande do Sul', country: 'Brasil', lat: -31.8, lon: -52.3, tz: 'America/Sao_Paulo' };
const FORECAST = fakeForecast(
  { lat: -31.8, lon: -52.3, tz: 'America/Sao_Paulo' },
  new Date('2026-12-01T18:15:00Z'),
);
const ON = readWeatherPrefs({ enabled: true, place: PLACE });

describe('preferências', () => {
  it('padrões: desligado, °C, só ao ar livre, convite ativo', () => {
    expect(readWeatherPrefs(undefined)).toEqual({
      enabled: false,
      place: null,
      units: 'c',
      showOnTasks: false,
      dismissed: false,
    });
  });
  it('ligado sem cidade não vale', () => {
    expect(readWeatherPrefs({ enabled: true }).enabled).toBe(false);
    expect(weatherActive(readWeatherPrefs({ enabled: true }))).toBe(false);
    expect(weatherActive(ON)).toBe(true);
  });
  it('lugar incompleto é ignorado', () => {
    expect(readWeatherPrefs({ enabled: true, place: { name: 'X', lat: 1 } }).place).toBeNull();
  });
  it('lugar do perfil sai arredondado a 0,1°', () => {
    expect(
      placeFromResult({
        name: 'Pelotas',
        admin1: 'Rio Grande do Sul',
        country: 'Brasil',
        country_code: 'BR',
        lat: -31.76997,
        lon: -52.34101,
        tz: 'America/Sao_Paulo',
      }),
    ).toEqual(PLACE);
  });
  it('rótulo do lugar', () => {
    expect(placeLabel(PLACE)).toBe('Pelotas, Rio Grande do Sul, Brasil');
    expect(placeLabel({ name: 'São Paulo', admin1: 'São Paulo', country: 'Brasil' })).toBe(
      'São Paulo, Brasil',
    );
    expect(placeLabel({ name: 'X', admin1: null, country: null })).toBe('X');
  });
});

describe('unidades', () => {
  it('°C → °F', () => {
    expect(temp(0, 'f')).toBe(32);
    expect(temp(100, 'f')).toBe(212);
    expect(temp(-40, 'f')).toBe(-40);
    expect(temp(26.6, 'c')).toBe(27);
    expect(temp(-0.2, 'c')).toBe(0);
    expect(Object.is(temp(-0.2, 'c'), -0)).toBe(false);
  });
  it('vazio vira traço', () => {
    expect(tempLabel(null, 'c')).toBe('—');
    expect(tempLabel(21.4, 'c')).toBe('21°');
  });
});

describe('previsão de uma data', () => {
  it('hoje, amanhã e o 8º dia (previsão distante)', () => {
    expect(dayFor(FORECAST, TODAY, TODAY)).toMatchObject({ offset: 0, far: false });
    expect(dayFor(FORECAST, '2026-12-02', TODAY)).toMatchObject({ offset: 1, cond: 'rain', pop: 80 });
    expect(dayFor(FORECAST, '2026-12-07', TODAY)?.far).toBe(false);
    expect(dayFor(FORECAST, '2026-12-08', TODAY)?.far).toBe(true);
    expect(dayFor(FORECAST, '2026-12-16', TODAY)?.offset).toBe(15);
  });
  it('passado, além de 16 dias, sem data ou sem previsão: nada', () => {
    expect(dayFor(FORECAST, '2026-11-30', TODAY)).toBeNull();
    expect(dayFor(FORECAST, '2026-12-17', TODAY)).toBeNull();
    expect(dayFor(FORECAST, null, TODAY)).toBeNull();
    expect(dayFor(undefined, TODAY, TODAY)).toBeNull();
  });
  it('dias entre datas atravessa o mês e o ano', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
    expect(daysBetween(TODAY, '2026-11-30')).toBe(-1);
  });
});

describe('chuva provável (V18-6)', () => {
  it.each([
    [{ pop: 60, cond: 'rain' as const }, true],
    [{ pop: 59, cond: 'rain' as const }, false],
    [{ pop: 10, cond: 'heavy_rain' as const }, true],
    [{ pop: 0, cond: 'thunder' as const }, true],
    [{ pop: null, cond: 'drizzle' as const }, false],
  ])('%j → %s', (day, expected) => expect(rainLikely(day)).toBe(expected));
  it('sem previsão, não', () => expect(rainLikely(null)).toBe(false));
});

describe('selo na linha da tarefa', () => {
  const outdoor = { due_date: '2026-12-02', status: 'todo', meta: { outdoor: true } };
  it('ao ar livre nos próximos 7 dias', () => {
    expect(showOnRow(outdoor, TODAY, ON)).toBe(true);
    expect(showOnRow({ ...outdoor, due_date: '2026-12-07' }, TODAY, ON)).toBe(true);
    expect(showOnRow({ ...outdoor, due_date: '2026-12-08' }, TODAY, ON)).toBe(false);
    expect(showOnRow({ ...outdoor, due_date: '2026-11-30' }, TODAY, ON)).toBe(false);
  });
  it('tarefa comum só com "todas as tarefas"', () => {
    const plain = { ...outdoor, meta: null };
    expect(showOnRow(plain, TODAY, ON)).toBe(false);
    expect(showOnRow(plain, TODAY, { ...ON, showOnTasks: true })).toBe(true);
  });
  it('concluída, sem data ou clima desligado: não', () => {
    expect(showOnRow({ ...outdoor, status: 'done' }, TODAY, ON)).toBe(false);
    expect(showOnRow({ ...outdoor, due_date: null }, TODAY, ON)).toBe(false);
    expect(showOnRow(outdoor, TODAY, readWeatherPrefs({ place: PLACE }))).toBe(false);
  });
});

describe('ao ar livre em tasks.meta', () => {
  it('liga e desliga sem perder as outras chaves', () => {
    const meta = { sets: 3, reps: 12, processo: { id: 'p' } };
    const on = withOutdoor(meta, true);
    expect(on).toEqual({ sets: 3, reps: 12, processo: { id: 'p' }, outdoor: true });
    expect(isOutdoor(on)).toBe(true);
    const off = withOutdoor(on, false);
    expect(off).toEqual(meta);
    expect(isOutdoor(off)).toBe(false);
    // Não muda o objeto de quem chamou
    expect(meta).toEqual({ sets: 3, reps: 12, processo: { id: 'p' } });
  });
  it('meta vazio: liga com só o outdoor e desliga para null', () => {
    expect(withOutdoor(null, true)).toEqual({ outdoor: true });
    expect(withOutdoor({ outdoor: true }, false)).toBeNull();
    expect(withOutdoor('lixo', true)).toEqual({ outdoor: true });
  });
});

describe('idade e horas', () => {
  it('idade pela hora do servidor', () => {
    const now = Date.parse(FORECAST.fetched_at) + 3 * 3600_000;
    expect(forecastAge(FORECAST, now)).toBe(3 * 3600_000);
    expect(ageLabel(3 * 3600_000)).toBe('há 3 h');
    expect(ageLabel(20_000)).toBe('há 1 min');
    expect(ageLabel(50 * 3600_000)).toBe('há 2 dias');
  });
  it('as próximas horas a partir de agora', () => {
    const six = nextHours(FORECAST.hourly, '2026-12-01T16:40', 6);
    expect(six).toHaveLength(6);
    expect(six[0].time).toBe('2026-12-01T16:00');
  });
});
