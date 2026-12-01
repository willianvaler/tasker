# ESCOPO V17 — Zen: sons para relaxar e dormir, respiração e sessões de relaxamento

> Instruções para o Claude Code. Leia `CLAUDE.md`, `AGENTS.md` (**o Expo muda a cada SDK: confira a doc do SDK 57 antes de usar `expo-audio`**), o `ESCOPO_V10` §5 (Bem-estar), o `ESCOPO_V15` §5 (saúde), os `docs/DECISIONS.md` D129 a D132 (pomodoro e XP), D270, D383 a D389 (água, sono, exames, jogo de estudo) e o `ESCOPO_V14` (motor). Em conflito, **este escopo vence** nos pontos listados no §0.
>
> **Pedido do dono (01/12/2026):** uma sessão **Zen** no app, focada em saúde mental e descanso, com sons que se combinam num mix personalizado (até 6, volume de cada um), respiração e meditação; relaxar conta como evoluir no jogo ("sem descanso não existe crescimento"). Irritações de apps parecidos que **não** podem se repetir: anúncios e funções travadas por assinatura.
>
> Base verificada no repositório em `406e13a` (HEAD de 27/11/2026). O que não foi possível verificar sem rodar o app está marcado **(a confirmar em ZN0)**.

**Convenção (padrão):** decisão tomada sem o dono. Todas voltam na tabela do §7. O que o dono decidiu em conversa está marcado **(dono)**.

---

## 0. O que já existe e o que este escopo muda

| Tema | Situação no repositório | Consequência |
|---|---|---|
| Tela **Bem-estar** (`/bem-estar`) com Água, **Sono**, Exames, Remédios, Dieta, Vida saudável (inclui o hábito pronto "meditar") e o consentimento de saúde `health` | V10 BE1 a BE3, V15 SA1 a SA4, D270, D383 a D389 | O Zen entra **dentro do Bem-estar**. **Não recriar** registro de sono nem consentimento: reaproveitar |
| `expo-audio` instalado e usado só para 3 sons curtos (`assets/sounds/*.wav`, `components/game-celebrations.tsx`). No `app.json` o plugin está com **`enableBackgroundPlayback: false`** | `app.json`, `package.json` | Tocar com a tela desligada exige **mudar configuração nativa → APK/build novo** (ZN0). Antes disso, nada de prometer |
| `expo-haptics`, `expo-keep-awake` (`lib/wake-lock.ts`) | já no projeto | Reaproveitar. Nenhuma dependência nova sem necessidade provada |
| Timers com **fim absoluto** (`lib/timers.ts`, tabela `timers`, tipos `rest`, `pomodoro`, `stopwatch`, `countdown`), avisos (`lib/timer-alerts.ts`) | D124 | O timer de sono segue o mesmo princípio: **nunca contar no aparelho**, sempre `fim − agora`. Avaliar em ZN0 se reaproveita `timers` (`countdown`) |
| XP do pomodoro (5 XP, teto 4/dia, mínimo 15 min, **sem dano nem ouro**) e do estudo (D388: XP **por sessão**, regra do servidor, id de evento determinístico, só hoje ou ontem, nunca dentro de automação, conta na sequência mas não no boss do clã) | D132, D388, `lib/gamification.config.ts` | **Modelo da regra de XP do Zen** (§5) |
| `/modos`: Treino, Foco e **Descanso** | U1, D159 | "Descanso" ali é a pausa entre séries. **Não usar a palavra para o Zen** na interface. O Zen entra como um quarto modo |
| Aviso do timer com a tela desligada **congelava no Moto E14 (Android Go)** | CD35, D299 | É o **pior caso**. Os critérios de áudio em segundo plano valem nesse aparelho |
| Spotify | decidido em conversa: **adiado** **(dono)** | Fora. O Zen tem sons próprios |
| Humor e diário do sono | sono já existe (D384) | **Fora do V17.** Humor fica no backlog (§6) |

---

## 1. Princípios e anti-goals

