import { ExecutionZoneSpec, PipelineStepSpec } from '../types/vgcl';
import { PROTOCOL_SNAPSHOT } from './provenance';

const REPO = PROTOCOL_SNAPSHOT.upstreamRepository;
const COMMIT = PROTOCOL_SNAPSHOT.upstreamCommit;

export const EXECUTION_ZONES: ExecutionZoneSpec[] = [
  {
    id: 'local_gen_verify',
    title: 'Zone 1 · Local Generation & Verification',
    subtitle: 'Two-pass synthesis, quality gates, differential oracle verification, and ledger staging',
    executionEnvironment: 'Local host + isolated_executor.py sandbox',
    provenanceStatus: 'Implemented',
  },
  {
    id: 'remote_probing',
    title: 'Zone 2 · Remote Model Probing',
    subtitle: 'Frozen base-model evaluation, Pass@1 / mixed-decoding Pass@10 union, and FC_01–FC_08 classification',
    executionEnvironment: 'Remote GPU inference (Qwen2.5-1.5B-Instruct)',
    provenanceStatus: 'Implemented',
  },
  {
    id: 'local_ingestion',
    title: 'Zone 3 · Local Ingestion & Eligibility',
    subtitle: 'Digest validation, ledger reconciliation, and primary / auxiliary / rejected routing',
    executionEnvironment: 'Local reconciliation (merge_probe_results.py)',
    provenanceStatus: 'Implemented',
  },
  {
    id: 'training_eval',
    title: 'Zone 4 · Training & Evaluation (Pre-registered, Not Completed)',
    subtitle: 'Fine-tuning and controlled treatment-vs-control evaluation remain unexecuted',
    executionEnvironment: 'Pre-registered 3-seed protocol (not yet run)',
    provenanceStatus: 'Pre-registered',
  },
];

