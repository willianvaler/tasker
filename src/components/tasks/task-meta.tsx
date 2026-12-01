import { Bell, Globe, Repeat, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TaskWeather } from '@/components/weather/weather-badge';
import { cn } from '@/lib/cn';
import { formatDueDate } from '@/lib/parser/dates';
import type { Task } from '@/lib/queries/tasks';
import type { TaskMeta as MetaValue } from '@/lib/parser/quick';
import { asRecurrence, recurrenceLabel } from '@/lib/recurrence';
import { groupsLabel, setGroups } from '@/lib/workout';

const PRIORITY_LABEL = ['', '!', '!!', '!!!'];
const PRIORITY_COLOR = ['', 'text-ink-muted', 'text-warn', 'text-accent'];

/** Linha de detalhes da tarefa: vencimento, prioridade, etiquetas, subtarefas e página. */
export function TaskMeta({
  task,
  today,
  subtasks,
  pageLabel,
  hideRecurrence,
  weather = 'row',
}: {
  task: Pick<Task, 'due_date' | 'priority' | 'labels' | 'status' | 'recurrence' | 'meta'> &
    Partial<Pick<Task, 'due_time' | 'remind_before' | 'visibility'>>;
  today: string;
  subtasks?: { done: number; total: number };
  pageLabel?: string;
  /** Nos hábitos a recorrência já aparece de outro jeito */
  hideRecurrence?: boolean;
  /** Clima (V18, WX4): `row` segue a regra da linha; `always` mostra sempre (prévia do lote) */
  weather?: 'row' | 'always';
}) {
  const { t } = useTranslation();
  const recurrence = hideRecurrence ? '' : recurrenceLabel(asRecurrence(task.recurrence));
  const detail = metaLabel(task.meta);
  const overdue = !!task.due_date && task.due_date < today && task.status !== 'done';
  // Metadados em mono, pequenos, sem emoji; atraso em `warn`
  const meta = 'font-mono text-xs text-ink-muted';
  const parts = [
    task.due_date && (
      <Text
        key="due"
        className={cn(meta, overdue && 'text-warn')}
        accessibilityLabel={t('task.due', {
          date: [formatDueDate(task.due_date, today), shortTime(task.due_time)]
            .filter(Boolean)
            .join(' '),
        })}
      >
        {formatDueDate(task.due_date, today)}
        {task.due_time ? ` ${shortTime(task.due_time)}` : ''}
      </Text>
    ),
    task.due_date && <TaskWeather key="weather" task={task} mode={weather} />,
    task.due_date && task.due_time && task.remind_before != null && (
      <View key="reminder" accessible accessibilityLabel={t('task.reminderOn')}>
        <Icon icon={Bell} size={16} tone="ink-muted" />
      </View>
    ),
    // V10 §2: quem mais vê (privada não mostra nada)
    task.visibility && task.visibility !== 'private' && (
      <View
        key="visibility"
        accessible
        accessibilityLabel={t(
          task.visibility === 'public' ? 'visibility.publicLabel' : 'visibility.friendsLabel',
        )}
      >
        <Icon icon={task.visibility === 'public' ? Globe : Users} size={16} tone="ink-muted" />
      </View>
    ),
    task.priority > 0 && (
      <Text key="priority" className={cn('font-mono text-xs', PRIORITY_COLOR[task.priority])}>
        {PRIORITY_LABEL[task.priority]}
      </Text>
    ),
    recurrence && (
      <View
        key="recurrence"
        className="flex-row items-center gap-1"
        accessibilityLabel={t('task.recurrence', { rule: recurrence })}
      >
        <Icon icon={Repeat} size={16} tone="ink-muted" />
        <Text className={meta}>{recurrence}</Text>
      </View>
    ),
    // Tarefa de um processo (PR6): o distintivo com o nome do processo
    !!(task.meta && typeof task.meta === 'object' && 'processo' in (task.meta as object)) && (
      <Text
        key="processo"
        className={cn(meta, 'text-accent')}
        accessibilityLabel={t('processos.badge')}
      >
        {t('processos.badge')}
      </Text>
    ),
    detail && (
      <Text key="detail" className={meta}>
        {detail}
      </Text>
    ),
    subtasks && subtasks.total > 0 && (
      // Régua fina: o progresso da mãe pelas folhas do galho
      <View
        key="subtasks"
        className="flex-row items-center gap-1"
        accessibilityLabel={t('task.subtasks', subtasks)}
      >
        <View className="h-1 w-8 overflow-hidden rounded-full bg-line">
          <View
            className="h-1 bg-accent"
            style={{ width: `${Math.round((subtasks.done / subtasks.total) * 100)}%` }}
          />
        </View>
        <Text className={meta}>
          {subtasks.done}/{subtasks.total}
        </Text>
      </View>
    ),
    ...task.labels.map((label) => (
      <Text key={`label-${label}`} className="text-xs text-ink-muted">
        #{label}
      </Text>
    )),
    // De onde é a tarefa: nome, não número; na fonte da interface (mono fica para datas e números)
    pageLabel && (
      <Text key="page" className="max-w-40 text-xs text-ink-muted" numberOfLines={1}>
        {pageLabel}
      </Text>
    ),
  ].filter(Boolean);

  if (parts.length === 0) return null;
  return <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">{parts}</View>;
}

/** "4x12 · 20kg" a partir do meta da tarefa (cards). */
export function metaLabel(meta: unknown): string {
  if (!meta || typeof meta !== 'object') return '';
  const m = meta as { sets?: unknown; reps?: unknown; weight?: unknown };
  // Séries avançadas: cada grupo com as repetições e a carga onde ela muda
  const groups = setGroups(meta as MetaValue);
  if (groups.length) {
    const label = groupsLabel(groups);
    const anyWeight = groups.some((g) => g.weight);
    return typeof m.weight === 'string' && m.weight && !anyWeight
      ? `${label} · ${m.weight}`
      : label;
  }
  const parts: string[] = [];
  if (typeof m.sets === 'number' && typeof m.reps === 'number') parts.push(`${m.sets}x${m.reps}`);
  else if (typeof m.sets === 'number') parts.push(`${m.sets} séries`);
  else if (typeof m.reps === 'number') parts.push(`${m.reps} reps`);
  if (typeof m.weight === 'string' && m.weight) parts.push(m.weight);
  return parts.join(' · ');
}

/** '15:00:00' → '15:00' (horário da tarefa, D206). */
export function shortTime(time: string | null | undefined) {
  return time ? time.slice(0, 5) : '';
}
