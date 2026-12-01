import { Umbrella } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { WeatherIcon } from '@/components/weather/weather-icon';
import { cn } from '@/lib/cn';
import { addDays, formatDueDate } from '@/lib/parser/dates';
import { parseQuickInput } from '@/lib/parser/quick';
import { useToday } from '@/lib/queries/profile';
import { useForecast, useWeatherForDate, useWeatherPrefs } from '@/lib/queries/weather';
import {
  condLabel,
  dayFor,
  type DayForecast,
  isOutdoor,
  rainLikely,
  showOnRow,
  tempLabel,
  weatherActive,
  type WeatherUnits,
} from '@/lib/weather';

// Previsão ao planejar (ESCOPO_V18, WX4): o selo de um dia e os lugares onde ele aparece. Fora do
// alcance (passado ou além do 16º dia) ou sem cidade escolhida: nada, sem aviso.

/**
 * Selo: ícone, mín/máx e chance de chuva. `outdoor` com chuva provável (60% ou chuva forte e
 * trovoada, V18-6) fica destacado com "chuva provável", em tom neutro: não é atraso nem problema.
 */
export function WeatherBadge({
  day,
  units,
  outdoor,
}: {
  day: DayForecast;
  units: WeatherUnits;
  outdoor?: boolean;
}) {
  const { t } = useTranslation();
  const rain = !!outdoor && rainLikely(day);
  const label = [
    t('weather.badgeLabel', {
      cond: condLabel(day.cond),
      min: tempLabel(day.tmin, units),
      max: tempLabel(day.tmax, units),
      pop: day.pop ?? 0,
    }),
    rain && t('weather.rainLikely'),
    day.far && t('weather.far'),
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <View
      accessible
      accessibilityLabel={label}
      className={cn(
        'flex-row items-center gap-1',
        rain && 'px-1.5 rounded border border-line bg-wash',
        day.far && 'opacity-60',
      )}
    >
      <WeatherIcon cond={day.cond} decorative />
      <Text className="font-mono text-xs text-ink-muted">
        {tempLabel(day.tmin, units)}/{tempLabel(day.tmax, units)}
        {day.pop != null && day.pop > 0 ? ` ${day.pop}%` : ''}
      </Text>
      {rain && (
        <>
          <Icon icon={Umbrella} size={16} tone="ink" />
          <Text className="text-xs text-ink">{t('weather.rainLikely')}</Text>
        </>
      )}
    </View>
  );
}

/** Previsão de uma data (seletor, captura): nada sem cidade ou fora do alcance. */
export function DateWeather({ date, outdoor }: { date: string | null; outdoor?: boolean }) {
  const prefs = useWeatherPrefs();
  const day = useWeatherForDate(date);
  if (!weatherActive(prefs) || !day) return null;
  return <WeatherBadge day={day} units={prefs.units} outdoor={outdoor} />;
}

/**
 * Selo na linha da tarefa (`TaskMeta`): `row` segue a regra do escopo (ao ar livre, ou todas pela
 * preferência; aberta; nos próximos 7 dias); `always` mostra sempre que houver previsão (prévia do lote).
 */
export function TaskWeather({
  task,
  mode,
}: {
  task: { due_date?: string | null; status?: string | null; meta?: unknown };
  mode: 'row' | 'always';
}) {
  const prefs = useWeatherPrefs();
  const today = useToday();
  const forecast = useForecast();
  if (!weatherActive(prefs)) return null;
  if (mode === 'row' && !showOnRow(task, today, prefs)) return null;
  const day = dayFor(forecast.data, task.due_date, today);
  if (!day) return null;
  return <WeatherBadge day={day} units={prefs.units} outdoor={isOutdoor(task.meta)} />;
}

/**
 * Os próximos 7 dias com a previsão, para escolher a data no painel da tarefa: cada dia mostra o
 * ícone, mín/máx e a chance de chuva, e tocar escolhe.
 */
export function WeatherDayStrip({
  value,
  outdoor,
  disabled,
  onPick,
}: {
  value: string | null;
  outdoor?: boolean;
  disabled?: boolean;
  onPick: (date: string) => void;
}) {
  const { t } = useTranslation();
  const prefs = useWeatherPrefs();
  const forecast = useForecast();
  const today = useToday();
  if (!weatherActive(prefs) || !forecast.data) return null;
  const days = Array.from({ length: 7 }, (_, i) =>
    dayFor(forecast.data, addDays(today, i), today),
  ).filter((d): d is DayForecast => !!d);
  if (!days.length) return null;
  return (
    <View className="gap-1" role="group" aria-label={t('weather.forecastFor')}>
      <Text className="text-xs text-ink-muted">{t('weather.forecastFor')}</Text>
      <View className="flex-row flex-wrap gap-1">
        {days.map((d) => {
          const selected = value === d.date;
          const rain = !!outdoor && rainLikely(d);
          return (
            <Pressable
              key={d.date}
              accessibilityRole="button"
              aria-selected={selected}
              aria-disabled={disabled}
              disabled={disabled}
              accessibilityLabel={`${formatDueDate(d.date, today)}: ${t('weather.badgeLabel', {
                cond: condLabel(d.cond),
                min: tempLabel(d.tmin, prefs.units),
                max: tempLabel(d.tmax, prefs.units),
                pop: d.pop ?? 0,
              })}${rain ? `. ${t('weather.rainLikely')}` : ''}`}
              onPress={() => onPick(d.date)}
              className={cn(
                'gap-0.5 min-h-11 min-w-16 items-center rounded px-2 py-1 md:min-h-9',
                selected ? 'bg-accent-soft' : 'bg-wash hover:bg-line',
                disabled && 'opacity-40',
              )}
            >
              <Text className="text-xs text-ink">{formatDueDate(d.date, today)}</Text>
              <View className="flex-row items-center gap-1">
                <WeatherIcon cond={d.cond} decorative />
                {rain && <Icon icon={Umbrella} size={16} tone="ink" />}
              </View>
              <Text className="font-mono text-xs text-ink-muted">
                {tempLabel(d.tmin, prefs.units)}/{tempLabel(d.tmax, prefs.units)}
              </Text>
              <Text className="font-mono text-xs text-ink-muted">
                {d.pop != null ? `${d.pop}%` : ' '}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Captura rápida: "amanhã", "sexta"… no texto já mostram a previsão daquele dia. */
export function QuickAddWeather({ text }: { text: string }) {
  const today = useToday();
  const prefs = useWeatherPrefs();
  const forecast = useForecast();
  if (!weatherActive(prefs) || !text.trim()) return null;
  const date = parseQuickInput(text, { today }).dueDate;
  const day = dayFor(forecast.data, date, today);
  if (!date || !day) return null;
  return (
    <View className="flex-row items-center gap-2 pt-1">
      <Text className="text-xs text-ink-muted">{formatDueDate(date, today)}</Text>
      <WeatherBadge day={day} units={prefs.units} />
    </View>
  );
}
