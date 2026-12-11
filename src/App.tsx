import React, { useState } from 'react';
import { HeaderNav, ExplorerTab } from './components/HeaderNav';
import { BoundariesModal } from './components/BoundariesModal';
import { ProtocolExplorer } from './components/ProtocolExplorer';
import { CurriculumReplay } from './components/CurriculumReplay';
import { BudgetInspector } from './components/BudgetInspector';
import { ScenarioExplorer } from './components/ScenarioExplorer';
import { EmpiricalResults } from './components/EmpiricalResults';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ExplorerTab>('protocol');
  const [boundariesOpen, setBoundariesOpen] = useState<boolean>(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <HeaderNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenBoundaries={() => setBoundariesOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8">
        {activeTab === 'protocol' && <ProtocolExplorer />}
        {activeTab === 'replay' && <CurriculumReplay />}
        {activeTab === 'budget' && <BudgetInspector />}
        {activeTab === 'scenarios' && <ScenarioExplorer />}
        {activeTab === 'empirical' && <EmpiricalResults />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <span>
            VGCL Explorer · Interactive companion to VGCL Pipeline · Runs deterministically without a model API or backend
          </span>
          <button
            type="button"
            onClick={() => setBoundariesOpen(true)}
            className="font-medium text-slate-700 hover:text-slate-900 hover:underline"
          >
            Scientific Boundaries & Provenance
          </button>
        </div>
      </footer>

      <BoundariesModal
        isOpen={boundariesOpen}
        onClose={() => setBoundariesOpen(false)}
      />
    </div>
  );
};

export default App;