1. **Descanso é uma sessão ativa** que a pessoa inicia (botão "Iniciar sessão Zen"), não uma obrigação nem um hábito automático **(dono)**.
2. **XP nunca por tempo (dono).** Sessão concluída vale XP **fixo**, independente da duração. O mínimo de duração (§5) é só **validade**, não escala.
3. **Zero culpa (anti-goal).** Nada do Zen aparece como "atrasado", "falhou", "perdeu", em vermelho ou como pendência. Sem contador de sequência próprio do Zen. Sem push nem lembrete por padrão. Sem tarefa de descanso na lista do dia.
4. **Sem anúncios, sem funções travadas por plano (dono).** Tudo do Zen vale para todas as contas, sem cadastro extra e sem rastreio de terceiros (ver V17-8, que toca o V4).
5. **Funciona sem internet.** Tocar, mixar, salvar mix e iniciar sessão não pedem rede.
6. **Parametrizável (dono):** o modo de jogo do Zen é escolha da pessoa (§5).
7. **Não é terapia nem dispositivo médico.** Texto neutro, sem promessa de efeito e sem recomendação (mesma regra do V15 §1.8).
8. **Uma entrada principal** por destino (lição D4 da avaliação de 27/11, `claude/avaliacao-tasker-2026-11-27-producao.md`): Bem-estar → Zen; o resto são atalhos.

---

## 2. Visão geral e navegação

- **Nome (padrão):** Zen (en *Zen*, es *Zen*).
- **Caminho principal:** Bem-estar → linha **Zen**. **Atalhos:** quarto modo em `/modos` ("Zen"), Ctrl+K ("Sessão Zen"), e o botão **Iniciar sessão Zen** no bloco Bem-estar da Hoje **se esse bloco existir** (conferir; se não existir, não criar nada na Hoje neste escopo). **Não** criar item novo na barra lateral, na barra de baixo nem em Mais.
- **Rota:** `/zen`, tela cheia, tema escuro por padrão, como o Modo Treino (`/treino/[id]`). Duas abas: **Sons** e **Respirar**. O timer de sono é parte de **Sons**.

```
Zen                                     [X]
[ Sons ] [ Respirar ]

 Chuva     ●━━━━━━━○───   72     [x]
 Trovão    ●━━━○───────   35     [x]
 Fogueira  ●━━━━○──────   50     [x]
 3 de 6 camadas

 Volume geral  ●━━━━━━○───
 [Salvar mix]  [Meus mixes ▾]

 [chuva][trovão][mar][riacho][vento][fogueira]
 [grilos][floresta][ventilador][ruído branco]...

 Dormir em:  Sem timer  15  30  45  60  90  outro
              [ ▶ Iniciar sessão Zen ]
```

---

## ZN0 — Spike de áudio (pré-requisito de ZN2 a ZN4; até 1 dia; **só protótipo, sem tela final**)

Responder com **evidência** (medir, não supor) e registrar em `docs/SPIKE_ZEN.md` + uma decisão em `DECISIONS.md`:

1. **6 camadas ao mesmo tempo** com volume individual, em Android, iOS e web. Qual API (`useAudioPlayer` em lista, `createAudioPlayer` ou outra) aguenta? Custo de CPU e bateria em 30 min com 6 camadas (anotar o número).
2. **Loop sem emenda audível** em cada plataforma. No web, se o `HTMLAudio` deixar emenda, usar **Web Audio API** (`AudioBufferSourceNode` com `loop`). Escolher o formato (MP3 **não**: o encoder deixa um vão no fim).
3. **Segundo plano e tela desligada:** ligar `enableBackgroundPlayback`, o que muda no nativo (Android: serviço em primeiro plano e notificação de mídia; iOS: modo de áudio em segundo plano), e se pede APK novo. **Testar no Moto E14 (Android Go)** do dono.
4. **Fade-out de 60 s com a tela desligada.** Timers em JavaScript podem congelar (CD35). Se a rampa não for confiável, definir o **mínimo garantido**: **parar no horário absoluto**, com fade em melhor esforço. Registrar o que for possível e o que não for.
5. **Interrupções:** ligação, fone desconectado, outro app pedindo áudio, Bluetooth. Esperado: **pausar** e **não** retomar sozinho depois de ligação.
6. **Tamanho:** quanto os assets do ZN1 pesam no APK/AAB e no bundle web.

**Aceite:** documento com resposta por item, número medido e a decisão tomada. Se o item 3 for impossível no aparelho do dono, **dizer isso ao dono** e propor o fallback (tela acesa e escurecida) antes de seguir.

---

## ZN1 — Biblioteca de sons

- **Pacote inicial (padrão): 12 a 14 sons**, em 4 grupos:

