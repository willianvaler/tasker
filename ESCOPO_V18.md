# ESCOPO V18 — Clima: painel na Hoje e previsão ao planejar tarefas

> Instruções para o Claude Code. Leia `CLAUDE.md`, `AGENTS.md`, o `ESCOPO_V9` §2 (a Edge Function `read-photo` é o molde de função com chave e limite), o `ESCOPO_V15` §1.3 (campos sensíveis bloqueados: `saude.*`, `local.*`, `camera.*`, `dispositivo.*`) e os `docs/DECISIONS.md` D212 (CORS e CSP), D219 (leitura de foto), D175 (portão do `/supabase`). Em conflito, **este escopo vence** nos pontos do §0.
>
> **Pedido do dono (01/12/2026):** (1) um painel de previsão do tempo; (2) ao **planejar** uma tarefa ou atividade, ver a previsão do dia escolhido. O dono pediu Climatempo e/ou AccuWeather; depois da pesquisa decidiu: **"vamos de Open-Meteo por enquanto"** (V18-1).
>
> Base verificada no repositório em `406e13a` (HEAD de 27/11/2026) e nas páginas do Open-Meteo de 01/12/2026. O que só se confirma rodando está marcado **(a confirmar em WX0)**. Não existe nada de clima no repositório hoje (busca nos escopos, nas decisões e no código: zero ocorrências).

**Convenção (padrão):** decisão tomada sem o dono. Todas voltam na tabela do §8. O que o dono decidiu em conversa está marcado **(dono)**.

---

## 0. O que já existe e o que este escopo muda

| Tema | Situação no repositório | Consequência |
|---|---|---|
| A tarefa tem **`due_date`** (data), `due_time` (hora, opcional), `start_date` e `meta` (JSON, já com grant de insert e update) | migrações `…fase1_tarefas`, `…horario_lembretes` | A previsão se liga à **data da tarefa**. **Nenhuma coluna nova em `tasks`** |
| O perfil tem **`timezone`** (padrão `America/Sao_Paulo`) mas **nenhum lugar** (cidade, latitude, longitude) | `profiles`; busca por `latitude` nas migrações: zero | O lugar é novo. Guardar em `ui_prefs.weather` (sem migração de perfil) |
| Tela **Hoje** (`(tabs)/index.tsx`): cabeçalho, `ReviewPrompt`, `NextActionCard`, `TodayWorkout`, `MyDaySection`; em tela larga, `HeroPanel` na coluna da direita | `src/app/(app)/(tabs)/index.tsx` | O painel entra aqui, sem tela nova |
| Tela **Planejar** com seções "Próximos 7 dias" e "Caixa de entrada, sem data" | `(tabs)/planejar.tsx` | Mostrar a previsão por dia **se** houver cabeçalho por dia (a confirmar em WX4); senão, só no seletor de data |
| Edge Functions `read-photo`, `send-email`, `push`, `automation-run`. O portão do `/supabase` é **lista de permissão**: hoje só libera **`/functions/v1/read-photo`** (`FUNCTIONS` em `scripts/supabase-gate.mjs`) | `supabase/functions/`, `scripts/supabase-gate.mjs` | A função nova **precisa entrar nessa lista**. O `read-photo` também tem o modo `PHOTO_READER=fake` para E2E: **copiar o padrão** (`WEATHER_PROVIDER=fake`) |
| Limitadores por IP em memória no `scripts/serve.mjs` (`BOOKING_WRITES`, `AUTOMATION_LINK`) | D311, D362 | Acrescentar um limitador `WEATHER` |
| Portão com furo de codificação de URL (S2) e CSP ainda em **Report-Only** (S3) | avaliação de 27/11 | Conferir se o S2 já foi corrigido antes de registrar a rota; **não** abrir uma rota nova sobre portão que ainda compara URL crua |
| `lucide-react-native` (ícones) | `package.json` | Usar para os ícones de clima. Sem pacote novo |
| Política de privacidade com `LEGAL_VERSION` e teste que confere | `src/content/legal`, `legal.test.ts` | Lugar passa a ser dado pessoal: atualizar o texto e subir a versão |
| Localização do aparelho (GPS, geofence, `local.*`) | V15 CT0 a CT3, **não começado** | **Fora do V18.** Aqui o lugar é uma **cidade escolhida à mão** |
| Bem-estar, Zen | V10, V17 | Sem relação. Não misturar |

