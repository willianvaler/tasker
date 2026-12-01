import { expect, test } from '@playwright/test';

import { shown, signUp } from './helpers';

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
