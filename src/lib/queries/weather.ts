import { FunctionsHttpError } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '../supabase';
import {
  dayFor,
  type DayForecast,
  type ForecastResponse,
  type PlaceResult,
  readWeatherPrefs,
  REFRESH_MS,
  type WeatherPrefs,
  weatherActive,
} from '../weather';
import { useToday, useUiPrefs, useUpdateUiPrefs } from './profile';

// Clima (ESCOPO_V18): a previsão e a busca de cidade pela Edge Function `weather` (WX1). A
// previsão é uma consulta comum, salva no aparelho com o resto do cache (WX0 §3): sem internet,
// aparece a última, com a idade (`fetched_at`).

export class WeatherError extends Error {
  constructor(public code: 'busy' | 'offline' | 'failed') {
    super(code);
  }
}

async function callWeather<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('weather', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const res = (await error.context.json().catch(() => ({}))) as { error?: string };
      throw new WeatherError(res.error === 'busy' ? 'busy' : 'failed');
    }
    throw new WeatherError('offline');
  }
  return data as T;
}

/** Busca de cidade (2 letras ou mais; o app espera 300 ms de digitação antes de chamar). */
export async function searchCities(q: string, language: string): Promise<PlaceResult[]> {
  const res = await callWeather<{ results?: PlaceResult[] }>({ action: 'search', q, language });
  return Array.isArray(res.results) ? res.results : [];
}

export function useWeatherPrefs(): WeatherPrefs {
  return readWeatherPrefs(useUiPrefs().weather);
}

/** Grava `ui_prefs.weather` inteiro (o `ui_prefs` só mescla o primeiro nível). */
export function useUpdateWeatherPrefs() {
  const current = useUiPrefs().weather;
  const update = useUpdateUiPrefs();
  return {
    isPending: update.isPending,
    mutate: (patch: Partial<WeatherPrefs>) =>
      update.mutate({
        weather: { ...(current && typeof current === 'object' ? current : {}), ...patch },
      }),
  };
}

export const weatherKey = (p: { lat: number; lon: number; tz: string }) =>
  ['weather', p.lat, p.lon, p.tz] as const;

/** Previsão da cidade da pessoa; nada (e nenhum pedido) sem cidade escolhida. */
export function useForecast() {
  const prefs = useWeatherPrefs();
  const place = weatherActive(prefs) ? prefs.place : null;
  return useQuery({
    queryKey: place ? weatherKey(place) : ['weather', 'none'],
    enabled: !!place,
    queryFn: () => {
      if (!place) throw new WeatherError('failed');
      return callWeather<ForecastResponse>({
        action: 'forecast',
        lat: place.lat,
        lon: place.lon,
        tz: place.tz,
      });
    },
    // Mais de 1 h: pede de novo ao abrir (o servidor responde do cache de 2 h)
    staleTime: REFRESH_MS,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
    // Falhou: fica com a última (o TanStack mantém `data` no erro)
    refetchOnWindowFocus: true,
  });
}

/** Previsão de uma data para o seletor e o selo (WX4); null fora do alcance ou sem cidade. */
export function useWeatherForDate(date: string | null | undefined): DayForecast | null {
  const forecast = useForecast();
  const today = useToday();
  return dayFor(forecast.data, date, today);
}
