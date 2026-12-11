import React from 'react';

export type ExplorerTab = 'protocol' | 'replay' | 'budget' | 'scenarios' | 'empirical';

interface HeaderNavProps {
  activeTab: ExplorerTab;
  onSelectTab: (tab: ExplorerTab) => void;
  onOpenBoundaries: () => void;
}

const NAV_ITEMS: { id: ExplorerTab; label: string }[] = [
  { id: 'protocol', label: 'Protocol' },
  { id: 'replay', label: 'Replay' },
  { id: 'budget', label: 'Budget' },
  { id: 'scenarios', label: 'Scenarios' },
  { id: 'empirical', label: 'Empirical' },
];

export const HeaderNav: React.FC<HeaderNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenBoundaries,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-3.5">
        <button
          type="button"
          onClick={() => onSelectTab('protocol')}
          className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          VGCL Explorer
        </button>

        <nav aria-label="Primary workspace sections" className="flex items-center gap-6 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenBoundaries}
            className="rounded-lg border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Boundaries
          </button>
        </div>
      </div>
    </header>
  );
};
