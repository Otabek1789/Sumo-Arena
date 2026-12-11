import { validateBuild } from '@/core/catalog';
import type { PracticeSpec } from '@/content/lessons';
import { latestBuild, type GameStore } from '@/stores/game';

/** Amaliy topshiriq bajarilganini o'yin holatidan aniqlaydi. */
export function practiceDone(spec: PracticeSpec, s: GameStore): boolean {
  const valid = s.robots.map((r) => ({ r, build: latestBuild(r), check: validateBuild(latestBuild(r)) })).filter((x) => x.check.valid);
  switch (spec.kind) {
    case 'match_played':
      return s.stats.matches > 0;
    case 'mass':
      return valid.some((x) => (x.check.stats?.massG ?? 0) >= spec.minG);
    case 'robot_saved':
      return valid.some((x) => x.r.versions.length > 1);
    case 'sensors':
      return valid.some((x) => x.build.distanceSensors.length >= spec.distance && x.build.lineSensors.length >= spec.line);
    case 'win':
      return s.stats.botWins[spec.bot] > 0;
  }
}
