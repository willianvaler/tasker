# Testes manuais do V18 (clima)

O que só se confere à mão, no aparelho ou ao longo de dias. O automático está em `src/lib/__tests__/weather*.test.ts`, `scripts/supabase-gate.test.mjs`, `supabase/tests/clima.test.sql` e `e2e/clima.spec.ts`.

## 1. Comparação de 7 dias (WX0, item 6) — dono

Durante **7 dias seguidos**, na **sua cidade**, compare o Questlist com o app de clima que você já usa (Climatempo, AccuWeather ou outro).

| Dia | Questlist: mín/máx, chance de chuva (hoje e amanhã) | Outro app: o mesmo | Choveu de fato? | Serviu? |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |

Critério: você diz se serve. Se não servir (em especial, se as pancadas de chuva de verão não aparecerem a tempo de mudar um plano), reabra o V18-1: a interface `WeatherProvider` troca o provedor sem mexer no app.

## 2. Sem internet

1. Com a cidade escolhida, abra a Hoje com internet e espere o painel aparecer.
2. Ponha o celular em **modo avião** e feche o app de vez.
3. Abra de novo: o painel mostra a **última previsão**, apagada, com "atualizado há …". **Nenhum erro vermelho.**
4. Toque no painel: a folha abre com a mesma previsão e a idade no rodapé.

## 3. Atribuição

Na folha do clima, o rodapé diz "Previsão automática, pode mudar. Dados: Open-Meteo.com"; tocar em "Dados: Open-Meteo.com" abre o site. A busca de cidade e a folha citam o GeoNames.

## 4. Produção (antes de promover)

- `supabase/functions/.env` do servidor **sem** `WEATHER_PROVIDER=fake` (vazio vale Open-Meteo).
- Depois do deploy: escolher a cidade e ver a previsão real; no banco, `select sum(calls) from public.weather_usage where hour >= date_trunc('day', now());` mostra as chamadas do dia.
- Todo mundo aceita os termos de novo (a `LEGAL_VERSION` subiu).
