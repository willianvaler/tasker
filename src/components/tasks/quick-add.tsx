import { uuidv7 } from '@/lib/uuid';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Plus, SlidersHorizontal } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Platform, TextInput, View } from 'react-native';

import { IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { QuickAddWeather } from '@/components/weather/weather-badge';
import { Text, textClass } from '@/components/ui/text';
import { setBatchDraft } from '@/lib/batch-draft';
import { looksLikeBatch } from '@/lib/parser/batch';
import { parseQuickInput } from '@/lib/parser/quick';
import { setLastPageId } from '@/lib/prefs';
import { useMentions } from '@/lib/queries/mentions';
import { useToday } from '@/lib/queries/profile';
import { useCreateTasks } from '@/lib/queries/tasks';
import { useTree } from '@/lib/queries/tree';
import { useIsOnline } from '@/providers/online';
import { useToast } from '@/providers/toast';
import { setCaptureFocus } from '@/lib/ui-state';
import { useCanWrite } from '@/providers/write';
import { useColors } from '@/lib/tokens';
import { useMentionAutocomplete } from './mention-autocomplete';
import { resolvePrereq } from '@/lib/prereqs';
import { useDependencyMutations, useProjectTaskOptions } from '@/lib/queries/dependencies';
import { rootFolder } from '@/lib/queries/projects';

/**
 * Campo de captura rápida: digita e Enter cria; o foco fica no campo.
 * Texto com várias linhas ou ";" (colado ou digitado) abre a pré-visualização do lote.
 */
export function QuickAdd({
  pageId,
  defaultDueDate,
  placeholder,
  autoFocus,
  onCreated,
  parseMeta,
  habit,
}: {
  pageId: string | undefined;
  defaultDueDate?: string;
  placeholder?: string;
  autoFocus?: boolean;
  onCreated?: () => void;
  /** Página de cards: "4x12" e "20kg" viram séries/repetições/carga */
  parseMeta?: boolean;
  /** Hábito: tipo e meta escolhidos ao lado do campo */
  habit?: { kind: 'check' | 'counter' | 'plusminus'; target?: number };
}) {
  const online = useIsOnline();
  const tree = useTree();
  // Leitor do projeto não cria tarefas
  const writable = useCanWrite(tree.data?.pages.find((p) => p.id === pageId)?.folder_id, {
    offline: true,
  });
  const today = useToday();
  const create = useCreateTasks();
  const mentions = useMentions(pageId);
  const toast = useToast();
  const [text, setText] = useState('');
  const inputRef = useRef<TextInput>(null);
  // @nome em digitação: sugere os membros do projeto
  // ^pré-requisito: tarefas da mesma pasta raiz, em projeto ou pasta pessoal (CD16); hábito não
  const page = tree.data?.pages.find((p) => p.id === pageId);
  const root = rootFolder(tree.data, page?.folder_id);
  const prereqsOn = !!root && page?.view_type !== 'habits' && !habit;
  const taskOptions = useProjectTaskOptions(root?.id, prereqsOn);
  const deps = useDependencyMutations(root?.id);
  const autocomplete = useMentionAutocomplete({
    enabled: mentions.enabled || prereqsOn,
    members: mentions.members,
    tasks: taskOptions.data,
    text,
    setText,
    inputRef,
  });
  const { t } = useTranslation();
  const colors = useColors();
  // Pela largura da própria linha, não da janela: na Captura (576 px) as dicas cortavam o campo
  const [rowWidth, setRowWidth] = useState(0);
  const roomy = rowWidth >= 420;
  // A dica da sintaxe aparece ao focar o campo, em texto comum (avaliação de UX, M3)
  const [inputFocused, setInputFocused] = useState(false);
  // O react-native-web ainda só entende o antigo blurOnSubmit (o Input faz o mesmo)
  const webSubmit = Platform.OS === 'web' ? ({ blurOnSubmit: false } as object) : {};
  const ready = !!pageId && writable;

  function openBatch(batchText: string) {
    if (!pageId) return;
    setBatchDraft(pageId, batchText);
    setText('');
    router.push('/batch');
  }

  function submit() {
    // Enter com a lista aberta escolhe a sugestão
    if (autocomplete.open) return autocomplete.pickActive();
    const trimmed = text.trim();
    // Ainda carregando ou offline: o texto fica no campo (nada se perde)
    if (!trimmed || !pageId || !writable) return;
    if (looksLikeBatch(trimmed)) return openBatch(trimmed);

    const parsed = parseQuickInput(trimmed, {
      today,
      meta: parseMeta,
      mentions: mentions.enabled,
      prereqs: prereqsOn,
      milestones: mentions.milestones,
    });
    const resolved = mentions.resolve(parsed.mentions);
    const milestoneId = mentions.milestoneId(parsed.milestone);
    const id = uuidv7();
    const prereqs = parsed.prereqs.map((term) => resolvePrereq(term, taskOptions.data ?? []));
    create
      .mutateAsync({
        pageId,
        items: [
          {
            ...parsed,
            dueDate: parsed.dueDate ?? defaultDueDate ?? null,
            assignees: mentions.toAssignees(resolved),
            milestoneId,
            id,
            ...(habit ? { habitKind: habit.kind, habitTarget: habit.target ?? null } : {}),
          },
        ],
      })
      .then(
        () => {
          // Depois da tarefa existir (no servidor ou na fila): liga os pré-requisitos achados
          for (const p of prereqs)
            if (p.kind === 'task') deps.add.mutate({ taskId: id, dependsOn: p.id });
        },
        () => undefined,
      );
    // ~marco que não existe (ou ambíguo): a tarefa é criada sem marco e avisa
    if (parsed.milestone && !milestoneId)
      toast({ message: t('roadmap.unknownMilestone', { name: parsed.milestone }) });
    // ^ que não achou uma tarefa só: avisa (a tarefa é criada sem a ligação)
    const unresolved = prereqs.filter((p) => p.kind !== 'task').map((p) => `^${p.term}`);
    if (unresolved.length)
      toast({ message: t('quickAdd.prereqUnresolved', { names: unresolved.join(', ') }) });
    // Mais de uma pessoa com esse nome: não atribui e avisa
    const ambiguous = resolved.filter((r) => r.kind === 'ambiguous').map((r) => `@${r.name}`);
    if (ambiguous.length)
      toast({
        message: t('quickAdd.ambiguous', { names: ambiguous.join(', ') }),
      });
    setLastPageId(pageId);
    setText('');
    inputRef.current?.focus();
    onCreated?.();
  }

  // Q/N põem o foco aqui quando esta é a tela em foco
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    setCaptureFocus(() => inputRef.current?.focus());
    return () => setCaptureFocus(null);
  }, [focused]);

  // Na web, o <input> de uma linha troca as quebras de linha por espaço ao colar; intercepta antes
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = inputRef.current as unknown as HTMLInputElement | null;
    if (!node?.addEventListener) return;
    const onPaste = (event: ClipboardEvent) => {
      const pasted = event.clipboardData?.getData('text') ?? '';
      if (!/\r?\n/.test(pasted.trim())) return;
      event.preventDefault();
      openBatch(`${text}${pasted}`);
    };
    node.addEventListener('paste', onPaste);
    return () => node.removeEventListener('paste', onPaste);
  });

  // Leitor não cria: no lugar do campo, só o porquê
  if (pageId && !writable)
    return (
      <View className="min-h-11 justify-center border-b border-line md:min-h-10">
        <Text className="text-sm text-ink-muted">{t('quickAdd.readOnly')}</Text>
      </View>
    );

  return (
    <View>
      {/* Linha de captura: "+" no acento, campo sem caixa, divisória fina */}
      <View
        className="min-h-11 flex-row items-center gap-3 border-b border-line md:min-h-10"
        onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
      >
        <Icon icon={Plus} tone={ready ? 'accent' : 'ink-muted'} />
        <TextInput
          ref={inputRef}
          placeholder={
            // Sem a árvore ainda, o campo aparece normal e desligado (nada de "Carregando…", M12)
            online
              ? // Com o foco, a dica da sintaxe no lugar do placeholder, sem mexer no layout (M3:
                // uma linha que aparecia e sumia empurrava a lista no meio do clique). Hábito
                // não tem data nem @pessoa. Y2 (#7): no celular, o texto curto
                inputFocused && roomy && !habit
                ? t('quickAdd.hint')
                : (placeholder ?? t(roomy ? 'quickAdd.placeholder' : 'quickAdd.placeholderShort'))
              : t('quickAdd.offline')
          }
          placeholderTextColor={colors['ink-muted']}
          value={text}
          editable={writable && !!pageId}
          onChangeText={(value) => {
            // No celular, colar várias linhas chega aqui com as quebras
            if (/\r?\n/.test(value.trim())) openBatch(value);
            else {
              setText(value);
              autocomplete.onChangeText();
            }
          }}
          onSelectionChange={autocomplete.onSelectionChange}
          onSubmitEditing={submit}
          onKeyPress={(e) => {
            if (autocomplete.onKeyPress(e)) return;
            // Esc sai do campo: as teclas voltam a ser atalhos (N, J, F2…)
            if (e.nativeEvent.key === 'Escape') inputRef.current?.blur();
          }}
          aria-expanded={autocomplete.open}
          aria-autocomplete="list"
          submitBehavior="submit"
          {...webSubmit}
          returnKeyType="done"
          autoFocus={autoFocus}
          accessibilityLabel={t('quickAdd.label')}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          aria-disabled={!ready}
          className={textClass('min-h-10 flex-1 text-base text-ink md:text-sm')}
        />
        {ready && !habit && (
          <IconButton
            icon={SlidersHorizontal}
            label={t('newMenu.advanced')}
            onPress={() =>
              router.push({ pathname: '/task/new', params: pageId ? { page: pageId } : {} })
            }
          />
        )}
      </View>
      {autocomplete.list}
      {/* Clima (V18, WX4): "amanhã", "sexta"… já mostram a previsão do dia */}
      {!habit && <QuickAddWeather text={text} />}
    </View>
  );
}