---

## 1. Princípios e anti-goals

1. **Informativo e honesto.** É uma previsão automática de modelo, que pode errar. Texto neutro, sem prometer precisão e **sem imitar alerta oficial** (nada de "alerta de tempestade" que pareça da Defesa Civil).
2. **Sem GPS e sem permissão de localização** neste escopo. A pessoa escolhe a cidade pelo nome.
3. **Mínimo de dado pessoal.** O servidor guarda **só uma grade arredondada** (0,1°, cerca de 11 km). Isso basta: os modelos globais têm grade de 9 a 25 km, então a precisão perdida é nenhuma.
4. **O app nunca chama o provedor direto.** Quem chama é o servidor, por uma interface de provedor trocável (`WeatherProvider`). Trocar de provedor **não pode** mexer no app.
5. **Funciona sem internet** mostrando a última previsão, **sempre com a idade dela** ("atualizado há 3 h").
6. **Sem ruído:** o painel só aparece depois que a pessoa escolhe a cidade; **sem push de clima por padrão**; o convite para escolher a cidade aparece **uma vez** e some.
7. **Respeitar os termos do provedor** (§2): atribuição visível, limites de uso e **portão antes de cobrar** (V18-2).
8. **Sem anúncios e sem rastreio.**

---

## 2. O provedor: Open-Meteo (dono)

Verificado nos termos e na documentação do Open-Meteo (01/12/2026):

| Fato | Consequência no escopo |
|---|---|
| Sem chave nem cadastro; **uso gratuito só não comercial**: menos de 10 mil chamadas por dia, 5 mil por hora, 600 por minuto e **300 mil por mês** | O servidor tem **guarda de orçamento** (WX1) e **cache** |
| **Comercial** (inclui "apps com assinatura ou anúncios") exige plano pago, com parâmetro `apikey` e servidor com prefixo `customer-` | **Portão V18-2:** antes de o Tasker cobrar plano (`ESCOPO_V4` T1 e T2) ou exibir anúncio, trocar para o plano comercial ou outro provedor. A interface `WeatherProvider` existe para isso |
| Dados sob **CC-BY 4.0**; a Geocoding API usa dados do **GeoNames** | **Atribuição visível** no painel e na Ajuda ("Dados: Open-Meteo.com"; busca de cidade: GeoNames) |
| O limite é **por IP e por aplicação**; o servidor caseiro tem um IP só | Todas as pessoas dividem o mesmo teto. Daí o cache e o arredondamento |
| O Open-Meteo guarda logs do servidor, **com coordenadas**, por 90 dias, sem ligar a identidades | A política de privacidade diz isso. O pedido sai do **servidor**, não do aparelho: o provedor vê o IP do servidor e a grade, nunca a pessoa |
| **Brasil não tem modelo regional:** o `best_match` usa só os modelos **globais** (ICON, GFS, ECMWF IFS). A **probabilidade de chuva** vem de conjuntos de simulações com grade de cerca de 27 km | Pancada local de verão pode **não aparecer**. Por isso: rótulo honesto na interface e **comparação em WX0** com o app que o dono já usa. Se o resultado incomodar, o V18-1 é revisto (a interface permite) |
| Até **16 dias** de previsão; o `weather_code` diário é **"a condição mais severa do dia"** | Mostrar a chance de chuva e os milímetros **junto** do ícone. Do 8º dia em diante, marcar como **"previsão distante"** |

**Chamadas (a validar em WX0):**

