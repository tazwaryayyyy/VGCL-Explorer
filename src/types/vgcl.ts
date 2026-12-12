export type SubtypeId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type ClusterId =
  | 'FC_01_MICRO_CORRECTNESS'
  | 'FC_02_SCALE_DIVERGENCE'
  | 'FC_03_TERMINATION'
  | 'FC_04_BOUNDS_VIOLATION'
  | 'FC_05_RESOURCE_FAILURE'
  | 'FC_06_FORMAT_CONTRACT'
  | 'FC_07_STATE_INCONSISTENCY'
  | 'FC_08_UNKNOWN';

export type ProvenanceStatus =
  | 'Implemented'
  | 'Pre-registered'
  | 'Measured'
  | 'Illustrative'
  | 'Not recorded'
  | 'Unspecified';

export interface SourceReference {
  repository: string;
  commit: string;
  file: string;
  symbol?: string;
  line?: number;
}

export interface ClusterSpec {
  id: ClusterId;
  shortCode: string;
  name: string;
  classifierPrecedence: number;
  observableCondition: string;
  observableSymptom: string;
  compatibleSubtypes: SubtypeId[];
  provenanceStatus: ProvenanceStatus;
  source: SourceReference;
  compatibilitySource: SourceReference;
}

export interface SubtypeSpec {
  id: SubtypeId;
  name: string;
  domainSummary: string;
  compatibleClusters: ClusterId[];
  provenanceStatus: ProvenanceStatus;
  source: SourceReference;
}

export type ExecutionZoneId =
  | 'local_gen_verify'
  | 'remote_probing'
  | 'local_ingestion'
  | 'training_eval';

export interface PipelineParameter {
  name: string;
  value: string;
  provenanceStatus: ProvenanceStatus;
  source: SourceReference;
}

export interface PipelineStepSpec {
  id: string;
  zone: ExecutionZoneId;
  orderInZone: number;
  title: string;
  executionContext: 'Local Sandbox' | 'Remote Inference' | 'Local Ledger' | 'Pre-registered Compute';
  purpose: string;
  rules: string[];
  acceptanceConditions: string[];
  rejectionConditions: string[];
  infrastructureFailureHandling: string;
  fallbackHandling: string;
  parameters: PipelineParameter[];
  provenanceStatus: ProvenanceStatus;
  source: SourceReference;
}

export interface ExecutionZoneSpec {
  id: ExecutionZoneId;
  title: string;
  subtitle: string;
  executionEnvironment: string;
  provenanceStatus: ProvenanceStatus;
}

export interface ProtocolSnapshot {
  schemaVersion: string;
  upstreamRepository: string;
  upstreamCommit: string;
  explorerBaselineCommit: string;
  freezeDoc: string;
  reproducibilityDoc: string;
  scientificBoundaries: string[];
}

export type CurriculumPolicy = 'failure_targeted' | 'uniform_control';

export type ReplayBudgetMode = 'candidate_attempts' | 'primary_approvals';

/**
 * Persisted experiment ledger tracks accepted counts per subtype (from SQLite ledger).
 */
export type PersistedAcceptedCounts = Record<SubtypeId, number>;

/**
 * Fresh scheduler invocation counters initialized to zero at the start of each run.
 */
export interface SchedulerSubtypeCounter {
  attempts: number;
  approved: number;
}

export type SchedulerLocalState = Record<SubtypeId, SchedulerSubtypeCounter>;

export interface ReplayOutcomeTotals {
  rejected: number;
  fallbackAccepted: number;
}

export type ReplayOutcomeTotalsBySubtype = Record<SubtypeId, ReplayOutcomeTotals>;

export type CandidateAttemptOutcome =
  | 'primary_approved'
  | 'auxiliary_fallback'
  | 'rejected_verification'
  | 'rejected_probe_passed'
  | 'rejected_dedup'
  | 'infra_failure';

export type AttemptOutcomeInput =
  | {
      outcome: 'primary_approved';
      observedCluster: ClusterId;
    }
  | {
      outcome: 'auxiliary_fallback';
      observedCluster: ClusterId | null;
    }
  | {
      outcome:
        | 'rejected_verification'
        | 'rejected_dedup'
        | 'rejected_probe_passed'
        | 'infra_failure';
      observedCluster: null;
    };

export interface TargetedSelectionTrace {
  targetCluster: ClusterId;
  compatibleSubtypes: SubtypeId[];
  minAcceptedCountOverall: number;
  leastAcceptedStratum: SubtypeId[];
  stratumIntersection: SubtypeId[];
  usedFullCompatibleFallback: boolean;
  eligiblePool: SubtypeId[];
  neverAttemptedEligible: SubtypeId[];
  prioritizedNeverAttempted: boolean;
  weightsBySubtype: Partial<Record<SubtypeId, number>>;
  approvalRatesBySubtype: Partial<Record<SubtypeId, number>>;
  selectedSubtype: SubtypeId;
  randomDraw: number | null;
}

