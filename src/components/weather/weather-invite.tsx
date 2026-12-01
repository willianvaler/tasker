import { router } from 'expo-router';
import { CloudSun } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useProfile } from '@/lib/queries/profile';
import { useUpdateWeatherPrefs, useWeatherPrefs } from '@/lib/queries/weather';
import { useIsOnline } from '@/providers/online';

/**
 * Convite único na Hoje (WX2): "Ver o tempo aqui?". Some ao escolher a cidade ou, com "Agora
 * não", para sempre (`ui_prefs.weather.dismissed`). Sem lembrete depois (V18-9).
 */
export function WeatherInvite() {
  const { t } = useTranslation();
  const online = useIsOnline();
  const profile = useProfile();
  const prefs = useWeatherPrefs();
  const update = useUpdateWeatherPrefs();
  // Só com o perfil carregado (senão piscaria para quem já escolheu) e com conexão (a busca pede)
  if (!profile.data || !online || prefs.place || prefs.dismissed) return null;
  return (
    <View
      role="group"
      aria-label={t('weather.inviteTitle')}
      className="gap-2 rounded border border-line bg-surface p-3"
    >
      <View className="flex-row items-center gap-2">
        <Icon icon={CloudSun} tone="ink-muted" />
        <Text className="flex-1 text-sm font-semibold text-ink">{t('weather.inviteTitle')}</Text>
      </View>
      <Text className="text-sm text-ink-muted">{t('weather.inviteBody')}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('weather.chooseCity')} onPress={() => router.push('/clima?cidade=1')} />
        <Button
          variant="ghost"
          label={t('weather.inviteDismiss')}
          disabled={update.isPending}
          onPress={() => update.mutate({ dismissed: true })}
        />
      </View>
    </View>
  );
}
