export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function normalizeAngle(angle: number): number {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function formatMinutesToClock(
  _actId: number,
  elapsedSecondsInAct: number,
  budgetMinutes: number,
  startMinutesFromMidnight: number
): string {
  const minsRemaining = Math.max(0, Math.round(budgetMinutes - elapsedSecondsInAct / 12));
  const totalMins = startMinutesFromMidnight + (budgetMinutes - minsRemaining);
  const h24 = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatCountdownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export interface TeamSkillVector {
  code: number;
  design: number;
  pitch: number;
  reliability: number;
}

export interface ComputedSkillCoverage {
  total: number;
  code: number;
  design: number;
  pitch: number;
  reliability: number;
}

/**
 * Rewards complementary specialists: each axis blends 65% peak teammate skill
 * with 35% squad average, scaled 0..100. Reserve provides a backup safety boost.
 */
export function computeSkillCoverageScore(
  teamSkills: TeamSkillVector[],
  reserveSkills?: TeamSkillVector | null
): ComputedSkillCoverage {
  if (teamSkills.length === 0) {
    return { total: 0, code: 0, design: 0, pitch: 0, reliability: 0 };
  }

  const blendAxis = (axis: keyof TeamSkillVector): number => {
    const vals = teamSkills.map((s) => clamp(s[axis], 0, 10));
    const maxVal = Math.max(...vals);
    const avgVal = vals.reduce((a, b) => a + b, 0) / vals.length;
    let score = (maxVal * 0.65 + avgVal * 0.35) * 10;
    if (reserveSkills) {
      const rScore = clamp(reserveSkills[axis], 0, 10) * 10;
      if (rScore > score) {
        score = score + (rScore - score) * 0.35;
      } else {
        score += axis === 'reliability' ? 4 : 2;
      }
    }
    return Math.round(clamp(score, 0, 100));
  };

  const code = blendAxis('code');
  const design = blendAxis('design');
  const pitch = blendAxis('pitch');
  const reliability = blendAxis('reliability');
  const total = Math.round(clamp(code * 0.32 + design * 0.22 + pitch * 0.22 + reliability * 0.24, 0, 100));

  return { total, code, design, pitch, reliability };
}
