import { expect, test } from '@playwright/test';

import { type Page } from '@playwright/test';

import { openTab, shown, signUp } from './helpers';

// ESCOPO_V18 (clima), com WEATHER_PROVIDER=fake no supabase/functions/.env: a previsão é sempre a
// mesma (amanhã 80% de chuva, 16 dias a partir de hoje).
test('clima: escolher a cidade, ver o painel e a folha', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await signUp(page, testInfo);

  // Convite único na Hoje
  await expect(shown(page, 'Ver o tempo aqui?')).toBeVisible();
  await page
    .getByRole('group', { name: 'Ver o tempo aqui?' })
    .getByRole('button', { name: 'Escolher cidade' })
    .click();
  await page.getByRole('textbox', { name: 'Cidade' }).fill('pelotas');
  await page.getByRole('button', { name: 'Pelotas, Rio Grande do Sul, Brasil' }).click();

  // O painel aparece com o tempo de agora (modo fake: 24°, parcialmente nublado)
  const panel = page.getByRole('button', {
    name: /^Previsão do tempo em Pelotas: parcialmente nublado, 24°/,
  });
  await expect(panel).toBeVisible();
  await expect(shown(page, 'Ver o tempo aqui?')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('hoje.png') });

  // Folha: 16 dias, o 8º em diante "previsão distante", e a atribuição
  await panel.click();
  await expect(shown(page, 'Próximos 16 dias')).toBeVisible();
  await expect(shown(page, 'previsão distante')).toHaveCount(9);
  await expect(page.getByRole('link', { name: 'Dados: Open-Meteo.com' })).toBeVisible();
  await expect(shown(page, 'chance de chuva 80% · 12,4 mm').first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('folha.png'), fullPage: true });

  // Sem internet: a última previsão continua, apagada e com a idade, sem erro
  await page.context().setOffline(true);
  await expect(shown(page, /^atualizado há \d+ (min|h)$/).first()).toBeVisible();
  await expect(shown(page, 'Próximos 16 dias')).toBeVisible();
  await expect(shown(page, 'Previsão indisponível agora.')).toHaveCount(0);
  await page.context().setOffline(false);
});

test('clima: "Agora não" some para sempre e nada de clima sem cidade', async ({
  page,
}, testInfo) => {
  await signUp(page, testInfo);
  await expect(shown(page, 'Ver o tempo aqui?')).toBeVisible();
  const saved = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/profiles') && r.request().method() === 'PATCH',
  );
  await page
    .getByRole('group', { name: 'Ver o tempo aqui?' })
    .getByRole('button', { name: 'Agora não' })
    .click();
  await saved;
  await expect(shown(page, 'Ver o tempo aqui?')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hoje' }).first()).toBeVisible();
  await expect(shown(page, 'Ver o tempo aqui?')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Previsão do tempo em/ })).toHaveCount(0);
});

async function chooseCity(page: Page) {
  await page
    .getByRole('group', { name: 'Ver o tempo aqui?' })
    .getByRole('button', { name: 'Escolher cidade' })
    .click();
  await page.getByRole('textbox', { name: 'Cidade' }).fill('pelotas');
  const saved = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/profiles') && r.request().method() === 'PATCH',
  );
  await page.getByRole('button', { name: 'Pelotas, Rio Grande do Sul, Brasil' }).click();
  await saved;
}

// WX4: amanhã (modo fake) tem 80% de chuva
const TOMORROW = /^Previsão: chuva, mín 17°, máx 23°, chance de chuva 80%/;

test('clima: previsão ao planejar e "chuva provável" só ao ar livre', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await signUp(page, testInfo);
  await chooseCity(page);
  await openTab(page, 'Caixa de entrada');
  const stamp = `${testInfo.project.name} ${Date.now()}`;
  const outdoor = `Churrasco ${stamp}`;
  const plain = `Mercado ${stamp}`;
  const input = page.getByRole('textbox', { name: 'Nova tarefa' });

  // Captura: "amanhã" já mostra a previsão do dia
  await input.fill(`${outdoor} amanhã`);
  await expect(page.getByLabel(TOMORROW)).toBeVisible();
  await input.press('Enter');
  await input.fill(`${plain} amanhã`);
  await input.press('Enter');
  await expect(page.getByRole('button', { name: `Detalhes de ${plain}` })).toBeVisible();
  // Tarefa comum: nada na linha
  await expect(page.getByLabel(TOMORROW)).toHaveCount(0);

  // Painel: os 7 dias com a previsão, e "Ao ar livre"
  await page.getByRole('button', { name: `Detalhes de ${outdoor}` }).click();
  await expect(page.getByRole('group', { name: 'Previsão para o dia' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Amanhã: Previsão: chuva/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const saved = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/tasks') && r.request().method() === 'PATCH',
  );
  await page.getByRole('switch', { name: 'Ao ar livre' }).click();
  await saved;
  await expect(page.getByLabel(/chance de chuva 80%\. chuva provável/).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('painel.png') });
  await page.keyboard.press('Escape');

  // Linha: só a ao ar livre mostra, com "chuva provável" (sem vermelho: o texto é o neutro)
  await expect(page.getByLabel(/chance de chuva 80%\. chuva provável/)).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath('linhas.png') });
});
