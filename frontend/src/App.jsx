import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchHealth,
  fetchDemoScenarios,
  fetchDemoMetadata,
  analyzeAction,
  fetchAIExplain,
  sendAIChat,
} from './api';
import { Header } from './components/Header';
import { ActionPanel } from './components/ActionPanel';
import { ResultCard } from './components/ResultCard';
import { DependencyGraph } from './components/DependencyGraph';
import { AIChatPanel } from './components/AIChatPanel';
import { CascadeSummary } from './components/CascadeSummary';
import { DemoEnvironment } from './components/DemoEnvironment';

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

  // In-Memory Transaction-Scoped AI Conversation Store (cleared on full page reload)
  // Map of txKey -> { explanation, messages, isLoadingExplanation, isSendingMessage, error }
  const [conversations, setConversations] = useState({});

  const actionPanelRef = useRef(null);

  // Deterministic Transaction Key Generator based on the complete proposed action
  const getTransactionKey = useCallback((action) => {
    if (!action) return '';
    return `${action.object || ''}|${action.field || ''}|${action.proposed_value ?? ''}|${action.affected_record_count ?? 1}`;
  }, []);

  const currentTxKey = getTransactionKey(proposedAction);
  const currentConversation = conversations[currentTxKey] || null;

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

    setAnalysisResult(null);
    setError(null);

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

  // Trigger AI Explanation for a Transaction Result
  const triggerAIExplanation = async (action, result, txKey) => {
    setConversations((prev) => ({
      ...prev,
      [txKey]: {
        ...(prev[txKey] || {}),
        isLoadingExplanation: true,
        error: null,
      },
    }));

    try {
      const response = await fetchAIExplain(action, result);
      setConversations((prev) => ({
        ...prev,
        [txKey]: {
          ...(prev[txKey] || {}),
          explanation: response.explanation,
          isLoadingExplanation: false,
          error: null,
        },
      }));
    } catch (err) {
      console.warn('AI Explanation unavailable:', err);
      setConversations((prev) => ({
        ...prev,
        [txKey]: {
          ...(prev[txKey] || {}),
          isLoadingExplanation: false,
          error: err.message || 'AI explanation service unavailable.',
        },
      }));
    }
  };

  // Execute Deterministic Impact Analysis + Orchestrate AI Memory
  const handleAnalyze = async () => {
    setIsLoading(true);
    setError(null);
    const txKey = getTransactionKey(proposedAction);

    try {
      // 1. Authoritative deterministic analysis
      const result = await analyzeAction(proposedAction);
      setAnalysisResult(result);
      setApiConnected(true);

      // 2. Check if this exact transaction already has an existing AI explanation
      const existingConv = conversations[txKey];
      if (!existingConv || !existingConv.explanation) {
        // First time analyzing this transaction -> request AI explanation
        triggerAIExplanation(proposedAction, result, txKey);
      }
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err.message || 'Unable to complete dependency analysis.');
      setAnalysisResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Follow-Up Chat in Current Transaction
  const handleSendMessage = async (question) => {
    const txKey = currentTxKey;
    if (!analysisResult || !txKey) return;

    const existingMessages = conversations[txKey]?.messages || [];
    const userMessage = { role: 'user', content: question };
    const updatedMessages = [...existingMessages, userMessage];

    // Optimistically update conversation with user message
    setConversations((prev) => ({
      ...prev,
      [txKey]: {
        ...(prev[txKey] || {}),
        messages: updatedMessages,
        isSendingMessage: true,
      },
    }));

    try {
      const response = await sendAIChat(
        proposedAction,
        analysisResult,
        existingMessages,
        question
      );
      const assistantMessage = { role: 'assistant', content: response.answer };

      setConversations((prev) => ({
        ...prev,
        [txKey]: {
          ...(prev[txKey] || {}),
          messages: [...updatedMessages, assistantMessage],
          isSendingMessage: false,
        },
      }));
    } catch (err) {
      console.error('AI Chat error:', err);
      const errorMessage = {
        role: 'assistant',
        content: `⚠️ Unable to complete follow-up response: ${err.message || 'Service unavailable'}.`,
      };

      setConversations((prev) => ({
        ...prev,
        [txKey]: {
          ...(prev[txKey] || {}),
          messages: [...updatedMessages, errorMessage],
          isSendingMessage: false,
        },
      }));
    }
  };

  const currentScenario = scenarios.find((s) => s.id === selectedScenarioId);
  const hasAnalysisData = Boolean(analysisResult || isLoading || error);

  return (
    <div className="app-container">
      <Header
        apiConnected={apiConnected}
        onRetryConnection={checkHealthAndLoadScenarios}
      />

      <main className="main-content">
        {/* Top Section: Pre-Analysis Full Panel or Top 2-Column Split View */}
        {!hasAnalysisData ? (
          <div className="pre-analysis-view" ref={actionPanelRef}>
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
        ) : (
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
        )}

        {/* Post-Analysis Workflow Sections (Rendered ONLY when valid analysisResult exists) */}
        {analysisResult && (
          <>
            {/* Section 2: Full-Width Visual Execution Cascade (Dependency Graph) */}
            <div className="graph-section">
              <DependencyGraph analysisResult={analysisResult} />
            </div>

            {/* Section 3: Full-Width AI Risk Advisor (Groq Explanation & Chat) */}
            <div className="ai-section">
              <AIChatPanel
                analysisResult={analysisResult}
                proposedAction={proposedAction}
                conversation={currentConversation}
                onSendMessage={handleSendMessage}
                onRetryExplanation={() =>
                  triggerAIExplanation(proposedAction, analysisResult, currentTxKey)
                }
              />
            </div>

            {/* Section 4: Full-Width Cascade Summary & Model Metrics */}
            <div className="summary-section">
              <CascadeSummary analysisResult={analysisResult} />
            </div>
          </>
        )}

        {/* Section 5: Synthetic CRM Environment Explorer (Available before and after analysis) */}
        <div className="environment-section">
          <DemoEnvironment
            metadata={demoMetadata}
            onSelectField={handleSelectFieldFromExplorer}
            isLoading={isMetadataLoading}
          />
        </div>
      </main>

      {/* Scope & Honesty Footer */}
      <footer className="app-footer">
        <p>
          <strong>CASCADE</strong> analyzes explicitly modeled automation dependencies in a synthetic CRM environment. The deterministic analyzer is authoritative; AI explanations are strictly grounded in deterministic graph findings.
        </p>
      </footer>
    </div>
  );
}
