export type SubtypeId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type ClusterId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8';

export type PipelineStageId =
  | 'generation'
  | 'verification'
  | 'probing'
  | 'attribution'
  | 'eligibility';

export type CurriculumPolicy = 'failure_targeted' | 'uniform_control';

export interface SubtypeSpec {
  id: SubtypeId;
  label: string;
  domainSummary: string;
  compatibleClusters: ClusterId[];
  baselineApprovalRate: number;
  baseProbeFailRate: number;
}

export interface ClusterSpec {
  id: ClusterId;
  name: string;
  observableSymptom: string;
  group: 'structural' | 'semantic' | 'execution' | 'boundary';
}

export interface StageTraceExample {
  candidateId: string;
  subtype: SubtypeId;
  outcome: 'accepted' | 'rejected';
  summary: string;
  evidence: string;
}

export interface PipelineStageSpec {
  id: PipelineStageId;
  order: number;
  title: string;
  shortLabel: string;
  purpose: string;
  implementationRules: string[];
  acceptanceConditions: string[];
  rejectionConditions: string[];
  inputs: string[];
  outputs: string[];
  examples: StageTraceExample[];
}

export interface ProtocolSpecification {
  schemaVersion: string;
  sourceRepository: string;
  freezeNote: string;
  subtypes: SubtypeSpec[];
  clusters: ClusterSpec[];
  stages: PipelineStageSpec[];
  scientificBoundaries: string[];
}

export interface ReplayStep {
  step: number;
  policy: CurriculumPolicy;
  candidateId: string;
  selectedSubtype: SubtypeId;
  requestedCluster: ClusterId | null;
  selectionRationale: string;
  verified: boolean;
  baseModelFailedProbe: boolean;
  attributedCluster: ClusterId | null;
  primaryEligible: boolean;
  rejectionStage: PipelineStageId | null;
  rejectionReason: string | null;
  cumulativeAttempts: number;
  cumulativeApprovals: number;
  subtypeCounts: Record<SubtypeId, number>;
  clusterAcceptedCounts: Record<ClusterId, number>;
  clusterAttemptCounts: Record<ClusterId, number>;
}

export interface ReplayComparisonResult {
  seed: number;
  totalSteps: number;
  failureTargeted: ReplayStep[];
  uniformControl: ReplayStep[];
}

export interface BudgetMetricValue {
  value: number | null;
  unit: string;
  recordedAt: string | null;
  measurementNote: string;
}

export interface BudgetConditionRecord {
  condition: CurriculumPolicy;
  label: string;
  provenanceTag: string;
  generationAttempts: BudgetMetricValue;
  primaryApprovals: BudgetMetricValue;
  apiCalls: BudgetMetricValue;
  verificationCostUsd: BudgetMetricValue;
  probingCostUsd: BudgetMetricValue;
  trainingTokens: BudgetMetricValue;
  computeGpuHours: BudgetMetricValue;
}

export interface BudgetDataset {
  schemaVersion: string;
  datasetId: string;
  description: string;
  isSyntheticReference: boolean;
  missingPolicy: string;
  records: BudgetConditionRecord[];
}

export interface ScenarioParameters {
  attributionReliability: number; // 0.1 to 1.0
  learningEffectiveness: number; // 0.1 to 1.0
  withinClusterImprovement: number; // 0.05 to 0.60
  crossClusterTransfer: number; // 0.0 to 0.35
  negativeTransfer: number; // 0.0 to 0.25
  budgetSteps: number; // 40 to 240
  seed: number;
}

export interface ClusterTransferOutcome {
  clusterId: ClusterId;
  clusterName: string;
  failureTargetedGain: number;
  uniformControlGain: number;
  advantageDelta: number;
  ftAcceptedExposure: number;
  ucAcceptedExposure: number;
}

export interface ScenarioSimulationResult {
  isIllustrative: true;
  assumptions: string[];
  parameters: ScenarioParameters;
  transferMatrix: number[][]; // 8x8 matrix C1..C8 -> C1..C8
  clusterOutcomes: ClusterTransferOutcome[];
  meanFailureTargetedGain: number;
  meanUniformControlGain: number;
  netTransferAdvantage: number;
}

export interface EmpiricalClusterScore {
  clusterId: ClusterId;
  baselinePassRate: number;
  failureTargetedPassRate: number;
  uniformControlPassRate: number;
  sampleCount: number;
}

export interface EmpiricalRunExport {
  schemaVersion: 'vgcl.empirical.v1';
  runId: string;
  status: 'validated';
  provenance: {
    sourceRepository: string;
    commitSha: string;
    experimentFreezeRef: string;
    exportedAt: string;
    evaluatorNotes: string;
  };
  budgets: BudgetConditionRecord[];
  clusterEvaluations: EmpiricalClusterScore[];
}