| Grupo | Sons |
|---|---|
| Ruídos | branco, rosa, marrom (**gerados por script**, no padrão do `assets/sounds/gerar.py`, sem licença a cuidar) |
| Água | chuva leve, chuva forte, trovão distante, ondas do mar, riacho |
| Natureza | vento, floresta, grilos (noite) |
| Ambiente | fogueira, ventilador |

- **Licença:** só **CC0** (por exemplo, Freesound com o filtro CC0) ou som gerado por nós. **Proibido** extrair áudio de outro app, de vídeo ou de site. **Cada arquivo** entra em `NOTICE.md` com origem, autor, licença e URL.
- **Loops sem emenda** (crossfade feito no preparo, por **script reprodutível** em `scripts/`, não à mão). Cada som tem de repetir por 10 min sem clique audível.
- **Orçamento (padrão): até 20 MB** de áudio no total. **Celular:** empacotado no app. **Web:** baixa sob demanda no primeiro uso, arquivo com hash no nome e cabeçalho de cache longo no `scripts/serve.mjs`.
- **Nome e ícone** de cada som nos 3 idiomas (pt-BR, en, es). A chave interna do som é um texto estável (`rain_light`, `brown_noise`…), que **não pode mudar** depois de lançada.

**Aceite:** os sons tocam em loop sem emenda no aparelho do dono e no web; `NOTICE.md` lista **todos** os arquivos; o total fica dentro do orçamento (ou o desvio é justificado ao dono).

---

## ZN2 — Mixer de sons

- **Até 6 camadas** (constante `MAX_LAYERS`), cada uma com **volume de 0 a 100** (passo 1, padrão 60) e botão de remover. Há também o **volume geral**.
- Tocar um som o **adiciona** à mix; tocar de novo **remove**. Com 6 camadas, os demais ficam desabilitados com a explicação "máximo de 6 sons". Não pode "estourar" a soma: se a soma ultrapassar o limite de saturação do áudio, o volume geral escala (decidir no ZN0).
- **Salvar mix:** nome de 1 a 40 caracteres, guarda as camadas, os volumes e o volume geral. **Meus mixes:** tocar, renomear, apagar. Limite **50 por pessoa** (padrão).
- **Mixes prontos (somente leitura, no app, não no banco):** "Chuva e trovão", "Noite na floresta", "Lareira", "Mar calmo", "Foco (ruído marrom)".
- **Último mix** volta ao abrir a tela.
- **Teclado e leitor de tela (web):** cada slider com rótulo ("Volume da chuva, 72 de 100"), setas ajustam de 1 em 1, Shift+setas de 10 em 10. Contraste AA (problema D2 da avaliação de 27/11).

**Aceite:** com 3 sons, ajustar volumes, salvar, fechar o app, reabrir e tocar o mix salvo reproduz **os mesmos sons com os mesmos volumes**; a 7ª camada **não entra**; funciona **sem internet**.

---

## ZN3 — Timer de sono e sessão de sons

- **Opções (padrão):** sem timer, 15, 30, 45, 60 e 90 min, e **outro** (5 a 480 min).
- **Fim:** na hora absoluta (`início + duração`), com **fade-out de 60 s** (configurável: 30, 60, 120 s). No fim, para **todas** as camadas, **sem** som, vibração ou notificação de "acabou".
- **Tela:** o botão **Iniciar sessão Zen** cria a sessão (ZN5) e começa a tocar. Durante o sono, a tela **pode apagar** (o áudio continua, ver ZN0). O restante do tempo aparece como `H:MM`, calculado de `fim − agora`.
- **Pausar** e **encerrar** a qualquer momento. Encerrar antes do mínimo (§5) **não** marca a sessão como concluída e **não** mostra mensagem de falha.
- **Sessão sem fechar** (app morto, aparelho congelado): ao abrir o app, a sessão cujo `início + duração` já passou é **fechada como concluída** em `início + duração`, **apenas** se o dia for hoje ou ontem (mesma regra anti-retroativo do D388).
- **Interrupções:** ligação ou fone desconectado **pausam** e **não retomam sozinhos**.

**Aceite:** timer de 15 min com a tela desligada para **no horário certo (±5 s)** no Moto E14; o fade acontece (ou o limite fica documentado, ZN0 item 4); encerrar com 20 s não gera XP nem aviso de falha.

---

## ZN4 — Respirar

