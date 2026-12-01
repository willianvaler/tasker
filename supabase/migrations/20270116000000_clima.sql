-- ESCOPO_V18 WX1 (D393): clima pelo Open-Meteo. Só a Edge Function `weather` (chave de serviço)
-- lê e grava aqui: o app nunca vê estas tabelas nem fala com o provedor.
--
-- weather_cache: a última previsão normalizada de cada grade de 0,1° (V18-4), válida por 2 h
--   (a conta da validade é da função). Nada da pessoa: só a grade e o fuso.
-- weather_usage: chamadas ao provedor por hora, para a guarda de 8 mil por dia e 4 mil por hora
--   (V18-5), reservadas por `weather_budget_take`.

create table public.weather_cache (
  provider text not null check (char_length(provider) between 1 and 40),
  grid_lat numeric(4, 1) not null check (grid_lat between -90 and 90),
  grid_lon numeric(4, 1) not null check (grid_lon between -180 and 180),
  tz text not null check (char_length(tz) between 1 and 64),
  payload jsonb not null,
  fetched_at timestamptz not null,
  primary key (provider, grid_lat, grid_lon, tz)
);
alter table public.weather_cache enable row level security;
revoke all on public.weather_cache from anon, authenticated;

create table public.weather_usage (
  hour timestamptz primary key,
  calls integer not null default 0 check (calls >= 0)
);
alter table public.weather_usage enable row level security;
revoke all on public.weather_usage from anon, authenticated;

-- Reserva uma chamada ao provedor se couber no teto do dia (UTC) e da hora. Atômica: duas funções
-- ao mesmo tempo não passam juntas do teto.
create function public.weather_budget_take(p_per_day integer, p_per_hour integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_day integer;
  v_now integer;
begin
  perform pg_advisory_xact_lock(hashtext('questlist.weather_budget'));
  select coalesce(sum(calls), 0) into v_day
    from public.weather_usage
    where hour >= date_trunc('day', now());
  select coalesce(calls, 0) into v_now from public.weather_usage where hour = v_hour;
  if v_day >= p_per_day or coalesce(v_now, 0) >= p_per_hour then
    return false;
  end if;
  insert into public.weather_usage (hour, calls) values (v_hour, 1)
    on conflict (hour) do update set calls = public.weather_usage.calls + 1;
  return true;
end;
$$;
revoke execute on function public.weather_budget_take(integer, integer) from public, anon, authenticated;
grant execute on function public.weather_budget_take(integer, integer) to service_role;

-- Limpeza diária: previsão com mais de 2 dias e contagem com mais de 3 dias
create function public.weather_cleanup()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.weather_cache where fetched_at < now() - interval '2 days';
  delete from public.weather_usage where hour < now() - interval '3 days';
$$;
revoke execute on function public.weather_cleanup() from public, anon, authenticated;

select cron.schedule('clima-limpeza', '17 4 * * *', 'select public.weather_cleanup()');
