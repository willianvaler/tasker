import { router, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { CommandPaletteProvider } from '@/components/command-palette';
import { ListKeys } from '@/components/list-keys';
import { NewMenuProvider } from '@/components/new-menu';
import { Sidebar, useIsWide } from '@/components/sidebar';
import { TimerBar } from '@/components/timer-bar';
import { WorkoutInviteBanner } from '@/components/workout-invite';
import { GameCelebrations } from '@/components/game-celebrations';
import { ConsentGate } from '@/components/consent-gate';
import { GameGate } from '@/components/game-mode';
import { GameVocab } from '@/components/game-vocab';
import { ReminderScheduler } from '@/components/reminder-scheduler';
import { useStudyRegistry } from '@/components/study';
import { SyncDot } from '@/components/sync-dot';
import { SyncRejections } from '@/components/sync-rejections';
import { useLocaleSync } from '@/i18n/use-locale';
import { usePushTapHandler } from '@/lib/push';
import { useShareIntent } from '@/lib/share-intent';
import { hasStashedClip } from '@/lib/clip-stash';
import { isTabPath } from '@/lib/tab-slots';
import { useSidebarHidden } from '@/lib/ui-state';
import { clearWorkoutNotification } from '@/lib/workout-notification';
import { useProfile } from '@/lib/queries/profile';
import { useRealtimeSync } from '@/providers/realtime';

// Série do treino que ficou na tela de bloqueio de um app encerrado pelo sistema: sai ao abrir. Na
// carga do módulo (antes de qualquer tela): o Modo Treino que reabrir mostra a dele depois, na fila
void clearWorkoutNotification();

export default function AppLayout() {
  useRealtimeSync();
  usePushTapHandler();
  // Projeto de estudo (ES7): as tarefas dele abrem a ficha
  useStudyRegistry();
  useShareIntent();
  useStashedClip();
  useLocaleSync();
  const onboarding = useOnboarding();
  const wide = useIsWide();
  const sidebarHidden = useSidebarHidden();
  const pathname = usePathname();
  return (
    // Em tela larga, a barra lateral fica ao lado da pilha e não some ao abrir uma página
    <CommandPaletteProvider>
      <NewMenuProvider>
        <View className="flex-1 flex-row bg-paper">
          {wide && !onboarding && !sidebarHidden && <Sidebar />}
          <View className="flex-1">
            <ListKeys />
            <SyncRejections />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="page/[id]" />
              <Stack.Screen name="folder/[id]" />
              <Stack.Screen name="share/[id]" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="clan" />
              <Stack.Screen name="teams" />
              <Stack.Screen name="team/[id]" />
              <Stack.Screen name="character" />
              <Stack.Screen name="shop" />
              <Stack.Screen name="ajuda/index" />
              <Stack.Screen name="ajuda/[slug]" />
              <Stack.Screen name="sync" />
              <Stack.Screen name="configuracoes" />
              <Stack.Screen name="lixeira" />
              <Stack.Screen name="calendario" />
              <Stack.Screen name="revisao" />
              <Stack.Screen name="amigos" />
              <Stack.Screen name="pessoa" />
              <Stack.Screen name="comunidade/index" />
              <Stack.Screen name="comunidade/[id]" />
              <Stack.Screen name="biblioteca/index" />
              <Stack.Screen name="planos" />
              <Stack.Screen name="cardapio" />
              <Stack.Screen name="organizar-treinos" />
              <Stack.Screen name="biblioteca/[id]" />
              <Stack.Screen name="pomodoro" />
              <Stack.Screen name="recompensas" />
              <Stack.Screen name="estabulo" />
              <Stack.Screen name="alunos/[id]" />
              <Stack.Screen name="automacoes/index" />
              <Stack.Screen name="automacoes/[id]" />
              <Stack.Screen name="automacao/[id]" />
              <Stack.Screen name="processos/index" />
              <Stack.Screen name="processos/[id]" />
              <Stack.Screen name="processos/instancia/[id]" />
              <Stack.Screen name="templates" options={{ presentation: 'modal' }} />
              <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
              {/* Painel da tarefa: o Sheet desenha o painel e a animação; a lista atrás continua viva */}
              <Stack.Screen
                name="task/[id]"
                options={{ presentation: 'transparentModal', animation: 'none' }}
              />
              {/* Ficha de leitura da tarefa (ES1): o mesmo painel, sem edição */}
              <Stack.Screen
                name="ler/[id]"
                options={{ presentation: 'transparentModal', animation: 'none' }}
              />
              <Stack.Screen
                name="task/new"
                options={{ presentation: 'transparentModal', animation: 'none' }}
              />
              {/* Lançamento de gasto (V9): o mesmo painel da tarefa */}
              <Stack.Screen
                name="gasto/[id]"
                options={{ presentation: 'transparentModal', animation: 'none' }}
              />
              <Stack.Screen
                name="modos"
                options={{ presentation: 'transparentModal', animation: 'none' }}
              />
              {/* Clima (V18): previsão e busca de cidade, o mesmo painel */}
              <Stack.Screen
                name="clima"
                options={{ presentation: 'transparentModal', animation: 'none' }}
              />
              <Stack.Screen
                name="capture"
                options={{ presentation: 'transparentModal', animation: 'fade' }}
              />
              <Stack.Screen name="batch" options={{ presentation: 'modal' }} />
              <Stack.Screen name="compartilhar" options={{ presentation: 'modal' }} />
              <Stack.Screen name="clip" />
              <Stack.Screen name="treino/[id]" options={{ presentation: 'fullScreenModal' }} />
            </Stack>
            {!wide && !onboarding && <SyncDot floating />}
            {/* D260: nas telas com a barra de baixo, o timer fica encaixado nela (components/tab-bar) */}
            {!onboarding && (wide || !isTabPath(pathname)) && <TimerBar floating />}
            {!onboarding && <WorkoutInviteBanner />}
            {/* ESCOPO_V8: virada do dia ("o que você fez ontem?"), morte e celebrações do modo Completo */}
            {!onboarding && <GameGate />}
            {!onboarding && <GameCelebrations />}
            <GameVocab />
            {!onboarding && <ReminderScheduler />}
          </View>
          {/* V5 §4: aceite dos termos (conta antiga ou versão nova), por cima de tudo */}
          <ConsentGate />
        </View>
      </NewMenuProvider>
    </CommandPaletteProvider>
  );
}

/** Recorte da extensão (OB15) que esperou o login: depois de entrar, vai para a tela dele */
function useStashedClip() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== '/clip' && hasStashedClip()) router.replace('/clip');
  }, [pathname]);
}

/** Conta nova (sem onboarded_at) vai para a introdução de 3 passos. Devolve se está nela. */
function useOnboarding() {
  const profile = useProfile();
  const pathname = usePathname();
  // Só com o perfil buscado agora: o do cache do disco pode ser de antes de concluir a introdução
  const pending = profile.isFetchedAfterMount && !!profile.data && !profile.data.onboarded_at;
  useEffect(() => {
    if (pending && pathname !== '/onboarding') router.replace('/onboarding');
  }, [pending, pathname]);
  return pathname === '/onboarding';
}
