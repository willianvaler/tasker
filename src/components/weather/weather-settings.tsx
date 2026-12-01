import { router } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { ToggleRow } from '@/components/ui/toggle-row';
import { useUpdateWeatherPrefs, useWeatherPrefs } from '@/lib/queries/weather';
import { placeLabel } from '@/lib/weather';
import { useIsOnline } from '@/providers/online';

/** Configurações → Recursos → Clima (WX2): ligar, cidade, unidade e onde mostrar. */
export function WeatherSettings() {
  const { t } = useTranslation();
  const online = useIsOnline();
  const prefs = useWeatherPrefs();
  const update = useUpdateWeatherPrefs();
  const disabled = !online || update.isPending;

  return (
    <View className="gap-3">
      <ToggleRow
        title={t('weather.enable')}
        hint={t('weather.enableHint')}
        value={prefs.enabled}
        disabled={disabled}
        onChange={(value) => {
          // Sem cidade, ligar é escolher a cidade (o clima só aparece com ela, V18-10)
          if (value && !prefs.place) router.push('/clima?cidade=1');
          else update.mutate({ enabled: value });
        }}
      />
      {prefs.place && (
        <View className="gap-3 pl-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-sm text-ink">
              {t('weather.city')}: {placeLabel(prefs.place)}
            </Text>
            <Button
              variant="ghost"
              icon={MapPin}
              label={t('weather.changeCity')}
              disabled={!online}
              onPress={() => router.push('/clima?cidade=1')}
            />
          </View>
          {prefs.enabled && (
            <>
              <View className="flex-row items-center gap-2" accessibilityRole="radiogroup">
                <Text className="text-sm text-ink-muted">{t('weather.units')}</Text>
                {(['c', 'f'] as const).map((u) => (
                  <Chip
                    key={u}
                    role="radio"
                    label={u === 'c' ? '°C' : '°F'}
                    selected={prefs.units === u}
                    disabled={disabled}
                    onPress={() => update.mutate({ units: u })}
                  />
                ))}
              </View>
              <ToggleRow
                title={t('weather.showOnTasks')}
                hint={t('weather.showOnTasksHint')}
                value={prefs.showOnTasks}
                disabled={disabled}
                onChange={(value) => update.mutate({ showOnTasks: value })}
              />
            </>
          )}
        </View>
      )}
    </View>
  );
}