- Previsão: `GET https://api.open-meteo.com/v1/forecast` com `latitude`, `longitude`, `timezone=<fuso do lugar>`, `forecast_days=16`, `daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max,sunrise,sunset`, `hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day` (próximas 48 h) e `current=temperature_2m,apparent_temperature,weather_code,is_day,precipitation`. Unidades padrão (°C, km/h, mm). **Confirmar** se `forecast_days` e `forecast_hours` combinam; senão, cortar as 48 h no servidor.
- Busca de cidade: `GET https://geocoding-api.open-meteo.com/v1/search?name=<texto>&count=8&language=<idioma>` (resposta com `name`, `admin1`, `country`, `country_code`, `latitude`, `longitude`, `timezone`; **mínimo de 2 letras**; a busca é por prefixo, sem acento nem caixa).

---

## 3. Modelo normalizado (o que o app enxerga)

O servidor devolve **sempre este formato**, seja qual for o provedor. O app **nunca** vê campo do Open-Meteo.

```json
{
  "provider": "open-meteo",
  "fetched_at": "2026-12-01T17:00:00Z",
  "place": { "lat": -30.0, "lon": -51.2, "tz": "America/Sao_Paulo" },
  "current": { "t": 26, "feels": 28, "cond": "partly_cloudy", "is_day": true, "mm": 0 },
  "hourly": [ { "time": "2026-12-01T18:00", "t": 25, "pop": 10, "mm": 0, "cond": "partly_cloudy", "is_day": true } ],
  "daily": [ { "date": "2026-12-01", "cond": "rain", "tmin": 19, "tmax": 29, "pop": 70, "mm": 6.2,
               "wind_max": 24, "uv_max": 9, "sunrise": "2026-12-01T05:30", "sunset": "2026-12-01T19:20" } ]
}
```

- `pop` = **chance de chuva em %** (no diário, o **máximo** de uma hora do dia, não "70% do dia vai chover"); `mm` = milímetros; temperaturas em °C (o app converte para °F se a pessoa escolher).
- **`cond`** tem **10 valores**, mapeados dos códigos WMO **num lugar só** (`_shared/weather/conditions.ts`, com teste):

| `cond` | Códigos WMO | Ícone (lucide) |
|---|---|---|
| `clear` | 0 | `Sun` / `Moon` (noite) |
| `mostly_clear` | 1 | `Sun` / `Moon` |
| `partly_cloudy` | 2 | `CloudSun` / `CloudMoon` |
| `overcast` | 3 | `Cloud` |
| `fog` | 45, 48 | `CloudFog` |
| `drizzle` | 51, 53, 55, 56, 57 | `CloudDrizzle` |
| `rain` | 61, 63, 66, 80, 81 | `CloudRain` |
| `heavy_rain` | 65, 67, 82 | `CloudRainWind` |
| `thunder` | 95, 96, 97, 99 | `CloudLightning` |
| `snow` | 71, 73, 75, 77, 85, 86 | `Snowflake` |

Código desconhecido cai em `overcast` e **não derruba** nada. Nomes de cada condição nos 3 idiomas (pt-BR, en, es).

---

## WX0 — Spike do provedor e do cache (até meio dia, **sem tela**)

Registrar em `docs/SPIKE_CLIMA.md` + uma decisão no `DECISIONS.md`:

1. **Pedido real** ao Open-Meteo **a partir do servidor caseiro** (rede e tempo de resposta), com os parâmetros do §2. Confirmar se `forecast_days` e `forecast_hours` combinam. Guardar um exemplo de resposta como fixture de teste.
2. **Conta de volume:** `lugares distintos × 12 consultas por dia (cache de 2 h)` precisa caber **abaixo de 8 mil por dia**. Anotar até quantos lugares isso aguenta (cerca de 660) e o que acontece depois (ver "guarda" no WX1).
3. **Cache no aparelho:** qual mecanismo o app já usa para guardar algo local sem passar pelo banco (tabela local do PowerSync, armazenamento do Expo ou outro) e qual cobre **web e celular**. Escolher o que já existe, **sem dependência nova**.
4. **Portão:** conferir se o S2 (URL crua) já foi corrigido em `supabase-gate.mjs`; registrar a rota nova da forma que o portão normaliza.
5. **`tasks.meta`:** conferir como o app lê e grava `meta` hoje (há outras chaves? há tipo `zod`?), porque o WX4 grava `outdoor` ali **preservando as outras chaves**.
6. **Comparação de qualidade (em paralelo, não bloqueia):** durante **7 dias**, o dono compara a previsão do Tasker com o app de clima que ele já usa, na **cidade dele**. Critério: ele diz se serve. Se não servir, abrir a revisão do V18-1.

