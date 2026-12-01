import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudRainWind,
  CloudSun,
  type LucideIcon,
  Moon,
  Snowflake,
  Sun,
} from 'lucide-react-native';

import { Icon } from '@/components/ui/icon';
import type { ColorToken } from '@/lib/tokens';
import { type Cond, condLabel } from '@/lib/weather';

// Ícone de cada uma das 10 condições (§3 do ESCOPO_V18); de noite, lua no lugar do sol
const DAY: Record<Cond, LucideIcon> = {
  clear: Sun,
  mostly_clear: Sun,
  partly_cloudy: CloudSun,
  overcast: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  heavy_rain: CloudRainWind,
  thunder: CloudLightning,
  snow: Snowflake,
};
const NIGHT: Partial<Record<Cond, LucideIcon>> = {
  clear: Moon,
  mostly_clear: Moon,
  partly_cloudy: CloudMoon,
};

/** Ícone da condição, sempre com o nome dela para o leitor de tela (a cor não carrega sentido). */
export function WeatherIcon({
  cond,
  isDay = true,
  size = 16,
  tone = 'ink',
  decorative,
}: {
  cond: Cond;
  isDay?: boolean;
  size?: 16 | 20 | 24;
  tone?: ColorToken;
  /** O texto já está ao lado: o ícone não repete para o leitor de tela */
  decorative?: boolean;
}) {
  const glyph = (!isDay && NIGHT[cond]) || DAY[cond];
  return (
    <Icon icon={glyph} size={size} tone={tone} label={decorative ? undefined : condLabel(cond)} />
  );
}
