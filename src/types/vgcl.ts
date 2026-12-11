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
}

export interface ClusterSpec {
  id: ClusterId;
  shortCode: string;
  name: string;
  observableSymptom: string;
  compatibleSubtypes: SubtypeId[];
  provenanceStatus: ProvenanceStatus;
  source: SourceReference;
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

export interface SubtypeLedgerStats {
  attempts: number;
  accepted: number;
  rejected: number;
  fallbackAccepted: number;
}

export type LedgerState = Record<SubtypeId, SubtypeLedgerStats>;

export type CandidateAttemptOutcome =
  | 'primary_approved'
  | 'auxiliary_fallback'
  | 'rejected_verification'
  | 'rejected_probe_passed'
  | 'rejected_dedup'
  | 'infra_failure';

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
  acceptedCountBefore: number;
  roundRobinIndex: number;
  selectedSubtype: SubtypeId;
}

export interface ReplayStepRecord {
  stepIndex: number;
  policy: CurriculumPolicy;
  candidateId: string;
  selectedSubtype: SubtypeId;
  targetCluster: ClusterId | null;
  outcome: CandidateAttemptOutcome;
  observedCluster: ClusterId | null;
  advancesAcceptedCounter: boolean;
  selectionDetail: TargetedSelectionTrace | UniformSelectionTrace;
  ledgerAfter: LedgerState;
  cumulativeAttempts: number;
  cumulativePrimaryApprovals: number;
  cumulativeAuxiliary: number;
  cumulativeRejections: number;
  cumulativeInfraFailures: number;
}

export interface ReplayComparisonOutput {
  budgetMode: ReplayBudgetMode;
  budgetTarget: number;
  seed: number;
  targetCluster: ClusterId;
  initialLedger: LedgerState;
  targetedSteps: ReplayStepRecord[];
  uniformSteps: ReplayStepRecord[];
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

export type MeasurementStatus = 'Measured' | 'Estimated' | 'Not recorded';

export interface StageBudgetMetric {
  id: string;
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

export type ParityVerdict = 'Matched' | 'Mismatched' | 'Not established';

export interface ParityAxisReport {
  id: string;
  axisName: string;
  targetedSummary: string;
  uniformSummary: string;
  verdict: ParityVerdict;
  rationale: string;
}

export type ScenarioPresetId = 'neutral' | 'favourable' | 'adverse';

export interface ScenarioConfiguration {
  modelVersion: 'vgcl.scenario.v1';
  preset: ScenarioPresetId | 'custom';
  seed: number;
  targetedExposurePerCluster: number;
  uniformExposurePerCluster: number;
  learningResponseSlope: number;
  learningSaturationScale: number;
  attributionConfusionMatrix: number[][]; // 8x8 row-stochastic A_ij = P(observed j | actual i)
  transferAssumptionMatrix: number[][]; // 8x8 T_ij hypothetical effect of cluster i exposure on cluster j
}

export interface ScenarioClusterResult {
  clusterId: ClusterId;
  clusterShort: string;
  targetedRawGain: number;
  uniformRawGain: number;
  targetedAttributionAdjustedGain: number;
  uniformAttributionAdjustedGain: number;
  withinClusterContribution: number;
  crossClusterContribution: number;
  negativeTransferContribution: number;
  differenceFromZero: number;
  policyDelta: number;
}

export interface ScenarioSimulationOutput {
  isIllustrative: true;
  config: ScenarioConfiguration;
  equations: string[];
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

export interface EmpiricalExperimentIdentity {
  runId: string;
  sourceRepository: string;
  commitSha: string;
  experimentFreezeRef: string;
  generatorModel: string;
  baseModel: string;
  tokenizerId: string;
  probePolicyHash: string;
  fineTuningConfig: string;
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
  stage: BudgetStageId;
  condition: CurriculumPolicy;
  metricName: string;
  value: number | null;
  unit: string;
  status: MeasurementStatus;
  source: string;
  notes?: string;
}

export interface EmpiricalRunV2 {
  schemaVersion: 'vgcl.empirical.v2';
  experimentIdentity: EmpiricalExperimentIdentity;
  conditions: EmpiricalConditionSummary[];
  baselineEvaluations: EmpiricalBaselineEvaluation[];
  observations: EmpiricalObservation[];
  stageBudgets: EmpiricalStageBudgetEntry[];
}

export interface ProvenanceVerificationState {
  schemaValid: boolean;
  internallyConsistentAndSupplied: boolean;
  provenanceAuthenticated: false; // Local browser validator cannot independently authenticate remote provenance
  authenticationNote: string;
}

export interface EmpiricalClusterStatisticalRow {
  evaluationCluster: ClusterId;
  baselineRate: number;
  targetedSeedRates: number[];
  uniformSeedRates: number[];
  targetedMean: number;
  targetedSd: number;
  uniformMean: number;
  uniformSd: number;
  absoluteDifference: number;
  hedgesG: number | null;
  welchT: number | null;
  welchDf: number | null;
  rawPValue: number | null;
  holmAdjustedPValue: number | null;
  inferenceStatus: string;
}
