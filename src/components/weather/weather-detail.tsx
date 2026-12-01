import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, Text as RNText, View } from 'react-native';

import { SectionLabel } from '@/components/ui/section-label';
import { Text } from '@/components/ui/text';
import { placeNow, useForecastAge, useMinuteClock } from '@/components/weather/weather-panel';
import { WeatherIcon } from '@/components/weather/weather-icon';
import { cn } from '@/lib/cn';
import { formatDueDate } from '@/lib/parser/dates';
import { useToday } from '@/lib/queries/profile';
import { useForecast, useWeatherPrefs } from '@/lib/queries/weather';
import {
  condLabel,
  dayFor,
  FAR_FROM_DAY,
  mmNumber,
  nextHours,
  placeLabel,
  tempLabel,
  weatherActive,
} from '@/lib/weather';

const OPEN_METEO = 'https://open-meteo.com/';

/**
 * Folha do clima (WX3): 16 dias (do 8º em diante, "previsão distante" e apagado), as próximas 48
 * horas, nascer e pôr do sol e UV máximo de hoje, e o rodapé com a atribuição e a idade.
 */
export function WeatherDetail() {
  const { t } = useTranslation();
  const prefs = useWeatherPrefs();
  const forecast = useForecast();
  const today = useToday();
  const now = useMinuteClock();
  const age = useForecastAge(forecast.data, now);
  if (!weatherActive(prefs) || !prefs.place) return null;
  const data = forecast.data;
  const units = prefs.units;
  const todayDay = data ? dayFor(data, today, today) : null;
  const hours = data ? nextHours(data.hourly, placeNow(prefs.place.tz, now), 48) : [];

  return (
    <View className={cn('gap-5 p-4', age.old && 'opacity-80')}>
      <Text className="text-sm text-ink-muted">{placeLabel(prefs.place)}</Text>
      {!data && (
        <Text className="text-sm text-ink-muted">
          {forecast.isError ? t('weather.unavailable') : t('weather.searching')}
        </Text>
      )}

      {hours.length > 0 && (
        <View className="gap-2">
          <SectionLabel title={t('weather.hours')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-3">
              {hours.map((h) => (
                <View
                  key={h.time}
                  className="gap-0.5 min-w-11 items-center"
                  accessible
                  accessibilityLabel={`${h.time.slice(11, 16)}: ${condLabel(h.cond)}, ${tempLabel(h.t, units)}${
                    h.pop != null ? `, ${t('weather.rainChance', { pop: h.pop })}` : ''
                  }`}
                >
                  <Text className="text-xs text-ink-muted">{h.time.slice(11, 13)}h</Text>
                  <WeatherIcon cond={h.cond} isDay={h.is_day} decorative />
                  <Text className="text-xs text-ink">{tempLabel(h.t, units)}</Text>
                  <Text className="text-xs text-ink-muted">
                    {h.pop != null && h.pop >= 30 ? `${h.pop}%` : ' '}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      {data && data.daily.length > 0 && (
        <View className="gap-1">
          <SectionLabel title={t('weather.days')} />
          {data.daily.map((d, i) => {
            const far = i >= FAR_FROM_DAY;
            const extra = [
              d.pop != null && t('weather.rainChance', { pop: d.pop }),
              d.mm ? t('weather.mm', { mm: mmNumber(d.mm) }) : null,
            ].filter(Boolean);
            return (
              <View
                key={d.date}
                className={cn(
                  'min-h-11 flex-row items-center gap-3 border-b border-line py-1',
                  far && 'opacity-60',
                )}
              >
                <View className="w-28">
                  <Text className="text-sm text-ink">{formatDueDate(d.date, today)}</Text>
                  {far && <Text className="text-xs text-ink-muted">{t('weather.far')}</Text>}
                </View>
                <WeatherIcon cond={d.cond} />
                <Text className="w-24 text-sm text-ink">
                  {tempLabel(d.tmin, units)} / {tempLabel(d.tmax, units)}
                </Text>
                <Text className="flex-1 text-xs text-ink-muted">{extra.join(' · ')}</Text>
              </View>
            );
          })}
        </View>
      )}

      {todayDay && (
        <View className="flex-row flex-wrap gap-x-6 gap-y-2">
          {todayDay.sunrise && (
            <Fact label={t('weather.sunrise')} value={todayDay.sunrise.slice(11, 16)} />
          )}
          {todayDay.sunset && (
            <Fact label={t('weather.sunset')} value={todayDay.sunset.slice(11, 16)} />
          )}
          {todayDay.uv_max != null && (
            <Fact label={t('weather.uv')} value={String(Math.round(todayDay.uv_max))} />
          )}
          {todayDay.wind_max != null && (
            <Fact label={t('weather.wind')} value={`${Math.round(todayDay.wind_max)} km/h`} />
          )}
        </View>
      )}

      {/* Rodapé fixo (WX3, §2): honesto sobre a previsão e com a atribuição do CC-BY 4.0 */}
      <View className="gap-1 border-t border-line pt-3">
        <Text className="text-xs text-ink-muted">
          {t('weather.footer')}{' '}
          <RNText
            accessibilityRole="link"
            className="text-xs text-ink underline"
            onPress={() => void Linking.openURL(OPEN_METEO)}
          >
            {t('weather.source')}
          </RNText>
        </Text>
        <Text className="text-xs text-ink-muted">{t('weather.geonames')}</Text>
        {age.label && (
          <Text className="text-xs text-ink-muted">{t('weather.updated', { age: age.label })}</Text>
        )}
      </View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-xs text-ink-muted">{label}</Text>
      <Text className="text-sm text-ink">{value}</Text>
    </View>
  );
}