- **Padrões (padrão):** **Caixa** 4-4-4-4 (inspire, segure, expire, segure), **4-7-8** (inspire 4, segure 7, expire 8) e **Coerente** 5-5 (inspire 5, expire 5, sem pausa).
- **Duração:** 1, 3 (padrão), 5 ou 10 min, **arredondada para ciclos completos** (a sessão termina ao fim de um ciclo).
- **Visual:** círculo que expande e contrai, o texto da fase ("Inspire", "Segure", "Expire") e a contagem. A fase vem de `agora − início`, **nunca** de um `setInterval` acumulado.
- **Vibração** na troca de fase (`expo-haptics`), ligada por padrão e desligável. **Sino** no fim (opcional, desligado por padrão).
- **Tela acesa** durante a sessão (`useWakeLock`), padrão ligado.
- **Reduzir movimento:** com a preferência do sistema ou do app, **sem animação**, só texto e barra de progresso.
- **App em segundo plano:** pausa; ao voltar, **retoma de onde parou**.

**Aceite:** no padrão Caixa com 3 min (180 s), as fases trocam a cada 4 s (±0,3 s) e a sessão termina em **176 s** (11 ciclos de 16 s, o máximo que cabe). Para 4-7-8 (ciclo de 19 s) a mesma duração termina em 171 s (9 ciclos), e para Coerente (ciclo de 10 s), em 180 s (18 ciclos). O teste Jest confere o cálculo dos 3 padrões nas 4 durações.

---

## ZN5 — Registro de sessões, consentimento e dados

**Consentimento (V17-2):** tocar, mixar e salvar mixes **não pedem consentimento** (mix de som não é dado de saúde). **Gravar a sessão** (histórico e XP) **exige o consentimento `health`** já existente (o da água e do sono). Sem ele, a sessão toca normalmente e **não é gravada**. Na primeira sessão, um aviso **não bloqueante** oferece "Guardar minhas sessões e ganhar XP" (abre o diálogo de consentimento de saúde). Revogar o consentimento **apaga** `zen_sessions`.

**Migração:** `supabase/migrations/20270115000000_zen.sql` (próxima depois da `20270114000000_tabela_nutricional.sql`).

`zen_sessions` (dado de saúde, como `sleep_logs`):

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | gerado **no aparelho** (idempotência offline) |
| `user_id` | uuid | `default auth.uid()`, `on delete cascade` |
| `kind` | text | `sounds` ou `breathing` |
| `day` | date | dia no fuso da pessoa, entre `2020-01-01` e `current_date + 1` |
| `started_at`, `ended_at` | timestamptz | `ended_at ≥ started_at` |
| `planned_seconds` | integer | de 60 a 43200, nulo se sem timer |
| `completed` | boolean | padrão falso |
| `mix` | jsonb | nulo ou lista de **até 6** itens `{sound, volume 0..100}` (check) |
| `pattern` | text | nulo, `box`, `478` ou `coherent` |

`zen_mixes` (**não** é dado de saúde; só a dona):

| Coluna | Tipo | Regra |
|---|---|---|
| `id`, `user_id` | uuid | como acima |
| `name` | text | 1 a 40 |
| `layers` | jsonb | de 1 a 6 itens `{sound, volume 0..100}`; chave `^[a-z0-9_]{1,40}$` (**o servidor não enumera os sons**, que mudam por versão do app) |
| `master` | smallint | 0 a 100 |
| `created_at`, `updated_at` | timestamptz | |

- **RLS:** só a dona lê, insere, atualiza e apaga. Em `zen_sessions`, **inserir** exige `has_sensitive_consent('health')`; **atualizar** só `ended_at` e `completed` (grants por coluna, como `sleep_logs`).
- **Sync:** `alter publication powersync add table …` e as duas consultas em `powersync/sync-config.yaml`.
- **Atenção (padrão do repositório):** `revoke_sensitive_consent` e `export_my_data` são **recriadas inteiras** a cada migração. Copiar a **versão mais recente** e **acrescentar** `zen_sessions` (revogar `health` apaga) e as duas tabelas na exportação. **Não** derrubar o que as migrações de água, sono, exames e remédios já puseram lá.
- **Política de privacidade:** conferir se o texto já cobre "sessões de relaxamento" dentro dos dados de saúde; se não, acrescentar e subir `LEGAL_VERSION` (há teste que confere).

**Aceite (pgTAP `zen.test.sql`):** outra pessoa não vê nada; **sem consentimento a inserção em `zen_sessions` falha**; mix com 7 camadas, volume 101 ou nome vazio falha; revogar `health` apaga as sessões; a exportação traz as duas tabelas.

