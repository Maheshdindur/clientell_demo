import React from 'react';
import { ScenarioSelector } from './ScenarioSelector';

export function ActionPanel({
  scenario,
  selectedScenarioId,
  onSelectScenario,
  proposedAction,
  onActionChange,
  onAnalyze,
  isLoading,
}) {
  return (
    <div className="card action-panel-card">
      <div className="card-header">
        <div className="section-eyebrow">STEP 1: AGENT INTENT</div>
        <h2 className="card-title">PROPOSED CRM ACTION</h2>
        <p className="card-subtitle">
          An AI agent has generated a proposed record mutation in the CRM.
        </p>
      </div>

      <ScenarioSelector
        selectedScenarioId={selectedScenarioId}
        onSelectScenario={onSelectScenario}
        disabled={isLoading}
      />

      {scenario && (
        <div className="scenario-description-box">
          <div className="scenario-title">{scenario.name}</div>
          <div className="scenario-desc">{scenario.description}</div>
        </div>
      )}

      <form
        className="action-form"
        onSubmit={(e) => {
          e.preventDefault();
          onAnalyze();
        }}
      >
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">CRM Object</label>
            <input
              type="text"
              className="form-input mono"
              value={proposedAction.object || ''}
              onChange={(e) => onActionChange('object', e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Target Field</label>
            <input
              type="text"
              className="form-input mono"
              value={proposedAction.field || ''}
              onChange={(e) => onActionChange('field', e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Proposed New Value</label>
            <input
              type="text"
              className="form-input"
              value={proposedAction.proposed_value || ''}
              onChange={(e) => onActionChange('proposed_value', e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Affected Record Count</label>
            <input
              type="number"
              min="1"
              className="form-input mono"
              value={proposedAction.affected_record_count || 1}
              onChange={(e) =>
                onActionChange('affected_record_count', parseInt(e.target.value, 10) || 1)
              }
              disabled={isLoading}
              required
            />
          </div>
        </div>

        <button
          type="submit"
          className={`btn-analyze ${isLoading ? 'loading' : ''}`}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <span className="spinner"></span>
              <span>Analyzing dependency graph...</span>
            </>
          ) : (
            <>
              <span>Analyze before execution</span>
              <svg className="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
