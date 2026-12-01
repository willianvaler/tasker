import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { WeatherIcon } from '@/components/weather/weather-icon';
import { cn } from '@/lib/cn';
import { useToday } from '@/lib/queries/profile';
import { useForecast, useWeatherPrefs } from '@/lib/queries/weather';
import {
  ageLabel,
  condLabel,
  dayFor,
  forecastAge,
  type ForecastResponse,
  nextHours,
  REFRESH_MS,
  tempLabel,
  weatherActive,
} from '@/lib/weather';
import { useIsOnline } from '@/providers/online';

import { localParts } from '../../../supabase/functions/_shared/weather';

/** Hora local do lugar ('YYYY-MM-DDTHH:00'), para achar as próximas horas da previsão. */
export function placeNow(tz: string, now: number) {
  const { day, hour } = localParts(new Date(now), tz);
  return `${day}T${String(hour).padStart(2, '0')}:00`;
}

/** Relógio da tela, de minuto em minuto (a idade da previsão e as próximas horas andam sozinhas). */
export function useMinuteClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** A previsão guardada está velha (mais de 1 h, ou o servidor mandou a vencida)? */
export function useForecastAge(data: ForecastResponse | undefined, now: number) {
  const online = useIsOnline();
  if (!data) return { old: false, label: null as string | null };
  const age = forecastAge(data, now);
  const old = data.stale || age > REFRESH_MS || !online;
  return { old, label: old ? ageLabel(age) : null };
}

/**
 * Painel compacto do clima na Hoje (WX3): agora, sensação, mín/máx e chance de chuva do dia e as
 * próximas 6 horas. Toque abre a folha (`/clima`). Sem cidade: nada. Sem internet ou com falha:
 * a última previsão, apagada e com a idade, nunca um erro vermelho (V18-10).
 */
export function WeatherPanel({ variant }: { variant: 'line' | 'card' }) {
  const { t } = useTranslation();
  const prefs = useWeatherPrefs();
  const forecast = useForecast();
  const today = useToday();
  const now = useMinuteClock();
  const age = useForecastAge(forecast.data, now);
  if (!weatherActive(prefs) || !prefs.place) return null;
  const data = forecast.data;
  if (!data) {
    if (!forecast.isError) return null;
    return <Text className="text-sm text-ink-muted">{t('weather.unavailable')}</Text>;
  }
  const units = prefs.units;
  const day = dayFor(data, today, today);
  const hours = nextHours(data.hourly, placeNow(prefs.place.tz, now), 6);
  const current = tempLabel(data.current.t, units);
  const card = variant === 'card';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('weather.panelLabel', {
        city: prefs.place.name,
        cond: condLabel(data.current.cond),
        t: current,
      })}
      onPress={() => router.push('/clima')}
      className={cn(
        'gap-2 rounded hover:bg-wash active:bg-wash',
        card ? 'border border-line bg-surface p-3' : 'py-1',
        age.old && 'opacity-60',
      )}
    >
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <View className="flex-row items-center gap-2">
          <WeatherIcon cond={data.current.cond} isDay={data.current.is_day} size={24} decorative />
          <Text className="text-2xl text-ink">{current}</Text>
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm text-ink" numberOfLines={1}>
            {prefs.place.name} · {condLabel(data.current.cond)}
          </Text>
          <Text className="text-xs text-ink-muted" numberOfLines={2}>
            {[
              t('weather.feels', { t: tempLabel(data.current.feels, units) }),
              day &&
                t('weather.minMax', {
                  min: tempLabel(day.tmin, units),
                  max: tempLabel(day.tmax, units),
                }),
              day?.pop != null && t('weather.rainChance', { pop: day.pop }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </View>
      {hours.length > 0 && (
        <View className="flex-row justify-between gap-1">
          {hours.map((h) => (
            <View key={h.time} className="gap-0.5 min-w-10 items-center">
              <Text className="text-xs text-ink-muted">{h.time.slice(11, 13)}h</Text>
              <WeatherIcon cond={h.cond} isDay={h.is_day} />
              <Text className="text-xs text-ink">{tempLabel(h.t, units)}</Text>
              {/* Chance de chuva só quando conta (30% ou mais) */}
              <Text className="text-xs text-ink-muted">
                {h.pop != null && h.pop >= 30 ? `${h.pop}%` : ' '}
              </Text>
            </View>
          ))}
        </View>
      )}
      {age.label && (
        <Text className="text-xs text-ink-muted">{t('weather.updated', { age: age.label })}</Text>
      )}
    </Pressable>
  );
}