---

## 5. Modo de jogo do Zen e XP (ZN6)

**Escolha da pessoa (dono):** `ui_prefs.zen.mode` em **Configurações → Recursos → Zen**:

| Valor | O que faz | Neste escopo |
|---|---|---|
| `off` | grava sessões (com consentimento), **sem XP** | sim |
| `quest` (**padrão**) | sessão concluída dá XP fixo | sim |
| `vigor` | recuperação em vez de XP fixo (§6, ZN9) | **reservado**: o valor existe no tipo, **sem UI e sem efeito** |

**Regra `quest` (padrão, calcada no D388):**

- **5 XP por sessão concluída** (`xp.zen`), **sem dano e sem ouro** (descanso não é combate, como o pomodoro e o estudo).
- **Teto de 2 sessões com XP por dia** (`antiFarm.zenDailyCap`). Passou disso, a sessão grava normalmente e **não** mostra mensagem de limite.
- **Validade:** a sessão só conta se tiver **pelo menos 60 s** (`zenMinSeconds`) de duração real **ou** terminar pelo fim natural do timer. Isso é validade, **não escala**: 1 min e 90 min valem o **mesmo**.
- **Regra do servidor.** Trigger sobre `zen_sessions` chama `_zen_session`. O id do evento é calculado de (pessoa, dia, número da sessão do dia), então reenviar, apagar e recriar **não repetem**. Só vale dia **de hoje ou de ontem**. **Nunca dentro de automação** (`questlist.automation_depth`). **Nunca** com a gamificação desligada.
- **Dia ativo:** um dia com sessão válida **conta como dia ativo** na sequência (`streak_stats`, `active_today`, `last_active_date`), como `study` e `reading` do D388. **Não** conta no boss do clã nem em "tarefas feitas". Efeito desejado: **um dia de descanso não quebra a sequência** (V17-4).
- **Espelho no app:** `lib/gamification.config.ts` (`xp.zen`, `antiFarm.zenDailyCap`, `zenMinSeconds`), com o teste que compara com `public.xp_rules()` (já existe para os outros). Mudou a regra, mude os dois.
- **Interface:** com `quest`, ao concluir mostrar **"+5 XP"** discreto. **Nunca** mostrar "faltam N sessões", barra de meta ou aviso de sequência do Zen.

**Aceite (pgTAP, mesmos casos do `estudo_jogo.test.sql`):** 3ª sessão do dia não dá XP; sessão de ontem dá, de anteontem **não**; reenviar não duplica; sessão dentro de automação não dá; `off` não dá; o dia com sessão conta na sequência e **não** no boss do clã.

---

## 6. Fora deste escopo e backlog

**Fora (decidido):**
- **Spotify** e qualquer player de terceiros **(dono)**.
- **Meditação guiada com voz**, vídeo, música composta e geração de áudio por IA (o gargalo é conteúdo e licença, não código).
- **Compartilhar mix com outras pessoas** (privacidade; só a dona vê).
- **Anúncios, rastreio de terceiros e qualquer função atrás de plano.**
- **Misturar com o áudio de outros apps.** Padrão: o Zen **toma o foco de áudio**. (Ideia futura: opção "tocar por cima de outro app".)

**Backlog (não começar sem pedido):**
- **ZN9 — Vigor (modo `vigor`) (dono: parametrizável, fase 2).** Um valor "Vigor" sobe com descanso e cai com esforço; vigor alto dá **bônus**, vigor baixo **só sugere** pausa, **nunca** pune. **Pontos a decidir com o dono antes de qualquer código:** o que conta como esforço (**peso da tarefa**, nunca tempo), a velocidade de recuperação, o valor do bônus, o limite de uso por dia e onde o Vigor aparece. As sessões do ZN5 já guardam o histórico necessário, **sem migração disruptiva depois**.
- Sugestão de pausa Zen depois de um bloco de foco (já há sugestões de pausa no pomodoro, D129). **Sem lembrete por padrão.**
- **Gancho no motor (V14):** evento `zen.sessao_iniciada` / `zen.sessao_concluida` para "rotina de desligar" (apagar a luz pelo Smart Life). O payload **não** leva campos `saude.*`.
- **Foco com som:** iniciar um mix junto com o pomodoro ("Foco (ruído marrom)").
- **Humor em 1 toque** (atrás do consentimento `health`) e **relatório simples** de sessões.
- **Clima** (V18): Open-Meteo atrás de uma interface `WeatherProvider` **(dono)**. **Ciclo menstrual:** não agora; quando vier, dado sensível, privado por padrão e fora de qualquer compartilhamento.

