import type { WorkspaceSvg } from 'blockly/core';
import { useEffect, useLayoutEffect } from 'react';
import type { LearnerProfile } from '../../game/assistant/profile';
import { setCodeLanguage } from '../../game/i18n';
import { routeKey, type Level } from '../../game/learningPath';
import type { BuildingType } from '../../game/sim/defs';
import type { GameWorld } from '../../game/sim/world';
import { useGame } from '../../game/store';
import { BuildingTerminal } from '../../game/ui/terminals/BuildingTerminal';
import { Terminal } from '../../game/ui/terminals/Terminal';
import { buildingOf, cartOf, stage } from '../stage/director';

export const WHO = {
  kid: { name: 'عمرو', age_band: 'under_10', experience: 'first_time' },
  adult: { name: 'نور', age_band: '18_plus', experience: 'first_time' },
  pro: { name: 'نور', age_band: '18_plus', experience: 'programmer' },
} satisfies Record<string, LearnerProfile>;

type Director = NonNullable<ReturnType<typeof useGame.getState>['director']>;

/** The stage is a Free Play city; for the 16-material job the terminal must know it is in chapter 3. */
function inLesson(director: Director, objective: string): Director {
  return Object.create(director, {
    s: {
      value: { ...director.s, phase: 'mission', missionIndex: 2, hintLevel: 0, pendingLesson: undefined },
    },
    mission: { value: { id: '3' } },
    view: {
      value: (w: GameWorld) => ({
        ...director.view(w),
        objectives: [{ id: objective, current: true, text: '' }],
      }),
    },
  }) as Director;
}

/**
 * The game's own code terminal, open on the cart that is driving behind it. Nothing here is drawn for
 * the talk: the learner and their level pick the editor exactly as they do in the game, the running
 * step lights up, and the presenter can edit and press Run.
 */
export function RealEditor({
  who,
  level,
  arabic = false,
  lesson,
  building,
  className = '',
}: {
  who: keyof typeof WHO;
  /** 0 cards, 1 blocks, 2 blocks with code, 3 guided code, 4 code. */
  level: Level;
  arabic?: boolean;
  /** Objective id of the chapter 3 lesson the program belongs to; without it, Free Play. */
  lesson?: 'loop';
  /** Opens the code of this building instead of the cart's. */
  building?: BuildingType;
  className?: string;
}) {
  const open = useGame((s) => s.terminalMachineId !== null || s.terminalBuildingId !== null);
  useLayoutEffect(() => {
    const w = stage.world;
    if (!w) return;
    const { director, settings } = useGame.getState();
    const profile = WHO[who];
    const path = director?.s.learningPath;
    if (path) {
      // `handledTask`: a brand new idea normally starts one rung lower; the talk shows the rung it names.
      const key = routeKey(profile);
      path.decisions[key] = { ...path.decisions[key], level, handledTask: lesson ?? 'cart-free' };
    }
    w.flags.add('text_editing');
    w.flags.add('cart_block_intro');
    w.library.add('loops');
    setCodeLanguage(arabic ? 'ar' : 'en');
    document.documentElement.style.setProperty('--ui-scale', '1.55');
    document.documentElement.classList.toggle('is-ar-code', arabic);
    useGame.setState({
      profile,
      terminalMachineId: building ? null : cartOf(w).id,
      terminalBuildingId: building ? (buildingOf(building)?.id ?? null) : null,
      assistantOpen: false,
      toolboxOpen: false,
      director: director && lesson ? inLesson(director, lesson) : director,
      codeTextMode: level === 4,
      settings: { ...settings, codeLanguage: arabic ? 'ar' : 'en' },
    });
    return () => {
      setCodeLanguage('en');
      document.documentElement.classList.remove('is-ar-code');
      document.documentElement.style.setProperty('--ui-scale', '1');
      useGame.setState((s) => ({
        terminalMachineId: null,
        terminalBuildingId: null,
        director,
        toolboxOpen: false,
        assistantOpen: false,
        settings: { ...s.settings, codeLanguage: 'en' },
      }));
    };
  }, [who, level, arabic, lesson, building]);
  // Blocks open at a size made for a desk; the back row needs them bigger.
  useEffect(() => {
    if (level < 1 || level > 3) return;
    const id = window.setInterval(() => {
      void import('blockly/core').then((B) => {
        const ws = B.getMainWorkspace() as WorkspaceSvg | null;
        const top = ws?.getTopBlocks(true)[0];
        if (!ws?.rendered || !top || ws.scale > 1.1) return;
        window.clearInterval(id);
        ws.setScale(1.2);
        ws.centerOnBlock(top.id);
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [level]);
  if (!open || !stage.world) return null;
  return (
    <div className={`pz-real is-l${level} ${className}`}>
      {building ? <BuildingTerminal world={stage.world} /> : <Terminal world={stage.world} />}
    </div>
  );
}
