import { EmpiricalRunV2 } from '../types/vgcl';

export interface StatisticalAuditReport {
  seedsPerArm: { targeted: number; uniform: number };
  limitations: string[];
}

export function buildStatisticalAudit(run: EmpiricalRunV2): StatisticalAuditReport {
  const ftSeeds = new Set(
    run.conditions
      .filter((c) => c.policy === 'failure_targeted')
      .map((c) => c.trainingSeed),
  );
  const ucSeeds = new Set(
    run.conditions
      .filter((c) => c.policy === 'uniform_control')
      .map((c) => c.trainingSeed),
  );

  const limitations: string[] = [
    `Observed training seeds: ${ftSeeds.size} Failure-Targeted vs ${ucSeeds.size} Uniform Control (pre-registered design specifies 3 seeds per arm; small-n Welch tests have low statistical power).`,
    'Baseline subtraction M[k,j] = p_ft(E_j | C_k) - p_base(E_j) does not fold baseline binomial uncertainty into single-arm intervals; Explorer reports raw observation counts and two-arm seed comparisons without presenting single-arm Wilson bounds as full difference intervals.',
  ];

  if (ftSeeds.size < 3 || ucSeeds.size < 3) {
    limitations.push(
      'Fewer than 3 training seeds detected in one or both arms; confirmatory inference is incomplete.',
    );
  }

  return {
    seedsPerArm: { targeted: ftSeeds.size, uniform: ucSeeds.size },
    limitations,
  };
}