export const PIPELINE_STEPS: PipelineStepSpec[] = [
  // Zone 1: Local Generation & Verification (1..7)
  {
    id: 'local_candidate_generation',
    zone: 'local_gen_verify',
    orderInZone: 1,
    title: 'Two-Pass Candidate Generation',
    executionContext: 'Local Sandbox',
    purpose:
      'Generate a candidate problem statement, reference implementation, and test generator under either the failure-targeted or uniform control scheduler.',
    rules: [
      'Targeted mode fixes a target_cluster and selects a subtype from the least-accepted compatible stratum (with never-attempted priority and w_s = 1 + 0.5 r_s weighting).',
      'Uniform mode selects subtype in round-robin order A–F indexed by the invocation-local primary accepted count (accepted = 0 at run start, batch_size = 1).',
      'Uses the two-pass generation procedure separating problem/oracle synthesis from differential test generation.',
    ],
    acceptanceConditions: [
      'Both generation passes return structured candidate artifacts for the selected subtype.',
    ],
    rejectionConditions: [
      'Empty or unparseable model generation output.',
    ],
    infrastructureFailureHandling:
      'Upstream API transport failures are logged as infrastructure errors without incrementing accepted curriculum counts.',
    fallbackHandling:
      'If fallback synthesis is triggered later, provenance marks the candidate ineligible for primary curriculum admission.',
    parameters: [
      {
        name: 'Default batch size',
        value: '1 (serial)',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'targeted_generation.py',
          symbol: 'run_targeted_generation_pipeline',
          line: 545,
        },
      },
      {
        name: 'Weighting formula',
        value: 'w_s = 1 + 0.5 * r_s',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'targeted_generation.py',
          symbol: 'SubtypeScheduler.select',
          line: 249,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SubtypeScheduler.select',
      line: 249,
    },
  },
  {
    id: 'local_syntax_retry',
    zone: 'local_gen_verify',
    orderInZone: 2,
    title: 'Syntax Validation & Single Retry',
    executionContext: 'Local Sandbox',
    purpose:
      'Parse candidate Python code into ASTs and allow at most one component regeneration retry before recording fallback provenance.',
    rules: [
      'Checks syntax validity of generated problem reference and test harness.',
      'Permits at most 1 regeneration retry per failed syntax component.',
      'Records explicit fallback provenance if fallback recovery path is entered.',
    ],
    acceptanceConditions: [
      'Valid Python AST obtained within <= 1 retry without fallback.',
    ],
    rejectionConditions: [
      'Syntax errors persist after maximum retry budget.',
    ],
    infrastructureFailureHandling:
      'Local AST parser errors are deterministic candidate rejections, not infrastructure failures.',
    fallbackHandling:
      'Fallback-generated candidates are tagged and barred from primary curriculum eligibility.',
    parameters: [
      {
        name: 'Max syntax retries',
        value: '1 per component',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'syntax_repair.py',
          symbol: 'check_and_repair',
          line: 154,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'syntax_repair.py',
      symbol: 'check_and_repair',
      line: 154,
    },
  },
  {
    id: 'local_reference_independence',
    zone: 'local_gen_verify',
    orderInZone: 3,
    title: 'Reference Independence Gate',
    executionContext: 'Local Sandbox',
    purpose:
      'Ensure the generated reference solution and brute-force/oracle comparator are structurally independent.',
    rules: [
      'Computes normalized AST structural similarity between reference and comparator implementations.',
      'Requires similarity strictly below 0.85 to avoid tautological verification.',
    ],
    acceptanceConditions: [
      'AST similarity < 0.85.',
    ],
    rejectionConditions: [
      'AST similarity >= 0.85 (oracle leakage / near-identical implementations).',
    ],
    infrastructureFailureHandling:
      'AST comparison failure is logged and candidate is rejected.',
    fallbackHandling: 'Not eligible for primary fallback bypass.',
    parameters: [
      {
        name: 'AST similarity threshold',
        value: '< 0.85',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'quality_gates.py',
          symbol: 'check_reference_independence',
          line: 30,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'quality_gates.py',
      symbol: 'check_reference_independence',
      line: 30,
    },
  },
  {
    id: 'local_subtype_compatibility',
    zone: 'local_gen_verify',
    orderInZone: 4,
    title: 'Subtype & Cluster Compatibility Check',
    executionContext: 'Local Sandbox',
    purpose:
      'Verify the candidate declares a valid subtype (A–F) and, for targeted runs, satisfies CLUSTER_SUBTYPE_COMPATIBILITY.',
    rules: [
      'Subtype must belong to frozen domain {A, B, C, D, E, F}.',
      'If targeted generation specifies target_cluster, subtype must appear in CLUSTER_SUBTYPE_COMPATIBILITY[target_cluster].',
    ],
    acceptanceConditions: [
      'Valid subtype A–F and fail-closed compatibility match.',
    ],
    rejectionConditions: [
      'Unknown subtype or incompatible cluster-subtype pair.',
    ],
    infrastructureFailureHandling: 'Deterministic validation check.',
    fallbackHandling: 'Fail-closed; no fallback override.',
    parameters: [
      {
        name: 'Shared subtype domain',
        value: 'Types A–F (6 subtypes)',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'targeted_generation.py',
          symbol: 'SUBTYPES',
          line: 67,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'local_differential_verification',
    zone: 'local_gen_verify',
    orderInZone: 5,
    title: 'Differential Verification (Phase A & Phase B)',
    executionContext: 'Local Sandbox',
    purpose:
      'Run complexity-aware small-scale checks (Phase A) and large-scale stress tests (Phase B) inside an isolated subprocess sandbox.',
    rules: [
      'Phase A validates correctness on small inputs against independent brute-force / reference oracle.',
      'Phase B validates algorithmic scaling and complexity bounds under large inputs.',
      'Verification oracle coordinates isolated_executor.py with strict memory and timeout limits.',
    ],
    acceptanceConditions: [
      '100% agreement on Phase A and clean deterministic pass on Phase B within resource caps.',
    ],
    rejectionConditions: [
      'Output mismatch, runtime exception, or complexity timeout.',
    ],
    infrastructureFailureHandling:
      'Sandbox runner aborts (OS/container error) are classified as infrastructure failures distinct from incorrect candidates.',
    fallbackHandling: 'No fallback override for failed differential verification.',
    parameters: [
      {
        name: 'Execution isolation',
        value: 'Subprocess sandbox (Phase A + Phase B)',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'oracle_refactor.py',
          symbol: 'VerificationOracle.verify',
          line: 319,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'oracle_refactor.py',
      symbol: 'VerificationOracle.verify',
      line: 319,
    },
  },
  {
    id: 'local_deduplication',
    zone: 'local_gen_verify',
    orderInZone: 6,
    title: 'Structural Deduplication',
    executionContext: 'Local Sandbox',
    purpose:
      'Prevent near-duplicate problems from inflating accepted curriculum counts before remote probing.',
    rules: [
      'Compares candidate CFG/AST structure against all previously staged or accepted problems.',
      'Rejects candidates whose structural similarity reaches or exceeds 0.70 prior to Zone 2 probing.',
    ],
    acceptanceConditions: [
      'Max structural similarity < 0.70 against existing corpus.',
    ],
    rejectionConditions: [
      'Similarity >= 0.70 (duplicate specimen; never enters remote probing).',
    ],
    infrastructureFailureHandling: 'Deterministic local index check.',
    fallbackHandling: 'Duplicates are rejected regardless of generation path.',
    parameters: [
      {
        name: 'Deduplication threshold',
        value: '< 0.70',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'cfg_dedup.py',
          symbol: 'StructuralDeduplicationEngine',
          line: 170,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'cfg_dedup.py',
      symbol: 'StructuralDeduplicationEngine',
      line: 170,
    },
  },
  {
    id: 'local_ledger_staging',
    zone: 'local_gen_verify',
    orderInZone: 7,
    title: 'Ledger Staging & Manifest Export',
    executionContext: 'Local Ledger',
    purpose:
      'Persist verified candidates to the local staging ledger and export an immutable manifest for remote model probing.',
    rules: [
      'Records generation metadata, gate outcomes, and fallback flags.',
      'Exports manifest without exposing reference solutions to the probing worker.',
    ],
    acceptanceConditions: [
      'Complete manifest written with unique candidate IDs and valid provenance flags.',
    ],
    rejectionConditions: [
      'Manifest serialization or checksum verification error.',
    ],
    infrastructureFailureHandling: 'Atomic write prevents partial ledger corruption.',
    fallbackHandling: 'Fallback provenance carried forward for Zone 3 eligibility filtering.',
    parameters: [
      {
        name: 'Manifest integrity',
        value: 'Deterministic JSONL + manifest metadata',
        provenanceStatus: 'Implemented',
        source: { repository: REPO, commit: COMMIT, file: 'docs/REPRODUCIBILITY.md' },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'docs/REPRODUCIBILITY.md',
    },
  },

  // Zone 2: Remote Model Probing (1..4)
  {
    id: 'remote_model_probing',
    zone: 'remote_probing',
    orderInZone: 1,
    title: 'Frozen Qwen2.5-1.5B-Instruct Probing',
    executionContext: 'Remote Inference',
    purpose:
      'Evaluate the frozen base model on staged verified tasks without access to reference solutions or target cluster labels.',
    rules: [
      'Uses frozen Qwen2.5-1.5B-Instruct weights across all experimental conditions.',
      'Prompt contains only the problem specification and required signature.',
    ],
    acceptanceConditions: [
      'Model completions generated cleanly for all staged items.',
    ],
    rejectionConditions: [
      'Inference timeout or worker crash (recorded as infrastructure failure).',
    ],
    infrastructureFailureHandling:
      'Remote inference failures are tagged as infra errors and do not count as model failures.',
    fallbackHandling: 'None.',
    parameters: [
      {
        name: 'Frozen Base Model',
        value: 'Qwen2.5-1.5B-Instruct',
        provenanceStatus: 'Implemented',
        source: { repository: REPO, commit: COMMIT, file: 'docs/EXPERIMENT_FREEZE.md' },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'docs/EXPERIMENT_FREEZE.md',
    },
  },
  {
    id: 'remote_pass_k',
    zone: 'remote_probing',
    orderInZone: 2,
    title: 'Greedy Pass@1 & Mixed-Decoding Pass@10 Union',
    executionContext: 'Remote Inference',
    purpose:
      'Measure deterministic greedy accuracy (Pass@1) and mixed-decoding 10-completion union headroom (Pass@10, enforcing pass1 <= pass10) in sandboxed evaluation.',
    rules: [
      'Runs 1 greedy completion (T=0.0) for Pass@1 via base_model_prober.py.',
      'Runs 9 sampled completions (T=0.8, top_p=0.95) and takes the mixed-decoding 10-completion union (1 greedy at T=0.0 plus 9 sampled at T=0.8, enforcing pass1 <= pass10) as Pass@10.',
    ],
    acceptanceConditions: [
      'Both greedy Pass@1 and mixed-decoding 10-completion union (Pass@10) execution traces collected.',
    ],
    rejectionConditions: [
      'Incomplete sampling trace or sandbox harness crash.',
    ],
    infrastructureFailureHandling:
      'Incomplete worker batches are flagged for re-probing rather than attributed as FC_08_UNKNOWN.',
    fallbackHandling: 'None.',
    parameters: [
      {
        name: 'Probing metrics',
        value: 'Greedy Pass@1 (T=0.0) + mixed-decoding Pass@10 union (1 greedy T=0.0 + 9 sampled T=0.8, pass1 <= pass10)',
        provenanceStatus: 'Implemented',
        source: { repository: REPO, commit: COMMIT, file: 'docs/EXPERIMENT_FREEZE.md' },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'docs/EXPERIMENT_FREEZE.md',
    },
  },
  {
    id: 'remote_failure_classification',
    zone: 'remote_probing',
    orderInZone: 3,
    title: 'Observable Execution Failure Classification',
    executionContext: 'Remote Inference',
    purpose:
      'Classify failed base-model probe executions into FC_01–FC_08 strictly from observable execution signals via failure_mapper.py.',
    rules: [
      'Checks precedence in order: FC_07 state mutation -> FC_05 memory (>512 MB / MemoryError) -> FC_03 timeout (>4s / RecursionError) -> FC_04 bounds -> FC_06 format/type/syntax -> FC_02 scale divergence -> FC_01 micro mismatch -> FC_08 unknown.',
      'Target attribution always comes from probe evidence, never the generation request.',
    ],
    acceptanceConditions: [
      'Every non-passing probe trace receives a canonical FC_01–FC_08 label.',
    ],
    rejectionConditions: [
      'Model passed probe cleanly (no failure signal for curriculum admission).',
    ],
    infrastructureFailureHandling:
      'Sandbox infrastructure errors are separated prior to FC_01–FC_08 classification.',
    fallbackHandling: 'None.',
    parameters: [
      {
        name: 'Failure classifier',
        value: 'failure_mapper.py::classify_failure',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'failure_mapper.py',
          symbol: 'classify_failure',
          line: 73,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
  },
  {
    id: 'remote_probe_export',
    zone: 'remote_probing',
    orderInZone: 4,
    title: 'Probe Result Export & Integrity Digest',
    executionContext: 'Remote Inference',
    purpose:
      'Serialize raw probe results alongside a SHA-256 content-integrity digest for local ingestion.',
    rules: [
      'Computes SHA-256 digest over canonicalized raw probe output payload.',
      'Preserves content integrity in transit; does not provide cryptographic producer authentication.',
    ],
    acceptanceConditions: [
      'Probe payload and matching SHA-256 digest written cleanly.',
    ],
    rejectionConditions: [
      'Truncated output or missing integrity digest.',
    ],
    infrastructureFailureHandling: 'Re-export required if digest mismatch detected.',
    fallbackHandling: 'None.',
    parameters: [
      {
        name: 'Integrity check',
        value: 'SHA-256 content digest',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'merge_probe_results.py',
          symbol: 'merge_probe_results',
          line: 340,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'merge_probe_results.py',
      symbol: 'merge_probe_results',
      line: 340,
    },
  },

  // Zone 3: Local Ingestion & Eligibility (1..3)
  {
    id: 'local_probe_reconciliation',
    zone: 'local_ingestion',
    orderInZone: 1,
    title: 'Raw Probe Validation & Ledger Reconciliation',
    executionContext: 'Local Ledger',
    purpose:
      'Verify SHA-256 content integrity and reconcile remote probe records with the Zone 1 staging ledger.',
    rules: [
      'Verifies SHA-256 digest before parsing probe records.',
      'Matches each probe candidate ID back to its local generation subtype, fallback flag, and verification record.',
    ],
    acceptanceConditions: [
      'Digest valid and 100% of candidate IDs reconciled cleanly.',
    ],
    rejectionConditions: [
      'Digest mismatch, orphan probe record, or missing schema fields.',
    ],
    infrastructureFailureHandling:
      'Reconciliation halts fail-closed on integrity mismatch.',
    fallbackHandling: 'Fallback tags remain attached through reconciliation.',
    parameters: [
      {
        name: 'Reconciliation script',
        value: 'merge_probe_results.py',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'merge_probe_results.py',
          symbol: 'merge_probe_results',
          line: 340,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'merge_probe_results.py',
      symbol: 'merge_probe_results',
      line: 340,
    },
  },
  {
    id: 'local_eligibility_checks',
    zone: 'local_ingestion',
    orderInZone: 2,
    title: 'Targeted & Uniform Primary Eligibility Checks',
    executionContext: 'Local Ledger',
    purpose:
      'Enforce strict inclusion criteria separating primary curriculum candidates from fallback/auxiliary or rejected records.',
    rules: [
      'Candidate must have passed Zone 1 verification and deduplication without fallback.',
      'Targeted runs verify VALIDATED cluster attribution and exception_type evidence; uniform control verifies NOT_APPLICABLE status and probe_result_hash.',
    ],
    acceptanceConditions: [
      'Non-fallback verified candidate satisfying condition-specific primary eligibility invariants.',
    ],
    rejectionConditions: [
      'Fallback-generated or unverified targeted candidate (routed to auxiliary, never primary), or oracle/dedup failure.',
    ],
    infrastructureFailureHandling:
      'Infrastructure failures are excluded without altering primary approval rates.',
    fallbackHandling:
      'Fallback-generated items passing checks are routed strictly to Auxiliary Curriculum, never Primary.',
    parameters: [
      {
        name: 'Eligibility gate',
        value: 'quality_gates.check_primary_targeted_eligibility',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'quality_gates.py',
          symbol: 'check_primary_targeted_eligibility',
          line: 672,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'quality_gates.py',
      symbol: 'check_primary_targeted_eligibility',
      line: 672,
    },
  },
  {
    id: 'local_curriculum_routing',
    zone: 'local_ingestion',
    orderInZone: 3,
    title: 'Curriculum Routing (Primary / Auxiliary / Rejected)',
    executionContext: 'Local Ledger',
    purpose:
      'Partition reconciled candidates into Primary Curriculum, Auxiliary Curriculum, or Rejected records and update persisted accepted counts.',
    rules: [
      'Only Primary Curriculum admissions increment the persisted accepted subtype counter in the SQLite ledger.',
      'Auxiliary and Rejected records are retained in audit logs without advancing accepted counts.',
    ],
    acceptanceConditions: [
      'Candidate routed unambiguously and ledger counters updated deterministically.',
    ],
    rejectionConditions: [
      'Invalid routing state.',
    ],
    infrastructureFailureHandling: 'Logged separately in audit trail.',
    fallbackHandling: 'Auxiliary bucket isolates fallback artifacts cleanly.',
    parameters: [
      {
        name: 'Output partitions',
        value: 'Primary | Auxiliary | Rejected',
        provenanceStatus: 'Implemented',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'merge_probe_results.py',
          symbol: 'merge_probe_results',
          line: 340,
        },
      },
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'merge_probe_results.py',
      symbol: 'merge_probe_results',
      line: 340,
    },
  },

  // Zone 4: Training & Evaluation (Pre-registered, Not Completed)
  {
    id: 'preregistered_training_eval',
    zone: 'training_eval',
    orderInZone: 1,
    title: 'Fine-Tuning & Treatment-vs-Control Evaluation',
    executionContext: 'Pre-registered Compute',
    purpose:
      'Fine-tune separate model arms on Failure-Targeted vs Uniform Control primary curricula across 3 seeds per arm and evaluate an 8×8 intervention-by-evaluation transfer matrix.',
    rules: [
      'Pre-registered design specifies 3 training seeds per arm.',
      'Evaluates treatment vs control with Welch’s t-test, Cohen’s d, and Holm-Bonferroni correction across registered endpoints.',
      'Currently UNCOMPLETED: no empirical fine-tuning results exist yet.',
    ],
    acceptanceConditions: [
      'Validated vgcl.empirical.v3 export produced with full seed-level observations and provenance.',
    ],
    rejectionConditions: [
      'Budget mismatch or unauthenticated/incomplete seed coverage.',
    ],
    infrastructureFailureHandling: 'Pre-registered protocol; not yet executed.',
    fallbackHandling: 'Not applicable.',
    parameters: [
      {
        name: 'Pre-registered seeds per arm',
        value: '3 seeds',
        provenanceStatus: 'Pre-registered',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'statistical_analysis.py',
          symbol: 'VGCLStatisticalAnalyzer',
          line: 324,
        },
      },
      {
        name: 'Effect size & correction',
        value: 'Cohen’s d + Welch t-test + Holm-Bonferroni',
        provenanceStatus: 'Pre-registered',
        source: {
          repository: REPO,
          commit: COMMIT,
          file: 'statistical_analysis.py',
          symbol: 'welch_t_test',
          line: 218,
        },
      },
    ],
    provenanceStatus: 'Pre-registered',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'statistical_analysis.py',
      symbol: 'VGCLStatisticalAnalyzer',
      line: 324,
    },
  },
];
