// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../src/App';
import { EmpiricalResults } from '../src/components/EmpiricalResults';
import { EMPIRICAL_V2_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV2Fixture';
import { EmpiricalRunV2 } from '../src/types/vgcl';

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

    // Open Boundaries modal, check focus and Escape handling
    fireEvent.click(screen.getByRole('button', { name: 'Boundaries' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'Close boundaries dialog' }),
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Switch to Classifier Precedence in ProtocolExplorer
    fireEvent.click(screen.getByRole('button', { name: 'Classifier Precedence (1–8)' }));
    expect(screen.getByText('State mutation (highest classifier precedence)')).toBeTruthy();

    // Replay tab
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(
      screen.getByText('Targeted Scheduler vs. Uniform Accepted-Count Round-Robin'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Step' }));
    expect(screen.getByText('2 / 36')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('1 / 36')).toBeTruthy();

    // Budget tab
    fireEvent.click(screen.getByRole('button', { name: 'Budget' }));
    expect(screen.getByText('Budget Parity & Resource Accounting')).toBeTruthy();
    expect(screen.getAllByText('Not established').length).toBeGreaterThanOrEqual(7);
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Illustrative Fixture' }));
    expect(screen.getAllByText('Illustrative match').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Measured match')).toBeNull();

    // Scenarios tab
    fireEvent.click(screen.getByRole('button', { name: 'Scenarios' }));
    expect(screen.getByText('Explicit-Assumption Scenario Sandbox')).toBeTruthy();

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

  it('clears previously loaded empirical run when a subsequent import fails validation', async () => {
    const Harness: React.FC = () => {
      const [run, setRun] = React.useState<EmpiricalRunV2 | null>(null);
      return (
        <div>
          <div data-testid="loaded-status">{run ? run.experimentIdentity.runId : 'none'}</div>
          <EmpiricalResults loadedRun={run} onRunChange={setRun} />
        </div>
      );
    };

    render(<Harness />);
    expect(screen.getByTestId('loaded-status').textContent).toBe('none');

    // Load valid fixture first
    fireEvent.click(screen.getByRole('button', { name: 'Inspect v2 Schema Fixture' }));
    expect(screen.getByTestId('loaded-status').textContent).toBe(
      EMPIRICAL_V2_SCHEMA_FIXTURE.experimentIdentity.runId,
    );
    expect(screen.getByText('Cohen d')).toBeTruthy();
    expect(screen.getByText('Hedges g')).toBeTruthy();

    // Directly upload an invalid replacement .json file while the valid run is loaded:
    // loadedRun must clear immediately and show the Import Rejected alert.
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();
    const invalidFile = {
      size: 40,
      text: async () => '{"schemaVersion":"vgcl.empirical.v1"}',
    } as unknown as File;
    fireEvent.change(fileInput, { target: { files: [invalidFile] } });
    await vi.waitFor(() => {
      expect(screen.getByTestId('loaded-status').textContent).toBe('none');
      expect(screen.getByRole('alert').textContent).toContain('Import Rejected');
    });
  });
});