**Aceite:** documento com resposta por item, número medido e decisão. Os itens 1 a 5 fecham o spike; o 6 fica registrado como pendência do dono.

---

## WX1 — Servidor: função, cache e guarda

**Edge Function `weather`** (`supabase/functions/weather/`), chamada pelo app com o login da pessoa, no molde da `read-photo`. Duas ações:

| Ação | Entrada | Saída |
|---|---|---|
| `search` | `{ q, language }` (2 a 60 caracteres) | até 8 lugares `{ name, admin1, country, country_code, lat, lon, tz }` |
| `forecast` | `{ lat, lon, tz }` | o modelo do §3, mais `stale: boolean` |

- **Validação:** `lat` entre −90 e 90, `lon` entre −180 e 180, `tz` conhecido (rejeitar o resto com 400). **Arredondar** `lat` e `lon` a **0,1°** (V18-4) **antes** de tudo (cache e provedor).
- **Interface:** `_shared/weather/provider.ts` define `WeatherProvider { search(q, lang); forecast(place) }`. `open-meteo.ts` implementa. **`fake.ts`** devolve uma previsão fixa (`WEATHER_PROVIDER=fake`, para desenvolvimento e E2E, como o `PHOTO_READER=fake`). A escolha vem da variável `WEATHER_PROVIDER` em `supabase/functions/.env` (**fora do git**; a chave comercial, quando existir, também).
- **Cache** `public.weather_cache`: chave `(provider, grid_lat, grid_lon, tz)`, `payload jsonb`, `fetched_at`. **Validade de 2 h** (V18-5). Dentro dela, **não chama o provedor**. RLS ligada, **sem policy e sem grant** para `anon` e `authenticated` (só a função, com a chave de serviço, lê e escreve). Limpeza por `pg_cron`: apagar o que tem mais de 2 dias.
- **Guarda de orçamento** (`public.weather_usage`, contagem por dia e hora, também só do servidor): máximo de **8.000 chamadas por dia** e **4.000 por hora** ao provedor (V18-5). Passou disso, a função **devolve o cache vencido** com `stale: true`; sem cache, responde 503 com mensagem simples. **Nunca** estoura o teto do provedor.
- **Limite por pessoa e por IP:** no `scripts/serve.mjs`, limitador `WEATHER` (**60 por minuto por IP**, padrão), como os existentes.
- **Portão:** acrescentar `'/functions/v1/weather'` em `FUNCTIONS` do `scripts/supabase-gate.mjs` (e o teste do portão). **Exigir login** (token de usuário), como a `read-photo`.
- **Segredo e logs:** o log da função **não grava** latitude e longitude da pessoa nem o termo da busca.

**Aceite (testes da função, Deno + o modo `fake`):** mesma grade em 2 pedidos seguidos faz **1** chamada ao provedor; coordenada fora da faixa devolve 400; o pedido sem login é recusado; passando do orçamento, vem o cache vencido com `stale: true`; os códigos WMO do §3 viram os 10 `cond` (um caso por código); o log não contém coordenadas.

---

## WX2 — Cidade e preferências

- **Onde:** **Configurações → Recursos → Clima** (chave para ligar). Campo **Cidade** com busca (a partir de 2 letras, espera de 300 ms antes de buscar), lista de resultados no formato "Pelotas, Rio Grande do Sul, Brasil", e **Trocar cidade**.
- **Guardar** em `ui_prefs.weather`: `{ enabled, place: { name, admin1, country, lat, lon, tz }, units: 'c' | 'f', showOnTasks: boolean }`. **Sem migração** (o `ui_prefs` já sincroniza, vai na exportação e some com a conta). A `place.lat/lon` guardada no perfil já é a **arredondada a 0,1°**.
- **Padrões:** `enabled` falso até a pessoa escolher a cidade; `units` = `c`; `showOnTasks` = **verdadeiro apenas para tarefas "ao ar livre"** (WX4).
- **Convite único:** na primeira vez que a Hoje abre depois deste recurso existir, um cartão "Ver o tempo aqui? Escolher cidade" com **Agora não**. **Agora não** o apaga **para sempre** (grava em `ui_prefs.weather.dismissed`). Sem lembrete depois.
- **Sem cidade escolhida:** nada de clima em lugar nenhum, **sem mensagem de erro**.