export interface UniformSelectionTrace {
  runAcceptedCountBefore: number;
  persistedAcceptedTotalBefore: number;
  roundRobinIndex: number;
  selectedSubtype: SubtypeId;
}

interface ReplayStepBase {
  stepIndex: number;
  policy: CurriculumPolicy;
  candidateId: string;
  selectedSubtype: SubtypeId;
  targetCluster: ClusterId | null;
  advancesAcceptedCounter: boolean;
  selectionDetail: TargetedSelectionTrace | UniformSelectionTrace;
  persistedAcceptedAfter: PersistedAcceptedCounts;
  schedulerLocalAfter: SchedulerLocalState;
  outcomeTotalsAfter: ReplayOutcomeTotalsBySubtype;
  cumulativeAttempts: number;
  cumulativePrimaryApprovals: number;
  cumulativeAuxiliary: number;
  cumulativeRejections: number;
  cumulativeInfraFailures: number;
}

export type ReplayStepRecord = ReplayStepBase & AttemptOutcomeInput;

export type ReplayStopReason = 'budget_reached' | 'safety_limit_reached';

export interface ReplayArmExecution {
  steps: ReplayStepRecord[];
  targetReached: boolean;
  stopReason: ReplayStopReason;
  completedAttempts: number;
  completedPrimaryApprovals: number;
}

export interface ReplayComparisonOutput {
  budgetMode: ReplayBudgetMode;
  budgetTarget: number;
  seed: number;
  targetCluster: ClusterId;
  initialAcceptedCounts: PersistedAcceptedCounts;
  targeted: ReplayArmExecution;
  uniform: ReplayArmExecution;
  targetedSteps: ReplayStepRecord[];
  uniformSteps: ReplayStepRecord[];
  syntheticOutcomeModelUsed: boolean;
  note: string;
}

export type BudgetStageId =
  | 'generation'
  | 'syntax_retry'
  | 'verification'
  | 'deduplication'
  | 'probing'
  | 'ingestion'
  | 'fine_tuning'
  | 'evaluation';

export type CanonicalBudgetMetricId =
  | 'gen_attempts'
  | 'gen_api_calls'
  | 'gen_compute_time'
  | 'retry_calls'
  | 'retry_fallbacks'
  | 'verify_oracle_attempts'
  | 'verify_phase_a_passes'
  | 'verify_phase_b_passes'
  | 'verify_compute_time'
  | 'dedup_submissions'
  | 'dedup_rejections'
  | 'probe_inferences'
  | 'probe_compute_time'
  | 'ingest_primary_accepted'
  | 'ingest_auxiliary'
  | 'ingest_rejected'
  | 'ft_tokens'
  | 'ft_optimizer_steps'
  | 'ft_gpu_hours'
  | 'eval_examples'
  | 'eval_inferences'
  | 'eval_compute_time';

export type MeasurementStatus = 'Measured' | 'Estimated' | 'Illustrative' | 'Not recorded';

export interface StageBudgetMetric {
  id: CanonicalBudgetMetricId;
  stage: BudgetStageId;
  condition: CurriculumPolicy;
  metricName: string;
  value: number | null;
  unit: string;
  status: MeasurementStatus;
  source: string;
  measurementStage: string;
  assumptionNote?: string;
}

export type ParityVerdict =
  | 'Measured match'
  | 'Estimated match'
  | 'Illustrative match'
  | 'Mismatched'
  | 'Not established';

export interface ParityAxisReport {
  id: string;
  axisName: string;
  targetedSummary: string;
  uniformSummary: string;
  verdict: ParityVerdict;
  rationale: string;
  toleranceRule: string;
}

export type ScenarioPresetId = 'neutral' | 'favourable' | 'adverse';

export type ScenarioAllocationMode = 'single_target' | 'eight_target_sweep';

export interface ScenarioConfiguration {
  modelVersion: 'vgcl.scenario.v2';
  preset: ScenarioPresetId | 'custom';
  allocationMode: ScenarioAllocationMode;
  targetCluster: ClusterId;
  targetedPerRunBudget: number;
  uniformPerRunBudget: number;
  learningResponseSlope: number;
  learningSaturationScale: number;
  attributionConfusionMatrix: number[][]; // 8x8 row-stochastic A_ij = P(observed j | actual i)
  transferAssumptionMatrix: number[][]; // 8x8 T_ij hypothetical effect of cluster i exposure on cluster j
}

