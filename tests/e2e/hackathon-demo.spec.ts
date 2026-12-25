import { expect, test } from '@playwright/test';

test('Hackathon Demo: Scrap Picking, Signal Match, Power Path & Demo Reset all work end-to-end', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes("WebSocket connection to 'ws://127.0.0.1:8787")) {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  await page.goto('/game.html');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Hackathon Demo/i }).click();

  await expect(page.getByText(/HACKATHON DEMO · 0\/6/i)).toBeVisible({ timeout: 10_000 });

  // 1. Scrap Picking: walk hero to nearest scrap pile and verify overlapping scrap-heap opens
  await page.evaluate(() => {
    const st = (window as unknown as { __reboot: { getState: () => { world: any } } }).__reboot.getState();
    const w = st.world;
    const nodes = w.nodes.filter((n: any) => n.kind === 'materials' && n.amount > 0);
    nodes.sort((a: any, b: any) => Math.hypot(a.x - w.hero.x, a.z - w.hero.z) - Math.hypot(b.x - w.hero.x, b.z - w.hero.z));
    w.heroInteract({ kind: 'node', id: nodes[0].id });
  });

  await expect(page.getByRole('heading', { name: 'Scrap Picking' })).toBeVisible({ timeout: 25_000 });
  const pieces = page.locator('.scrap-piece');
  await expect(pieces).toHaveCount(9);
  for (let i = 0; i < 4; i++) {
    await pieces.nth(i).click();
  }
  await page.getByRole('button', { name: /Grab \(4\/4\)/i }).click();
  await expect(page.getByRole('heading', { name: 'Scrap Picking' })).toHaveCount(0, { timeout: 10_000 });

  // Deliver carried materials to Camp Supply Crate (warehouse)
  await page.evaluate(() => {
    const st = (window as unknown as { __reboot: { getState: () => { world: any } } }).__reboot.getState();
    const w = st.world;
    const crate = w.buildings.find((b: any) => b.type === 'warehouse');
    w.hero.x = crate.accessX;
    w.hero.z = crate.accessZ;
    w.heroInteract({ kind: 'building', id: crate.id });
  });
  await page.waitForTimeout(400);

  // 2. Signal Match: interact with damaged Scout Buggy and solve Levels 1 & 2
  await page.evaluate(() => {
    const st = (window as unknown as { __reboot: { getState: () => { world: any } } }).__reboot.getState();
    const w = st.world;
    w.hero.x = w.rover.x + 1;
    w.hero.z = w.rover.z + 1;
    w.toggleRover();
  });

  await expect(page.getByRole('heading', { name: 'Signal Match' })).toBeVisible({ timeout: 10_000 });
  // Level 1: board starts empty; place tray chips into slots
  for (const [chipName, slotNum] of [
    ['Tray chip 1, 3', 1],
    ['Tray chip 5', 2],
    ['Tray chip 2', 3],
    ['Tray chip 4, 6', 4],
  ] as const) {
    await page.getByRole('button', { name: chipName, exact: true }).click();
    await page.getByRole('button', { name: `Empty slot ${slotNum}`, exact: true }).click();
  }
  await page.getByRole('button', { name: /Next Signal/i }).click();

  // Level 2: place tray chips into slots
  for (const [chipName, slotNum] of [
    ['Tray chip 1, 3', 1],
    ['Tray chip 5', 2],
    ['Tray chip 2', 3],
    ['Tray chip 3, 6', 4],
    ['Tray chip 1, 4', 5],
    ['Tray chip 6', 6],
  ] as const) {
    await page.getByRole('button', { name: chipName, exact: true }).click();
    await page.getByRole('button', { name: `Empty slot ${slotNum}`, exact: true }).click();
  }
  await page.getByRole('button', { name: /Start Buggy!/i }).click();
  await expect(page.getByRole('heading', { name: 'Signal Match' })).toHaveCount(0, { timeout: 10_000 });

  // 3. Power Path: interact with Battery Bank (substation) and solve Levels 1, 2, 3
  await page.evaluate(() => {
    const st = (window as unknown as { __reboot: { getState: () => { world: any } } }).__reboot.getState();
    const w = st.world;
    const sub = w.buildings.find((b: any) => b.type === 'substation');
    w.hero.x = sub.accessX;
    w.hero.z = sub.accessZ;
    w.heroInteract({ kind: 'building', id: sub.id });
  });

  await expect(page.getByRole('heading', { name: 'Power Path' })).toBeVisible({ timeout: 10_000 });
  const powTiles = page.locator('.pow-tile');
  // Level 1: place tray tiles into empty grid slots (0, 1, 4, 7, 8)
  for (const idx of [0, 1, 4, 7, 8]) {
    await powTiles.nth(idx).click();
  }
  await page.getByRole('button', { name: /Next Circuit/i }).click();

  // Level 2: place tray corner tiles along the lower +1 route (3, 6, 8, 5)
  for (const idx of [3, 6, 8, 5]) {
    await powTiles.nth(idx).click();
  }
  await page.getByRole('button', { name: /Next Circuit/i }).click();

  // Level 3: place +1 into Socket 1 (idx 1), x2 into Socket 2 (idx 4)
  await powTiles.nth(1).click();
  await powTiles.nth(4).click();
  await page.getByRole('button', { name: /Power Up Camp!/i }).click();
  await expect(page.getByRole('heading', { name: 'Power Path' })).toHaveCount(0, { timeout: 10_000 });

  // 4. World Incidents: Runaway Irrigation -> Unauthorized Access -> Signal Intrusion
  await page.evaluate(() => {
    const st = (window as unknown as { __reboot: { getState: () => { world: any } } }).__reboot.getState();
    const w = st.world;
    const cart = w.machines.find((m: any) => m.name === 'Cart-1') ?? w.machines[0];
    w.emit({ type: 'delivered', x: cart.x, z: cart.z, kind: 'materials', amount: 1, by: cart.id });
  });
  await expect(page.getByRole('heading', { name: 'Runaway Irrigation' })).toBeVisible({ timeout: 10_000 });

  // Run broken irrigation code -> verify error + settler reaction, then fix and advance
  await page.locator('.bughunt-panel').getByRole('button', { name: 'Run' }).click();
  await expect(page.getByText(/Plot A is still flooding/i)).toBeVisible({ timeout: 10_000 });
  await page.locator('.inc-code-editor').fill('if moisture < 100:\n    pump water\nelse:\n    stop');
  await page.locator('.bughunt-panel').getByRole('button', { name: 'Run' }).click();
  await page.getByRole('button', { name: /Next Incident/i }).click({ timeout: 10_000 });

  // Unauthorized Access
  await expect(page.getByRole('heading', { name: 'Unauthorized Access' })).toBeVisible({ timeout: 10_000 });
  await page.locator('.inc-code-editor').fill('if device is authorized:\n    open\nelse:\n    block');
  await page.locator('.bughunt-panel').getByRole('button', { name: 'Run' }).click();
  await page.getByRole('button', { name: /Next Incident/i }).click({ timeout: 10_000 });

  // Signal Intrusion
  await expect(page.getByRole('heading', { name: 'Signal Intrusion' })).toBeVisible({ timeout: 10_000 });
  await page.locator('.inc-code-editor').fill('if msg.source is valid:\n    run cmd\nelse:\n    ignore');
  await page.locator('.bughunt-panel').getByRole('button', { name: 'Run' }).click();
  await page.getByRole('button', { name: /Resolve & Close/i }).click({ timeout: 10_000 });

  // 5. Demo Reset (Alt+R)
  await page.keyboard.press('Alt+r');
  await expect(page.getByText(/HACKATHON DEMO · 0\/6/i)).toBeVisible({ timeout: 10_000 });
  expect(errors).toEqual([]);
});
