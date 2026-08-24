import React from 'react';

const SCENARIO_TABS = [
  { id: 'recursive-risk', label: 'RECURSIVE RISK', badge: 'Loop Risk' },
  { id: 'multiple-writer', label: 'MULTIPLE WRITERS', badge: 'Conflict' },
  { id: 'cascade', label: 'CASCADE', badge: 'Multi-Hop' },
  { id: 'safe', label: 'SAFE', badge: 'Isolated' },
];

export function ScenarioSelector({ selectedScenarioId, onSelectScenario, disabled }) {
  return (
    <div className="scenario-selector-container">
      <div className="scenario-selector-label">DEMO SCENARIOS</div>
      <div className="scenario-pills">
        {SCENARIO_TABS.map((tab) => {
          const isActive = selectedScenarioId === tab.id;
          return (
            <button
              key={tab.id}
              className={`scenario-pill ${isActive ? 'active' : ''}`}
              onClick={() => onSelectScenario(tab.id)}
              disabled={disabled}
              type="button"
            >
              <span className="pill-label">{tab.label}</span>
              <span className="pill-badge">{tab.badge}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
