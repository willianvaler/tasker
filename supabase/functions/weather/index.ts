// Edge Function "weather" (ESCOPO_V18, WX1, D393): previsão do tempo e busca de cidade para o app.
// Chamada com o login da pessoa: { action: 'search', q, language } ou { action: 'forecast', lat, lon, tz }.
// A regra (validação, grade de 0,1°, cache de 2 h, orçamento, formato normalizado) está em
// `_shared/weather` (puro, testado no Jest); aqui ficam só o login, o banco e a rede.
//
// Provedor por WEATHER_PROVIDER em supabase/functions/.env (fora do git): `open-meteo` (padrão) ou
// `fake` (previsão fixa, desenvolvimento e E2E). O log nunca leva coordenadas nem o termo da busca.
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  type Forecast,
  fakeProvider,
  handleWeather,
  LIMITS,
  openMeteo,
  type Place,
  type WeatherStore,
} from '../_shared/weather/index.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

const provider =
  Deno.env.get('WEATHER_PROVIDER') === 'fake' ? fakeProvider() : openMeteo((url, init) => fetch(url, init));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const service = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: auth } = await service.auth.getUser(token);
  if (!auth?.user) return json({ error: 'auth' }, 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'body' }, 400);
  }

  const key = (name: string, place: Place) => ({
    provider: name,
    grid_lat: place.lat,
    grid_lon: place.lon,
    tz: place.tz,
  });
  const store: WeatherStore = {
    async getCache(name, place) {
      const { data } = await service
        .from('weather_cache')
        .select('payload')
        .match(key(name, place))
        .maybeSingle();
      return (data?.payload as Forecast | undefined) ?? null;
    },
    async putCache(name, place, forecast) {
      const { error } = await service
        .from('weather_cache')
        .upsert({ ...key(name, place), payload: forecast, fetched_at: forecast.fetched_at });
      if (error) console.error('weather: cache', error.code);
    },
    async takeBudget() {
      const { data, error } = await service.rpc('weather_budget_take', {
        p_per_day: LIMITS.perDay,
        p_per_hour: LIMITS.perHour,
      });
      if (error) console.error('weather: orçamento', error.code);
      return data === true;
    },
  };

  const reply = await handleWeather(body, provider, store, new Date());
  if (reply.status >= 500) console.error('weather: resposta', reply.status, provider.name);
  return json(reply.body, reply.status);
});
