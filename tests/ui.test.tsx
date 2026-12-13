// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../src/App';
import { EmpiricalResults } from '../src/components/EmpiricalResults';
import { EMPIRICAL_V3_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV3Fixture';
import { EmpiricalRunV3 } from '../src/types/vgcl';

beforeAll(() => {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
});

describe('VGCL Explorer UI & Interactive Workflows', () => {
  it('navigates across all five sections and opens/closes BoundariesModal via Escape', () => {
    render(<App />);

    expect(
      screen.getByText('Three-Zone VGCL Pipeline & Domain Specification'),
    ).toBeTruthy();

    // Open Boundaries modal, check focus, tag/commit provenance, and Escape handling
    fireEvent.click(screen.getByRole('button', { name: 'Boundaries' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(within(dialog).getAllByText(/phase0-experiment-freeze-v9/).length).toBeGreaterThanOrEqual(1);
    expect(within(dialog).getAllByText(/f8e9bb1d5a2f/).length).toBeGreaterThanOrEqual(1);
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'Close boundaries dialog' }),
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Inspect mixed-decoding Pass@10 union step in ProtocolExplorer
    fireEvent.click(screen.getByRole('button', { name: /Greedy Pass@1 & Mixed-Decoding Pass@10 Union/i }));
    expect(screen.getByText(/1 greedy completion \(T=0\.0\)/i)).toBeTruthy();
    expect(screen.getByText(/9 sampled completions \(T=0\.8, top_p=0\.95\)/i)).toBeTruthy();

    // Switch to Classifier Precedence in ProtocolExplorer
    fireEvent.click(screen.getByRole('button', { name: 'Classifier Precedence (1–8)' }));
    expect(screen.getByText('State mutation (highest classifier precedence)')).toBeTruthy();

    // Replay tab
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(
      screen.getByText('Targeted Scheduler vs. Uniform Accepted-Count Round-Robin'),
    ).toBeTruthy();
    expect(screen.getByText(/Synthetic Probe Attribution Active/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Outcome Probabilities' }));
    expect(screen.getByText(/primary_approved \(pre-align \/ UC\): 42%/i)).toBeTruthy();
    expect(screen.getAllByText(/30\.24%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/17\.76%/).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Step' }));
    expect(screen.getByText('2 / 36')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('1 / 36')).toBeTruthy();

    // Budget tab
    fireEvent.click(screen.getByRole('button', { name: 'Budget' }));
    expect(screen.getByText('Budget Parity & Resource Accounting')).toBeTruthy();
    expect(screen.getByText('7. Sum of Five Instrumented Compute Stages')).toBeTruthy();
    expect(screen.getAllByText('Not established').length).toBeGreaterThanOrEqual(7);
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Illustrative Fixture' }));
    expect(screen.getAllByText('Illustrative match').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Measured match')).toBeNull();

    // Scenarios tab
    fireEvent.click(screen.getByRole('button', { name: 'Scenarios' }));
    expect(screen.getByText('Explicit-Assumption Scenario Sandbox')).toBeTruthy();
    expect(
      screen.getAllByText(/Single-target: per-run budget comparison \(B_T vs\. B_U\)\./i).length,
    ).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole('button', { name: 'Eight-Target Scenario Sweep' }));
    expect(screen.getByText(/8-run suite: 1280/i)).toBeTruthy();
    expect(
      screen.getAllByText(
        /Eight-target sweep: eight independent runs, eight times the aggregate targeted exposure \(8 \* B_T vs\. B_U\)/i,
      ).length,
    ).toBeGreaterThanOrEqual(2);

    // Empirical tab
    fireEvent.click(screen.getByRole('button', { name: 'Empirical' }));
    expect(
      screen.getByText('Empirical Experiment Validator & Statistical Analysis'),
    ).toBeTruthy();
  });

  it('shows validation errors in ScenarioExplorer instead of silently clamping or throwing', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Scenarios' }));

    // Edit Transfer cell to an invalid out-of-range value (> 1)
    const transferCell = screen.getByLabelText('transfer row FC_01 col FC_01');
    fireEvent.change(transferCell, { target: { value: '5' } });
    expect(screen.getByRole('alert').textContent).toContain('Invalid Scenario Configuration');

    // Switch to Attribution Confusion matrix, set negative entry, test Normalize error
    fireEvent.click(screen.getByRole('button', { name: 'Attribution Confusion A_ij' }));
    const attrCell = screen.getByLabelText('attribution row FC_01 col FC_01');
    fireEvent.change(attrCell, { target: { value: '-0.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Normalize Rows to 1.0' }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(1);
  });

  it('displays v3 metadata, clears loaded run on oversized upload without calling file.text(), and handles read errors', async () => {
    const Harness: React.FC = () => {
      const [run, setRun] = React.useState<EmpiricalRunV3 | null>(null);
      return (
        <div>
          <div data-testid="loaded-status">{run ? run.experimentIdentity.runId : 'none'}</div>
          <EmpiricalResults loadedRun={run} onRunChange={setRun} />
        </div>
      );
    };

    render(<Harness />);
    expect(screen.getByTestId('loaded-status').textContent).toBe('none');

    // Load valid v3 fixture first
    fireEvent.click(screen.getByRole('button', { name: 'Inspect v3 Schema Fixture' }));
    expect(screen.getByTestId('loaded-status').textContent).toBe(
      EMPIRICAL_V3_SCHEMA_FIXTURE.experimentIdentity.runId,
    );
    expect(screen.getByText(/Qwen\/Qwen2\.5-1\.5B-Instruct/)).toBeTruthy();
    expect(screen.getByText('PRIMARY')).toBeTruthy();
    expect(screen.getAllByText('OFF_TARGET_CLUSTER')).toHaveLength(7);
    expect(screen.getByText(/Measured Budget Parity Not Verified:/i)).toBeTruthy();
    expect(
      screen.getByText(
        /Protocol-compliant confirmatory analysis: eligible for registered inference\. Outcome and statistical significance are reported separately\./i,
      ),
    ).toBeTruthy();
    expect(screen.getAllByText('Exploratory (non-confirmatory)')).toHaveLength(8);
    expect(screen.getByText('Pre-Registered Endpoint Coverage (docs/EXPERIMENT_FREEZE.md)')).toBeTruthy();
    expect(screen.getByText('Overall Pass@1')).toBeTruthy();
    expect(screen.getByText('Pass@10')).toBeTruthy();
    expect(screen.getByText('Transfer Matrix Density')).toBeTruthy();
    expect(screen.getByText('Difficulty-Stratified Improvement')).toBeTruthy();
    expect(screen.getByText('Cross-Cluster Transfer')).toBeTruthy();
    expect(screen.getByText('Cohen d')).toBeTruthy();
    expect(screen.getByText('Hedges g')).toBeTruthy();

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    // 1. Oversized file must be rejected BEFORE file.text() is called, and must clear loadedRun
    const textSpy = vi.fn(async () => '{}');
    const oversizedFile = {
      size: 6 * 1024 * 1024,
      text: textSpy,
    } as unknown as File;
    fireEvent.change(fileInput, { target: { files: [oversizedFile] } });
    await vi.waitFor(() => {
      expect(screen.getByTestId('loaded-status').textContent).toBe('none');
      expect(screen.getByRole('alert').textContent).toContain('Import Rejected');
    });
    expect(textSpy).not.toHaveBeenCalled();

    // Re-load valid v3 fixture, then simulate file.text() rejection
    fireEvent.click(screen.getByRole('button', { name: 'Inspect v3 Schema Fixture' }));
    expect(screen.getByTestId('loaded-status').textContent).toBe(
      EMPIRICAL_V3_SCHEMA_FIXTURE.experimentIdentity.runId,
    );
    const unreadableFile = {
      size: 128,
      text: async () => {
        throw new Error('Disk read error');
      },
    } as unknown as File;
    fireEvent.change(fileInput, { target: { files: [unreadableFile] } });
    await vi.waitFor(() => {
      expect(screen.getByTestId('loaded-status').textContent).toBe('none');
      expect(screen.getByRole('alert').textContent).toContain('Disk read error');
    });
  });
});