**Aceite:** buscar "pelotas" (e com acento, sem acento, maiúscula) acha a cidade; escolher grava o lugar arredondado; **Agora não** não volta; com `enabled` falso nenhuma tela mostra clima.

---

## WX3 — Painel na Hoje e folha de detalhe

- **Painel compacto** na Hoje (celular: uma linha entre o cabeçalho e as tarefas; tela larga: cartão na coluna do `HeroPanel`): ícone, **temperatura agora** e sensação, **mín/máx do dia**, **chance de chuva hoje** e uma **faixa das próximas 6 horas** (hora, ícone, temperatura, `pop` quando ≥ 30%).
- **Toque** abre uma **folha** (`Sheet`, como o painel da tarefa): lista de **até 16 dias** (ícone, mín/máx, `pop`, mm; do **8º dia em diante** com o rótulo **"previsão distante"** e visual mais apagado), horas das próximas 48 h, **nascer e pôr do sol** e **UV máximo**.
- **Rodapé fixo:** "Previsão automática, pode mudar. Dados: Open-Meteo.com" (com link), e **"atualizado há X"** quando passar de 1 h ou estiver sem internet.
- **Atualização:** ao abrir a Hoje, se a previsão guardada tem **mais de 1 hora**, pede de novo (o servidor responde do cache de 2 h). Sem internet ou com falha: **mostra a última**, apagada e com a idade, **sem erro vermelho**.
- **Texto da chuva:** sempre "**chance de chuva** 70%" e os mm, **nunca** "vai chover 70% do dia".
- **Acessibilidade:** cada ícone tem o texto da condição ("parcialmente nublado") para o leitor de tela; a informação **não** depende só de cor; contraste AA (lição D2 da avaliação de 27/11).

**Aceite:** com a cidade escolhida, o painel mostra os dados do modo `fake` nos 3 idiomas e nos 2 temas; em modo avião aparece a última previsão **com a idade**; a folha lista 16 dias e marca do 8º em diante como "previsão distante".

---

## WX4 — Previsão ao planejar (o pedido principal)

Um componente e um gancho **compartilhados** em todo lugar onde a pessoa escolhe ou vê uma data: `WeatherBadge` (recebe a data) e `useWeatherForDate(date)` (devolve `{ cond, tmin, tmax, pop, mm, far }` ou nada). **Fora do alcance da previsão** (data passada, ou além do 16º dia): não mostra nada, sem aviso.

1. **Seletor de data da tarefa** (painel da tarefa, **Adiar**, captura e a prévia do lote): cada dia escolhível mostra **ícone + mín/máx + `pop`** ao lado da data; ao escolher uma data, o resumo da previsão fica **visível junto do campo**. Ao digitar "amanhã" ou "sexta" na captura rápida, a prévia da tarefa já mostra o `WeatherBadge`.
2. **Tarefa "ao ar livre":** interruptor **"Ao ar livre"** no painel da tarefa, gravado em **`tasks.meta.outdoor = true`** (V18-6), **preservando as outras chaves de `meta`**. Só para essas tarefas (e para as que a pessoa escolher em Configurações → Clima → **Mostrar em todas as tarefas com data**) a **linha da tarefa** mostra o `WeatherBadge` ao lado da data, **desde que** a data esteja nos **próximos 7 dias** e a tarefa não esteja concluída.
3. **Chuva provável:** quando `pop` ≥ **60%** (V18-6) **ou** `cond` for `heavy_rain` ou `thunder`, o `WeatherBadge` da tarefa ao ar livre aparece **destacado**, com o texto "chuva provável", **em tom neutro** (não vermelho, não "atrasada", não "problema"). **Nada** é reagendado sozinho.
4. **Planejar:** se a seção "Próximos 7 dias" tiver **cabeçalho por dia**, cada um mostra o ícone e mín/máx **(a confirmar em WX4; se não houver cabeçalho por dia, não criar um só para isso)**.
5. **Tarefas de equipe:** a previsão é **do lugar de quem está vendo** (cada pessoa usa a própria cidade). **Não** guardar nem sincronizar lugar na tarefa.

