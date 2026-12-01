-- ESCOPO_V18 WX5 (D398): a política de privacidade passa a citar o clima (cidade escolhida,
-- arredondada, e o Open-Meteo como terceiro). Todo mundo aceita de novo (D213).
create or replace function public.legal_version()
returns text
language sql immutable set search_path = ''
as $$ select '2026-12-01' $$;
