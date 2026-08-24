import React, { useState, useEffect, useCallback, useRef } from 'react';
import { fetchHealth, fetchDemoScenarios, fetchDemoMetadata, analyzeAction } from './api';
import { Header } from './components/Header';
import { ActionPanel } from './components/ActionPanel';
import { ResultCard } from './components/ResultCard';
import { DemoEnvironment } from './components/DemoEnvironment';
import { DependencyGraph } from './components/DependencyGraph';
import { CascadeSummary } from './components/CascadeSummary';

export function App() {
  const [apiConnected, setApiConnected] = useState(false);
  const [scenarios, setScenarios] = useState([]);
  const [demoMetadata, setDemoMetadata] = useState(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState('recursive-risk');
  const [proposedAction, setProposedAction] = useState({
    object: 'Opportunity',
    field: 'StageName',
    proposed_value: 'Closed Won',
    affected_record_count: 500,
  });
  const [analysisResult, setAnalysisResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isMetadataLoading, setIsMetadataLoading] = useState(false);
  const [error, setError] = useState(null);

  const actionPanelRef = useRef(null);

  // Initial startup: check health, load scenarios and metadata
  const checkHealthAndLoadScenarios = useCallback(async () => {
    try {
      await fetchHealth();
      setApiConnected(true);
    } catch (err) {
      console.warn('API Health Check failed:', err);
      setApiConnected(false);
    }

    try {
      const data = await fetchDemoScenarios();
      setScenarios(data);
      // Initialize with default 'recursive-risk' scenario if available
      const defaultScenario = data.find((s) => s.id === 'recursive-risk') || data[0];
      if (defaultScenario && defaultScenario.suggested_action) {
        setSelectedScenarioId(defaultScenario.id);
        setProposedAction(defaultScenario.suggested_action);
      }
    } catch (err) {
      console.error('Failed to load demo scenarios:', err);
    }

    try {
      setIsMetadataLoading(true);
      const meta = await fetchDemoMetadata();
      setDemoMetadata(meta);
    } catch (err) {
      console.error('Failed to load demo metadata:', err);
    } finally {
      setIsMetadataLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealthAndLoadScenarios();
  }, [checkHealthAndLoadScenarios]);

  // Handle Scenario Tab Selection
  const handleSelectScenario = (scenarioId) => {
    setSelectedScenarioId(scenarioId);
    const found = scenarios.find((s) => s.id === scenarioId);
    if (found && found.suggested_action) {
      setProposedAction(found.suggested_action);
      // Reset previous results when switching scenario to encourage explicit analysis
      setAnalysisResult(null);
      setError(null);
    }
  };

  // Handle Field Selection from Demo Environment Explorer
  const handleSelectFieldFromExplorer = (fieldStr) => {
    if (!fieldStr) return;
    const parts = fieldStr.split('.');
    const objectName = parts[0] || 'Opportunity';
    const fieldName = parts.slice(1).join('.') || parts[0];

    setProposedAction({
      object: objectName,
      field: fieldName,
      proposed_value: '',
      affected_record_count: 1,
    });

    // Clear previous results to prompt user to enter value and click Analyze
    setAnalysisResult(null);
    setError(null);

    // Scroll smoothly to action panel
    if (actionPanelRef.current) {
      actionPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Handle Form Field Mutation
  const handleActionChange = (key, value) => {
    setProposedAction((prev) => ({ ...prev, [key]: value }));
  };

  // Execute Impact Analysis
  const handleAnalyze = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await analyzeAction(proposedAction);
      setAnalysisResult(result);
      setApiConnected(true);
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err.message || 'Unable to complete dependency analysis.');
      setAnalysisResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  const currentScenario = scenarios.find((s) => s.id === selectedScenarioId);

  return (
    <div className="app-container">
      <Header
        apiConnected={apiConnected}
        onRetryConnection={checkHealthAndLoadScenarios}
      />

      <main className="main-content">
        {/* Top 2-Column Section: Proposed Action (Left) + Analysis Findings (Right) */}
        <div className="top-grid" ref={actionPanelRef}>
          <div className="grid-left">
            <ActionPanel
              scenario={currentScenario}
              selectedScenarioId={selectedScenarioId}
              onSelectScenario={handleSelectScenario}
              proposedAction={proposedAction}
              onActionChange={handleActionChange}
              onAnalyze={handleAnalyze}
              isLoading={isLoading}
            />
          </div>

          <div className="grid-right">
            <ResultCard
              analysisResult={analysisResult}
              isLoading={isLoading}
              error={error}
            />
          </div>
        </div>

        {/* Explore Demo Environment Section */}
        <div className="environment-section">
          <DemoEnvironment
            metadata={demoMetadata}
            onSelectField={handleSelectFieldFromExplorer}
            isLoading={isMetadataLoading}
          />
        </div>

        {/* Middle Section: Deterministic Visual Dependency Graph */}
        <div className="graph-section">
          <DependencyGraph analysisResult={analysisResult} />
        </div>

        {/* Bottom Section: Traceable Cascade Breakdown & Audit Trail */}
        {analysisResult && (
          <div className="summary-section">
            <CascadeSummary analysisResult={analysisResult} />
          </div>
        )}
      </main>

      {/* Scope & Honesty Footer */}
      <footer className="app-footer">
        <p>
          <strong>CASCADE</strong> analyzes explicitly modeled automation dependencies in a synthetic CRM environment. It does not simulate Salesforce's complete runtime execution.
        </p>
      </footer>
    </div>
  );
}
