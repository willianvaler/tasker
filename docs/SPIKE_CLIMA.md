# Spike do clima (WX0, ESCOPO_V18)

Feito em 01/12/2026. Pedidos reais saíram do **servidor de produção** (rede de casa), com uma grade de exemplo (São Paulo, -23,5 / -46,6), não a cidade do dono. Respostas guardadas como fixtures em `supabase/functions/_shared/weather/fixtures/` (`open-meteo-forecast.json`, `open-meteo-search.json`).

## 1. Pedido real ao Open-Meteo

| Item | Resultado |
|---|---|
| Rede do servidor até o `api.open-meteo.com` | HTTP 200, sem bloqueio nem chave |
| Tempo de resposta (3 pedidos seguidos) | 0,48 s, 0,48 s, 0,69 s |
| Tamanho da resposta (16 dias + 48 h + agora) | 4,3 KB |
| `forecast_days=16` junto de `forecast_hours=48` | **Combinam.** Vêm 16 dias no `daily` e 48 horas no `hourly`, **a partir da hora cheia atual** (às 15:15 a primeira hora é 15:00). Não precisa cortar no servidor |
| `current` | Vem com `interval: 900` (dado de 15 em 15 min) e os campos pedidos |
| Fuso inválido (`timezone=Mars/Olympus`) | `{"reason":"Invalid timezone","error":true}`: a função valida o fuso antes de chamar (com `Intl`) |
| `weather_code` diário | Confirma o "mais severo do dia": numa semana de verão em SP, 7 dos 16 dias vieram `95` (trovoada) com chance de chuva entre 36% e 100%. O selo precisa da chance e dos mm junto do ícone, como o §2 do escopo diz |

**Busca de cidade** (`geocoding-api.open-meteo.com/v1/search`):

| Busca | Resultado |
|---|---|
| `pelotas`, `PELOTAS`, `pelótas` | Os mesmos 4 (Pelotas/RS primeiro, depois AC, SC…) |
| `sao paulo`, `são paulo` | Os mesmos 8 (São Paulo/SP primeiro) |
| `p` (1 letra) | Nenhum resultado, sem erro: o mínimo de 2 letras é do app e da função |

A resposta traz `name`, `admin1`, `country`, `country_code`, `latitude`, `longitude` e `timezone`, como o escopo previa (mais `id`, `admin2`, `population` etc., que a função descarta).

## 2. Conta de volume

- Cache de 2 h no servidor ⇒ no máximo **12 pedidos de previsão por dia por grade**, e só se alguém daquela grade abrir o app a cada 2 h.
- Teto da guarda: **8.000 por dia** ⇒ cerca de **660 grades** sempre ativas. Na prática, mais: quem não abre o app não gera pedido, e pessoas da mesma cidade dividem a grade (0,1°).
- A **busca de cidade** também conta no teto (o limite do Open-Meteo é por IP e por aplicação). Ela é rara (escolher ou trocar a cidade), mas entra na mesma guarda.
- Passou do teto: a função devolve o cache vencido com `stale: true`; sem cache, 503. O teto de 4.000 por hora protege contra rajadas (o do provedor é 5.000).

## 3. Cache no aparelho

O app já guarda no aparelho o cache do TanStack Query (`providers/query.tsx`: `createSyncStoragePersister` sobre o `localStore` de `lib/storage(.web).ts`, `gcTime` e `maxAge` de 7 dias, que vale na **web e no celular**). A previsão entra como uma consulta comum (`['weather', lat, lon]`) e fica salva com o resto, **sem dependência nova e sem tabela no SQLite do PowerSync** (não é dado sincronizado; cada aparelho pede a sua). A idade vem do `fetched_at` da resposta, não do relógio da consulta. O formato da resposta é JSON puro (regra do `CLAUDE.md`). Formato novo no cache: subir o `buster`.

## 4. Portão (`scripts/supabase-gate.mjs`) e o problema S2

O portão compara o `pathname` **ainda codificado** (`new URL(path).pathname` não decodifica `%xx`), e os limitadores do `serve.mjs` (`BOOKING_WRITES`, `AUTOMATION_LINK`) testam o `req.url` cru. Então `/rest/v1/rpc/%62ook_slot` passa pela lista `ALLOWED` e **escapa do limitador** de reservas, e `/rest/v1/rpc/%61utomation_hook_fire` escapa do `BLOCKED` (se o Kong e o PostgREST decodificarem o caminho, como é o normal num servidor HTTP, a RPC é chamada; não testei contra a produção). **O S2 não estava corrigido.**

Para a rota nova o risco é o contrário (a lista `FUNCTIONS` compara a rota exata, então `/functions/v1/%77eather` cai em "rota fechada"), mas o escopo pede não abrir rota sobre portão que compara URL crua. **Correção junto do WX1:** o portão e os limitadores passam a usar o caminho **decodificado e normalizado** (`canonicalPath`), e um caminho que ainda tenha `%` depois de decodificar (codificação dupla) ou que não decodifique é recusado com 400.

## 5. `tasks.meta`

- Coluna `jsonb`, sem `zod`; tipo `TaskMeta` em `lib/parser/quick.ts` (`sets`, `reps`, `weight`, `groups`, `meal`, `days`) e outras chaves usadas fora dele (`processo` do V16, progressão da academia em `components/gym/progression.tsx`).
- Quem grava manda **o objeto inteiro** pelo `useUpdateTask` (`patch: { meta }`), sempre lendo o atual e espalhando (`{ ...meta, chave }`): é o padrão de `progression.tsx`, `repeat.tsx` e do Modo Treino.
- O WX4 grava `outdoor` do mesmo jeito: `{ ...metaAtual, outdoor: true }`, e ao desligar **remove a chave** (sem deixar `outdoor: false`), com teste de que as outras chaves ficam. Como é "último que grava vence" no objeto inteiro, duas edições de `meta` ao mesmo tempo em aparelhos diferentes podem perder uma; é o comportamento de hoje para todas as chaves de `meta` e não muda aqui.
- `ui_prefs` (onde mora o `weather`) é mesclado só no **primeiro nível** (`useUpdateUiPrefs`): o app grava o `weather` inteiro a cada mudança.

## 6. Comparação de qualidade (pendência do dono)

Durante 7 dias, comparar a previsão do Questlist com o app de clima que o dono já usa, na cidade dele, e dizer se serve. Roteiro em `docs/TESTES_MANUAIS_V18.md` (WX6). Se não servir, revisar o V18-1 (a interface `WeatherProvider` permite trocar sem mexer no app).
