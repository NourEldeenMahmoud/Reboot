import { it, expect } from 'vitest';
import { parseProgram } from '../../src/script';
import { CART1_SHUFFLED } from '../../src/game/content/scenario';
import { LESSON_PROGRAMS } from '../../src/game/content/missions';
import { readStack, writeStack, toolbox } from '../../src/game/ui/blockProgram';

it('round-trips the Cart-1 programs and nested control flow without dropping comments', () => {
  const programs = [
    CART1_SHUFFLED,
    LESSON_PROGRAMS.variables,
    LESSON_PROGRAMS.conditions,
    'set trips to 0\nrepeat 4 times:\n    go to scraps\n    pick up materials\n    go to hub\n    if hub is full:\n        stop\n    else:\n        drop all\n        set trips to trips + 1\n        say trips',
    'repeat 4 times:\n    go to scraps\n    pick up materials\n    go to building site\n    drop all',
  ];
  for (const source of programs) {
    const stack = readStack(source);
    const generated = writeStack(stack);
    expect(generated.source).toBe(source);
    expect(generated.missing).toBe(false);
    expect(parseProgram(generated.source).diagnostics).toEqual([]);
  }
});
it('detects missing blocks and maps active lines to connected pieces', () => {
  const root = readStack('repeat 4 times:\n    drop all');
  root.next!.block!.id = 'loop';
  root.next!.block!.inputs!.BODY.block!.id = 'drop';
  expect(writeStack(root).ids).toEqual(['loop', 'drop']);
  delete root.next!.block!.inputs!.BODY.block;
  expect(writeStack(root).missing).toBe(true);
  expect(writeStack(readStack('')).missing).toBe(true);
  expect(writeStack(readStack('if hub is full:\n    stop\nelse:')).missing).toBe(true);
});
it('offers pieces for the current lesson only', () => {
  expect(toolbox('order').contents.map((b) => b.type)).not.toContain('cart_repeat');
  expect(toolbox('variables').contents.map((b) => b.type)).toContain('cart_count');
  expect(toolbox('conditions').contents.map((b) => b.type)).toContain('cart_check');
  expect(toolbox('water').contents.map((b) => b.type)).toContain('cart_repeat');
  expect(toolbox('water').contents.map((b) => b.type)).not.toContain('cart_check');
});
