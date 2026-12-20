import { expect, test } from '@playwright/test';

test('Child can defer or accept a preview without unlocking text editors in Chapter 4', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/game.html');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30000 });
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { jumpToChapter } = await load('/src/game/session.ts');
    const { useGame } = await load('/src/game/store.ts');
    const { openCode } = await load('/src/game/ui/actions.ts');
    jumpToChapter('4');
    useGame.setState({ profile: { name: null, age_band: 'under_10', experience: 'first_time' } });
    const { world } = useGame.getState();
    world.dialogue = [];
    openCode(world, world.machines.find((m: { name: string }) => m.name === 'Cart-1').id);
  });
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  await expect(tab('Blocks')).toHaveAttribute('aria-selected', 'true', { timeout: 20000 });
  await page.getByText('+ Repeat route', { exact: true }).click();
  await page.getByLabel('Trip count').selectOption('4');
  await expect(tab('Guided')).toHaveCount(0);
  await expect(tab('Code')).toHaveCount(0);
  await expect(page.locator('.code-peek')).toHaveCount(0);
  await expect(page.getByLabel('Trip count')).toHaveValue('4');
  await page.locator('.terminal .run-btn').click();
  await page.evaluate(async () => {
    const path = '/src/game/store.ts';
    const { useGame } = await import(/* @vite-ignore */ path);
    const { world, director } = useGame.getState();
    for (let i = 0; i < 10000; i++) {
      world.dialogue = [];
      world.tick();
      if (
        director.s.objectiveIndex === 1 &&
        !director.s.pendingLesson &&
        world.program(world.machines.find((m: { name: string }) => m.name === 'Cart-1').programId).name ===
          'Trip counter'
      )
        break;
    }
    useGame.getState().bump();
  });
  await expect(page.getByText('+ Start counter', { exact: true })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'Got it', exact: true }).click();
  await expect(tab('Guided')).toHaveCount(0);
  await expect(tab('Code')).toHaveCount(0);
  await page.getByRole('button', { name: 'Maybe later' }).click({ timeout: 15000 });
  await expect(page.locator('.code-peek')).toHaveCount(0);
  await page.getByRole('button', { name: 'Review HUB suggestion' }).click();
  await page.getByRole('button', { name: 'Try it' }).click();
  await expect(page.locator('.code-peek')).toBeVisible();
  await page.getByText('+ Start counter', { exact: true }).click();
  await page.getByText('+ Count trip', { exact: true }).click();
  await page.locator('.pilot-row select').last().selectOption('say trips');
  await expect(page.locator('.pilot-work pre')).toContainText('set trips to trips + 1');
  await page.locator('.terminal .run-btn').click();
  await page.evaluate(async () => {
    const path = '/src/game/store.ts';
    const { useGame } = await import(/* @vite-ignore */ path);
    const { world } = useGame.getState();
    for (let i = 0; i < 10000; i++) {
      world.dialogue = [];
      world.tick();
      if (
        world.program(world.machines.find((m: { name: string }) => m.name === 'Cart-1').programId).name ===
        'Hub route'
      )
        break;
    }
    useGame.getState().bump();
  });
  await page.getByRole('button', { name: 'Got it', exact: true }).click({ timeout: 10000 });
  await page.getByLabel('If Hub is full').selectOption('stop');
  await expect(page.locator('.pilot-work pre')).toContainText('if hub is full:');
  await expect(page.locator('.pilot-work pre')).toContainText('else:');
  await expect(tab('Guided')).toHaveCount(0);
  await expect(tab('Code')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Chapter 3 chooses Cards, Blocks or Code on the repaired hauler', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/game.html');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30000 });
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { jumpToChapter } = await load('/src/game/session.ts');
    const { useGame } = await load('/src/game/store.ts');
    const { openCode } = await load('/src/game/ui/actions.ts');
    jumpToChapter('3');
    useGame.setState({
      profile: { name: null, age_band: 'under_10', experience: 'first_time' },
      briefOpen: false,
    });
    const { world } = useGame.getState();
    const cart = world.machines.find((m: { name: string }) => m.name === 'Hauler');
    world.heroShutDown(cart.id);
    for (let i = 0; i < 3000 && cart.state !== 'broken'; i++) {
      world.dialogue = [];
      world.tick();
    }
    world.heroInteract({ kind: 'machine', id: cart.id });
    for (let i = 0; i < 3000 && cart.name !== 'Cart-1'; i++) {
      world.dialogue = [];
      world.tick();
    }
    if (cart.name !== 'Cart-1') throw Error('Hauler repair failed');
    openCode(world, cart.id);
  });
  const active = page.locator('.pilot-tabs [aria-selected=true]');
  await expect(active).toHaveText('Cards', { timeout: 15000 });
  await expect(
    page.locator('.pilot-tabs [role=tab]').filter({ hasText: /^(Blocks|Guided|Code)$/ }),
  ).toHaveCount(0);
  await expect(page.locator('.code-peek, .pilot-coach button')).toHaveCount(0);
  for (const [experience, expected] of [
    ['first_time', 'Blocks'],
    ['programmer', 'Code'],
  ]) {
    await page.evaluate(async (exp) => {
      const path = '/src/game/store.ts';
      const { useGame } = await import(/* @vite-ignore */ path);
      useGame.setState({ profile: { name: null, age_band: '14_17', experience: exp } });
    }, experience);
    await expect(active).toHaveText(expected);
  }
});
