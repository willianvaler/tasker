import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconButton } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { CityPicker } from '@/components/weather/city-picker';
import { WeatherDetail } from '@/components/weather/weather-detail';
import { useUpdateWeatherPrefs, useWeatherPrefs } from '@/lib/queries/weather';
import { placeFromResult } from '@/lib/weather';

// Clima (ESCOPO_V18): abre por cima, como o painel da tarefa. A previsão (WX3); com `?cidade=1`
// (ou sem cidade escolhida), a busca de cidade (WX2).

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function WeatherScreen() {
  const { t } = useTranslation();
  const { cidade } = useLocalSearchParams<{ cidade?: string }>();
  const prefs = useWeatherPrefs();
  const update = useUpdateWeatherPrefs();
  const picking = cidade === '1' || !prefs.place;

  return (
    <Sheet
      onClose={close}
      header={
        <View className="min-h-12 flex-row items-center gap-2 border-b border-line pl-4 pr-2">
          <Text className="flex-1 font-mono text-xs uppercase text-ink-muted">
            {picking ? t('weather.chooseCity') : t('weather.title')}
          </Text>
          <IconButton icon={X} label={t('common.close')} onPress={close} />
        </View>
      }
    >
      {picking && (
        <View className="gap-3 p-4">
          <CityPicker
            onPick={(r) => {
              update.mutate({ enabled: true, place: placeFromResult(r) });
              close();
            }}
          />
          <Text className="text-xs text-ink-muted">{t('weather.geonames')}</Text>
        </View>
      )}
      {!picking && <WeatherDetail />}
    </Sheet>
  );
}