**Aceite:** escolher uma data nos próximos 16 dias mostra a previsão no seletor; a tarefa "ao ar livre" com `pop` 80% mostra "chuva provável" **sem vermelho**; uma tarefa comum com a mesma data **não** mostra nada na linha (só no seletor); data passada ou sem previsão não mostra nada; **nenhuma chave de `meta` além de `outdoor` é perdida** ao ligar e desligar o interruptor.

---

## WX5 — Ajuda, idiomas, privacidade e atribuição

- Artigo da Ajuda `content/help/{pt-BR,en,es}/30-clima.md` (o último existente é o `28-despensa`; o V17 reserva o `29-zen`): o que o painel mostra, de onde vêm os dados, que a previsão pode errar (**inclusive pancadas locais de chuva**, que o modelo global pode não captar), como escolher e trocar a cidade, "ao ar livre", atribuição ao Open-Meteo e ao GeoNames.
- **Todos os textos nos 3 idiomas**; unidades `°C`/`°F` por escolha.
- **Política de privacidade:** a cidade escolhida (arredondada) é dado pessoal de localização; o servidor consulta um provedor externo com a grade, **sem identificar a pessoa**; o provedor guarda logs por 90 dias. **Subir `LEGAL_VERSION`** (o teste confere).
- **Atribuição visível** no rodapé do painel (WX3) e na Ajuda. Em `NOTICE.md`, registrar o Open-Meteo (CC-BY 4.0) e o GeoNames.

**Aceite:** artigo nos 3 idiomas; a política cita o lugar e o provedor; o teste da `LEGAL_VERSION` passa; a atribuição aparece no painel.

---

## WX6 — Testes e aceite no aparelho

- **Jest** (puros): arredondamento a 0,1°, conversão °C→°F, escolha dos 10 `cond` por código WMO, `far` (do 8º dia), a regra de "chuva provável" (≥ 60% ou `heavy_rain`/`thunder`), preservar chaves de `meta`.
- **Deno** (função): casos do WX1.
- **E2E** `clima.spec.ts` (web, celular e desktop, com `WEATHER_PROVIDER=fake`): escolher a cidade, ver o painel, abrir a folha, escolher uma data e ver a previsão, marcar "ao ar livre", ver o destaque.
- **Manual** em `docs/TESTES_MANUAIS_V18.md`: a comparação de 7 dias do WX0 (item 6); abrir o app **sem internet** e ver a última previsão com a idade; o rodapé de atribuição.
- **Fechamento (como no `CLAUDE.md`):** um commit por tarefa, Conventional Commits em pt-BR com o id no fim (`feat(clima): função weather [WX1]`); atualizar `docs/STATUS.md`, tirar de `docs/PENDENTES.md`, rodar `npm run feitos`; decisões novas no `DECISIONS.md` (próximo número depois do último existente; o V17 também vai usar). Rodar `npm run lint && npm run typecheck && npm test && npm run db:test` antes de dar por pronto. Migração: `supabase/migrations/20270116000000_clima.sql` (cache, uso e limpeza; se o V17 não tiver entrado ainda, usar o próximo número livre depois da `20270114000000`).

---

## 6. Fora deste escopo e backlog

**Fora (decidido):**
- **Climatempo e AccuWeather** (dono): sem plano gratuito público para este uso (o AccuWeather só dá teste de 14 dias; o Climatempo Advisor é B2B, sem preço público). A interface `WeatherProvider` deixa a porta aberta.
- **GPS e "usar minha localização"** (depende do V15 CT0).
- **Alertas** de tempestade, defesa civil ou INMET.
- Qualquer **reagendamento automático** de tarefa por causa do tempo.
- **Autohospedar** o Open-Meteo.

