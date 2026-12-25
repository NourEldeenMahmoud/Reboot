import { describe, expect, it } from 'vitest';
import {
  computeScrapHaul,
  createScrapPileItems,
  sortRevealOrder,
} from '../../src/game/ui/panels/ScrapPickingMiniGame';
import {
  generateSignalLevel,
  RECONSTRUCTION_LEVELS,
  reconstructSignal,
  validateReconstruction,
} from '../../src/game/ui/panels/signalReconstruction';
import {
  chipPolarity,
  generatePowerLevel,
  getTilePorts,
  opPolarity,
  POWER_LEVELS,
  simulatePowerPath,
} from '../../src/game/ui/panels/PowerPathMiniGame';
import { useGame } from '../../src/game/store';
import { closeMiniGame, openMiniGame } from '../../src/game/ui/actions';
import { GameWorld } from '../../src/game/sim/world';
import { buildTerrainOracle } from '../../src/game/terrain';

describe('Hackathon Demo Mini-Games', () => {
  it('Scrap Picking generates items matching remaining amount, randomizes rarities, and reveals highest rarity last', () => {
    const items = createScrapPileItems(Math.random, 9);
    expect(items).toHaveLength(9);
    expect(items.every((i) => i.materials >= 1)).toBe(true);

    const revealed = sortRevealOrder([
      { ...items[0], rarity: 'legendary' },
      { ...items[0], rarity: 'common' },
      { ...items[0], rarity: 'rare' },
      { ...items[0], rarity: 'uncommon' },
    ]);
    expect(revealed[3].rarity).toBe('legendary');
  });

  it('Signal Reconstruction combines standard, overlapping, and masking fragments and solves all 5 levels', () => {
    // Level 1: Basic Pattern Matching
    const l1 = RECONSTRUCTION_LEVELS[0];
    expect(validateReconstruction(l1, [null, null]).status).toBe('incomplete');
    expect(validateReconstruction(l1, [l1.fragments[0], l1.fragments[1]]).status).toBe('incorrect');
    expect(validateReconstruction(l1, [l1.fragments[0], l1.fragments[2]]).status).toBe('correct');

    // Level 2: Multiple Fragments (with distractor)
    const l2 = RECONSTRUCTION_LEVELS[1];
    expect(validateReconstruction(l2, [l2.fragments[0], l2.fragments[2], l2.fragments[3]]).status).toBe('correct');

    // Level 3: Overlapping Patterns
    const l3 = RECONSTRUCTION_LEVELS[2];
    expect(validateReconstruction(l3, [l3.fragments[0], l3.fragments[1], l3.fragments[2]]).status).toBe('correct');

    // Level 4: Masking Fragments (removes only targeted line 55)
    const l4 = RECONSTRUCTION_LEVELS[3];
    const unmasked = reconstructSignal([l4.fragments[0], l4.fragments[1]]);
    expect(unmasked.result).toEqual([15, 35, 55, 80]);
    expect(validateReconstruction(l4, [l4.fragments[0], l4.fragments[1], l4.fragments[2]]).status).toBe('correct');
    expect(validateReconstruction(l4, [l4.fragments[0], l4.fragments[1], l4.fragments[3]]).status).toBe('incorrect');

    // Level 5: The Corrupted Sensor (overlapping + masking)
    const l5 = RECONSTRUCTION_LEVELS[4];
    expect(
      validateReconstruction(l5, [l5.fragments[0], l5.fragments[1], l5.fragments[2], l5.fragments[3]]).status,
    ).toBe('correct');
  });

  it('Power Path validates Level 1 path, Level 2 route choice (+1), and Level 3 order of operations (+1 then x2 = 4)', () => {
    // Level 1: starts with empty slots, one-way source/exit, placing route tiles produces value 1
    const l1 = POWER_LEVELS[0];
    expect(getTilePorts(l1.tiles[0])).toHaveLength(1);
    expect(getTilePorts(l1.tiles[8])).toHaveLength(1);
    const t1 = l1.tiles.map((t) => ({ ...t }));
    expect(simulatePowerPath(l1, t1).solved).toBe(false);
    t1[1] = { kind: 'corner', rot: 2 };
    t1[4] = { kind: 'straight', rot: 1 };
    t1[7] = { kind: 'corner', rot: 0 };
    const r1 = simulatePowerPath(l1, t1);
    expect(r1.solved).toBe(true);
    expect(r1.finalValue).toBe(1);

    // Color coding polarity: + is pos (green), - is neg (red)
    expect(chipPolarity('add1')).toBe('pos');
    expect(chipPolarity('mul2')).toBe('pos');
    expect(chipPolarity('sub1')).toBe('neg');
    expect(opPolarity({ kind: 'op-sub1', rot: 0 })).toBe('neg');
    expect(opPolarity({ kind: 'op-add1', rot: 0 })).toBe('pos');

    // Procedural generators produce valid structures
    expect(generatePowerLevel(1).tiles.some((t) => t.kind === 'source')).toBe(true);
    expect(generatePowerLevel(2).tiles.some((t) => t.kind === 'exit')).toBe(true);
    expect(generateSignalLevel(4).fragments.some((f) => f.kind === 'mask')).toBe(true);

    // Level 2: upper route gives 1 (not solved), lower route gives 2 (solved)
    const l2 = POWER_LEVELS[1];
    const t2Upper = l2.tiles.map((t) => ({ ...t }));
    t2Upper[3] = { kind: 'corner', rot: 3 }; // W-N
    t2Upper[5] = { kind: 'corner', rot: 0 }; // N-E
    const r2Upper = simulatePowerPath(l2, t2Upper);
    expect(r2Upper.reachedExit).toBe(true);
    expect(r2Upper.finalValue).toBe(1);
    expect(r2Upper.solved).toBe(false);

    const t2Lower = l2.tiles.map((t) => ({ ...t }));
    t2Lower[3] = { kind: 'corner', rot: 2 }; // S-W
    t2Lower[6] = { kind: 'corner', rot: 0 }; // N-E
    t2Lower[8] = { kind: 'corner', rot: 3 }; // W-N
    t2Lower[5] = { kind: 'corner', rot: 1 }; // E-S
    const r2Lower = simulatePowerPath(l2, t2Lower);
    expect(r2Lower.solved).toBe(true);
    expect(r2Lower.finalValue).toBe(2);

    // Level 3: +1 then x2 = 4 (solved); x2 then +1 = 3 (not solved)
    const l3 = POWER_LEVELS[2];
    const t3Right = l3.tiles.map((t) => ({ ...t }));
    t3Right[1].chip = 'add1';
    t3Right[4].chip = 'mul2';
    const r3Right = simulatePowerPath(l3, t3Right);
    expect(r3Right.solved).toBe(true);
    expect(r3Right.finalValue).toBe(4);

    const t3Wrong = l3.tiles.map((t) => ({ ...t }));
    t3Wrong[1].chip = 'mul2';
    t3Wrong[4].chip = 'add1';
    const r3Wrong = simulatePowerPath(l3, t3Wrong);
    expect(r3Wrong.reachedExit).toBe(true);
    expect(r3Wrong.finalValue).toBe(3);
    expect(r3Wrong.solved).toBe(false);
  });

  it('restores exact previous simulation speed and pause state when closing a mini-game', () => {
    const world = {
      paused: false,
      resume() {
        this.paused = false;
      },
    } as unknown as GameWorld;
    useGame.setState({ world, speed: 3, minigame: null, savedSimBeforeMiniGame: null });

    openMiniGame('signal-match');
    expect(world.paused).toBe(true);
    expect(useGame.getState().minigame).toBe('signal-match');

    closeMiniGame();
    expect(world.paused).toBe(false);
    expect(useGame.getState().speed).toBe(3);
    expect(useGame.getState().minigame).toBeNull();
  });

  it('matches card count to remaining pile amount, deducts 1 per picked item regardless of +100 reward, and separates 320/320 storage', () => {
    const pile70 = createScrapPileItems(Math.random, 70);
    expect(pile70).toHaveLength(70);
    expect(pile70.every((i) => i.materials <= 15)).toBe(true);

    const pile50 = createScrapPileItems(Math.random, 50);
    expect(pile50).toHaveLength(50);

    const food180 = createScrapPileItems(Math.random, 180, 'supplies');
    expect(food180).toHaveLength(180);
    expect(food180.every((i) => i.materials <= 15)).toBe(true);
    expect(food180.every((i) => i.labelKey.startsWith('mg.food.item.'))).toBe(true);

    const w = new GameWorld(buildTerrainOracle());
    const scrapNode = w.addNode('north scrap pile', 'materials', 10, 0, 70, 0);
    const foodNode = w.addNode('supply cache', 'supplies', -10, 0, 180, 0);

    // Picking 4 items that give +100 Materials only deducts 4 from the 70/70 pile -> 66/70
    expect(w.completeScrapPicking(scrapNode.id, 100, 4)).toBe(true);
    expect(scrapNode.amount).toBe(66);
    expect(w.hero.carrying).toEqual({ kind: 'materials', amount: 100 });

    const nextPile = w.getOrCreateScrapPile(scrapNode.id);
    expect(nextPile).toHaveLength(66);

    // Food pile pick: picking 4 items giving +80 Food deducts 4 from 180/180 -> 176/180
    expect(w.completeScrapPicking(foodNode.id, 80, 4)).toBe(true);
    expect(foodNode.amount).toBe(176);
    expect(w.hero.carrying).toEqual({ kind: 'supplies', amount: 80 });
    expect(w.flags.has('hero_gathered_supplies')).toBe(true);

    // Separate 320 Materials & 320 Food storage
    const matCrate = w.addBuilding('warehouse', -54, 8, 0, 'operational');
    matCrate.storageKind = 'materials';
    matCrate.storageCap = 320;
    const foodCrate = w.addBuilding('warehouse', -42, -10, 0, 'operational');
    foodCrate.storageKind = 'supplies';
    foodCrate.storageCap = 320;

    expect(w.storageCapacityFor('materials')).toBe(320);
    expect(w.storageCapacityFor('supplies')).toBe(320);
    expect(w.deliverTo(matCrate, 'supplies', 10, 'hero')).toBe(0);
    expect(w.deliverTo(foodCrate, 'materials', 10, 'hero')).toBe(0);
    expect(w.deliverTo(matCrate, 'materials', 100, 'hero')).toBe(100);
    expect(w.deliverTo(foodCrate, 'supplies', 80, 'hero')).toBe(80);
  });
});
