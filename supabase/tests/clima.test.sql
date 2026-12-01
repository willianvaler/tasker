-- ESCOPO_V18 (WX1): cache e uso do clima só do servidor; a guarda de orçamento respeita o teto.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'pessoa@teste.local');

-- Começa vazio (o banco local pode ter previsões de verdade; tudo volta no rollback)
delete from public.weather_cache;
delete from public.weather_usage;

-- Como servidor (a função usa a chave de serviço)
insert into public.weather_cache (provider, grid_lat, grid_lon, tz, payload, fetched_at)
  values ('fake', -31.8, -52.3, 'America/Sao_Paulo', '{"daily": []}', now());

-- Pessoa logada: não vê nem grava nada
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok($$ select count(*) from public.weather_cache $$, '42501', null,
  'logado não lê o cache');
select throws_ok($$ insert into public.weather_cache (provider, grid_lat, grid_lon, tz, payload, fetched_at)
  values ('fake', 0, 0, 'UTC', '{}', now()) $$, '42501', null, 'logado não grava no cache');
select throws_ok($$ select count(*) from public.weather_usage $$, '42501', null,
  'logado não lê o uso');
select throws_ok($$ select public.weather_budget_take(8000, 4000) $$, '42501', null,
  'logado não reserva orçamento');
select throws_ok($$ select public.weather_cleanup() $$, '42501', null,
  'logado não chama a limpeza');
reset role;

-- Anônimo: também nada
set local role anon;
select throws_ok($$ select count(*) from public.weather_cache $$, '42501', null,
  'anônimo não lê o cache');
select throws_ok($$ select public.weather_budget_take(8000, 4000) $$, '42501', null,
  'anônimo não reserva orçamento');
reset role;

-- Guarda de orçamento (como a função, pelo service_role)
set local role service_role;
select ok(public.weather_budget_take(3, 2), '1ª chamada da hora cabe');
select ok(public.weather_budget_take(3, 2), '2ª chamada da hora cabe');
select ok(not public.weather_budget_take(3, 2), 'a 3ª passa do teto da hora');
reset role;
-- Uma hora mais cedo no mesmo dia já gastou: o teto do dia vale (se for a primeira hora do dia,
-- a hora anterior é de ontem e não conta, então o caso usa a hora atual de novo)
update public.weather_usage set calls = 1 where hour = date_trunc('hour', now());
insert into public.weather_usage (hour, calls)
  select date_trunc('day', now()), 2 where date_trunc('day', now()) <> date_trunc('hour', now());
update public.weather_usage set calls = 3 where hour = date_trunc('hour', now())
  and date_trunc('day', now()) = date_trunc('hour', now());
set local role service_role;
select ok(not public.weather_budget_take(3, 2), 'a soma do dia no teto barra mesmo com a hora livre');
reset role;

-- Limpeza: some o que tem mais de 2 dias
update public.weather_cache set fetched_at = now() - interval '3 days';
select public.weather_cleanup();
select is((select count(*)::integer from public.weather_cache), 0, 'limpeza apaga a previsão velha');

select * from finish();
rollback;
