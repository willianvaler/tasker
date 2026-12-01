import { MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { searchCities } from '@/lib/queries/weather';
import { type PlaceResult, placeLabel } from '@/lib/weather';

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; results: PlaceResult[] }
  | { kind: 'failed' };

/**
 * Busca de cidade pelo nome (WX2): a partir de 2 letras, espera 300 ms de digitação, lista
 * "Pelotas, Rio Grande do Sul, Brasil". Sem GPS e sem permissão de localização (V18-3).
 */
export function CityPicker({ onPick }: { onPick: (place: PlaceResult) => void }) {
  const { t, i18n } = useTranslation();
  const [q, setQ] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      setState({ kind: 'loading' });
      searchCities(text, i18n.language)
        .then((results) => live && setState({ kind: 'done', results }))
        .catch(() => live && setState({ kind: 'failed' }));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, i18n.language]);
  // Menos de 2 letras: nada (a última busca não fica na tela)
  const view: State = q.trim().length < 2 ? { kind: 'idle' } : state;

  return (
    <View className="gap-2">
      <Input
        value={q}
        onChangeText={setQ}
        placeholder={t('weather.cityPlaceholder')}
        accessibilityLabel={t('weather.city')}
        autoFocus
        autoCorrect={false}
        autoCapitalize="words"
      />
      {view.kind === 'loading' && (
        <Text className="text-sm text-ink-muted">{t('weather.searching')}</Text>
      )}
      {view.kind === 'failed' && (
        <Text className="text-sm text-ink-muted">{t('weather.searchFailed')}</Text>
      )}
      {view.kind === 'done' && view.results.length === 0 && (
        <Text className="text-sm text-ink-muted">{t('weather.noResults')}</Text>
      )}
      {view.kind === 'done' &&
        view.results.map((r) => (
          <Pressable
            key={`${r.lat},${r.lon},${r.name}`}
            accessibilityRole="button"
            onPress={() => onPick(r)}
            className="min-h-11 flex-row items-center gap-2 rounded px-2 hover:bg-wash active:bg-wash md:min-h-9"
          >
            <Icon icon={MapPin} tone="ink-muted" />
            <Text className="flex-1 text-base text-ink">{placeLabel(r)}</Text>
          </Pressable>
        ))}
    </View>
  );
}