export interface ScenarioClusterResult {
  clusterId: ClusterId;
  clusterShort: string;
  targetedExposurePerRun: number;
  uniformExposurePerRun: number;
  targetedRawGain: number;
  uniformRawGain: number;
  targetedAttributionAdjustedGain: number;
  uniformAttributionAdjustedGain: number;
  targetedWithinClusterContribution: number;
  targetedCrossClusterContribution: number;
  targetedNegativeTransferContribution: number;
  differenceFromZero: number;
  policyDelta: number;
}

export interface ScenarioSimulationOutput {
  isIllustrative: true;
  config: ScenarioConfiguration;
  budgetMatched: boolean;
  budgetMismatchNote: string | null;
  targetedSuiteExposure: number;
  uniformSuiteExposure: number;
  targetedExposureVector: number[];
  uniformExposureVector: number[];
  equations: string[];
  designNotes: string[];
  clusterResults: ScenarioClusterResult[];
  meanTargetedGain: number;
  meanUniformGain: number;
  meanPolicyDelta: number;
  sensitivity: {
    parameter: string;
    lowValueLabel: string;
    highValueLabel: string;
    deltaSwing: number;
  }[];
}

export interface EmpiricalFineTuningConfig {
  method: string;
  loraRank: number;
  loraAlpha: number;
  targetModules: string[];
  optimizer: string;
  learningRate: number;
  lrScheduler: string;
  warmupRatio: number;
  weightDecay: number;
  epochs: number;
  effectiveBatchSize: number;
}

export interface EmpiricalExperimentIdentity {
  runId: string;
  sourceRepository: string;
  commitSha: string;
  experimentFreezeRef: string;
  generatorModel: string;
  baseModel: string;
  tokenizerId: string;
  probePolicyHash: string;
  fineTuningConfig: EmpiricalFineTuningConfig;
  datasetSplitId: string;
  evaluationPolicy: string;
  exportedAt: string;
  probeDigestSha256?: string;
  evaluatorNotes?: string;
}

export interface EmpiricalConditionSummary {
  conditionId: string;
  policy: CurriculumPolicy;
  trainingSeed: number;
  targetCluster: ClusterId | null;
  curriculumManifestHash: string;
  candidateAttempts: number;
  primaryApprovals: number;
  trainingTokens: number | null;
  computeGpuHours: number | null;
}

export interface EmpiricalBaselineEvaluation {
  evaluationCluster: ClusterId;
  evaluationDataset: string;
  successes: number;
  trials: number;
}

export interface EmpiricalObservation {
  conditionId: string;
  policy: CurriculumPolicy;
  trainingSeed: number;
  interventionCluster: ClusterId | null;
  evaluationCluster: ClusterId;
  evaluationDataset: string;
  successes: number;
  trials: number;
}

export interface EmpiricalStageBudgetEntry {
  metricId: CanonicalBudgetMetricId;
  stage: BudgetStageId;
  condition: CurriculumPolicy;
  metricName: string;
  value: number | null;
  unit: string;
  status: MeasurementStatus;
  source: string;
  notes?: string;
}

export interface EmpiricalRunV3 {
  schemaVersion: 'vgcl.empirical.v3';
  experimentIdentity: EmpiricalExperimentIdentity;
  conditions: EmpiricalConditionSummary[];
  baselineEvaluations: EmpiricalBaselineEvaluation[];
  observations: EmpiricalObservation[];
  stageBudgets: EmpiricalStageBudgetEntry[];
}

export interface ProvenanceVerificationState {
  schemaValid: boolean;
  internallyConsistentAndSupplied: boolean;
  provenanceAuthenticated: false;
  authenticationNote: string;
}

export type EndpointTier = 'PRIMARY' | 'OFF_TARGET_CLUSTER';

export type StatisticalTestStatus =
  | 'Welch evaluated'
  | 'Insufficient sample size'
  | 'Zero variance'
  | 'Missing observations';

export type ConfirmatoryExperimentStatus =
  | 'Confirmatory'
  | 'Exploratory (non-confirmatory)'
  | 'Descriptive only'
  | 'Missing observations';

export interface EmpiricalClusterStatisticalRow {
  evaluationDataset: string;
  interventionCluster: ClusterId;
  evaluationCluster: ClusterId;
  endpointTier: EndpointTier;
  baselineRate: number | null;
  targetedSeeds: number[];
  uniformSeeds: number[];
  seedScheduleCompliant: boolean;
  budgetParityPassed: boolean;
  statisticalTestStatus: StatisticalTestStatus;
  confirmatoryStatus: ConfirmatoryExperimentStatus;
  targetedSeedRates: number[];
  uniformSeedRates: number[];
  targetedMean: number | null;
  targetedSd: number | null;
  uniformMean: number | null;
  uniformSd: number | null;
  absoluteDifference: number | null;
  cohensD: number | null;
  hedgesG: number | null;
  welchT: number | null;
  welchDf: number | null;
  rawPValue: number | null;
  holmAdjustedPValue: number | null;
  inferenceStatus: string;
}