**Backlog (não começar sem pedido):**
- **Sugerir outro dia** na tarefa ao ar livre com chuva provável (botões com os próximos dias de menor `pop`).
- **Lugar por tarefa ou por projeto** (hoje é só a cidade da pessoa).
- **Clima no Calendário** (ícone por dia) e nos cartões da agenda de reservas.
- **Gatilho e condição no motor (V14):** `clima.chance_de_chuva_amanha` e similares. **Atenção:** campos `clima.*` revelam a cidade, então entram na **mesma lista de bloqueio** de webhook, API e MCP que `local.*` (V15 §1.3), até o dono liberar campo a campo.
- Aviso de chuva por push (**desligado por padrão**, se um dia vier).
- **Plano comercial do Open-Meteo** (V18-2), antes de cobrar ou de exibir anúncio.

---

## 7. Ordem sugerida

WX0 → WX1 → WX2 → WX3 → WX4 → WX5 → WX6. O WX5 (política, `LEGAL_VERSION`, atribuição) **tem de estar feito antes** de promover à produção.

---

## 8. Decisões do dono

| # | Decisão | Padrão |
|---|---|---|
| V18-1 | Provedor: **Open-Meteo** (dono: "vamos de Open-Meteo por enquanto"). Revisado se a comparação de 7 dias do WX0 reprovar | **dono** |
| V18-2 | **Portão comercial:** antes de cobrar plano (V4 T1/T2) ou exibir anúncio, trocar para o plano comercial do Open-Meteo ou outro provedor, porque o uso gratuito é só não comercial. Registrar em `docs/PENDENTES.md` junto do V4 | **a confirmar** |
| V18-3 | Lugar: **cidade escolhida à mão**, sem GPS e sem permissão de localização | **sim** |
| V18-4 | Guardar e consultar **grade de 0,1°** (cerca de 11 km) | **sim** |
| V18-5 | Cache de **2 h**, guarda de **8 mil por dia** e **4 mil por hora**, limite de **60 por minuto por IP** | **sim** |
| V18-6 | **"Ao ar livre"** em `tasks.meta.outdoor`, sem coluna nova; o selo na linha da tarefa só nelas; "chuva provável" a partir de **60%** de chance ou `heavy_rain` ou `thunder` | **sim** |
| V18-7 | Horizonte de **16 dias**, com **"previsão distante"** do 8º dia em diante; no selo da linha, só os **próximos 7 dias** | **sim** |
| V18-8 | Unidades **°C** (padrão) e **°F** por escolha; vento em km/h e chuva em mm | **sim** |
| V18-9 | Sem push de clima; o convite para escolher a cidade aparece **uma vez**; `clima.*` bloqueado em webhook, API e MCP | **sim** |
| V18-10 | Painel **escondido** até a cidade ser escolhida; sem erro vermelho quando faltar internet | **sim** |

---

## 9. Critérios de aceite do escopo

1. Escolher a cidade pelo nome e ver o painel na Hoje (celular e tela larga).
2. Ao escolher a data de uma tarefa, ver a previsão daquele dia (até 16 dias), com "previsão distante" a partir do 8º.
3. Tarefa "ao ar livre" mostra "chuva provável" **sem vermelho** quando `pop` ≥ 60% e nada é reagendado sozinho.
4. Sem internet: a última previsão aparece **com a idade**; **nenhum** erro vermelho.
5. O app **nunca** fala com o Open-Meteo; a função respeita cache, orçamento e limites; o portão só libera a rota nova com login.
6. A atribuição, a política de privacidade e a `LEGAL_VERSION` estão atualizadas; o painel não aparece sem cidade escolhida.
7. A comparação de 7 dias do WX0 foi entregue ao dono (a decisão sobre o provedor é dele).
8. Lint, tipos, Jest, Deno, pgTAP e E2E passando.