---

## 7. Decisões do dono

| # | Decisão | Padrão |
|---|---|---|
| V17-1 | Nome do recurso | **Zen** |
| V17-2 | Tocar e mixar sem consentimento; **gravar sessão** só com o consentimento `health` | **sim** |
| V17-3 | XP **5**, teto **2 por dia**, validade de **60 s**, sem dano e sem ouro. *O dono já decidiu que XP nunca é por tempo; os números são meus* | **sim** |
| V17-4 | Dia com sessão **conta como dia ativo** (descanso não quebra a sequência) | **sim** |
| V17-5 | Modo padrão **quest**; **vigor** fica para o ZN9 | **sim** |
| V17-6 | **6** camadas, **50** mixes salvos, fade de **60 s** | **sim** |
| V17-7 | Só som **CC0** ou gerado; até **20 MB** | **sim** |
| V17-8 | O Zen **nunca** fica atrás de plano pago. **Atenção:** o `ESCOPO_V4` (T1, V4-5) prevê planos pagos no futuro; isto **abre uma exceção** que precisa ser confirmada | **a confirmar** |
| V17-9 | Sem lembrete e sem sugestão do Zen por padrão | **sim** |
| V17-10 | O Zen toma o foco de áudio (não mistura com outros apps) | **sim** |

---

## 8. Ordem sugerida e testes

**Ordem:** ZN0 → ZN1 → ZN2 → ZN3 → ZN5 → ZN6 → ZN4 → ZN7 → ZN8. (ZN4 não depende do áudio e pode ir em paralelo depois do ZN0.)

- **ZN7 — Interface, ajuda, i18n e acessibilidade:** textos nos **3 idiomas** (pt-BR, en, es); artigo da Ajuda `content/help/{pt-BR,en,es}/29-zen.md`; linha no Bem-estar, quarto modo em `/modos`, Ctrl+K; Configurações → Recursos → Zen (ligar/desligar, modo, fade, vibração, tela acesa). Nenhuma palavra de culpa nem de julgamento clínico (um E2E confere, como no D389).
- **ZN8 — Testes e aceite no aparelho:** 
  - **Jest** (`lib/zen.ts`, funções puras): validação do mix (≤ 6, volume 0–100), curva do fade, tempo restante por horário absoluto, fases e ciclos da respiração, espelho de `xp.zen`.
  - **pgTAP** `zen.test.sql` (§ZN5 e §5).
  - **E2E** `zen.spec.ts` (web, perfis celular e desktop): adicionar 3 sons, mudar volume, salvar e reabrir o mix, iniciar timer, encerrar. **Não** afirmar sobre o áudio em si.
  - **Manual no aparelho do dono** em `docs/TESTES_MANUAIS_V17.md`: som com a tela desligada no **Moto E14**; loop sem emenda **de ouvido**; fade; fone desconectado; ligação; Bluetooth; consumo de bateria em 30 min.
  - **Fechamento (como no `CLAUDE.md`):** um commit por tarefa, Conventional Commits em pt-BR com o id no fim (`feat(zen): mixer de sons [ZN2]`); atualizar `docs/STATUS.md`, tirar de `docs/PENDENTES.md`, rodar `npm run feitos`; decisões novas no `DECISIONS.md` (próximo número depois do **D392**). Rodar `npm run lint && npm run typecheck && npm test && npm run db:test` antes de dar por pronto.

## 9. Critérios de aceite do escopo

1. Mixar até 6 sons com volume individual, salvar e tocar de novo, **sem internet**.
2. Timer de sono para na hora certa com a tela desligada no Moto E14 (ou o limite está **documentado e aceito pelo dono**).
3. Respiração com os 3 padrões, vibração opcional e modo sem animação.
4. Sessão concluída dá **5 XP fixos**, no máximo 2 por dia, **sem dano**, e o dia conta na sequência.
5. **Nenhum** texto de culpa, nenhuma função travada, nenhum anúncio.
6. Revogar o consentimento `health` apaga as sessões; exportar leva sessões e mixes.
7. Lint, tipos, Jest, pgTAP e E2E passando.
