import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';

export function AIChatPanel({
  analysisResult,
  proposedAction,
  conversation,
  onSendMessage,
  onRetryExplanation,
}) {
  const [inputQuestion, setInputQuestion] = useState('');
  const messagesEndRef = useRef(null);

  const explanation = conversation?.explanation || null;
  const messages = conversation?.messages || [];
  const isLoadingExplanation = conversation?.isLoadingExplanation || false;
  const isSendingMessage = conversation?.isSendingMessage || false;
  const error = conversation?.error || null;

  // Auto-scroll chat history on new messages
  useEffect(() => {
    if (messages.length > 0 && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSendingMessage]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputQuestion.trim();
    if (!trimmed || isSendingMessage || !analysisResult) return;
    onSendMessage(trimmed);
    setInputQuestion('');
  };

  const handleChipClick = (suggestion) => {
    if (isSendingMessage || !analysisResult) return;
    onSendMessage(suggestion);
  };

  const quickQuestions = [
    'Why was this specific risk level assigned?',
    'Which automation should I inspect first?',
    'What is the safest way to execute this change?',
  ];

  return (
    <div className="card ai-chat-card">
      {/* Header Banner */}
      <div className="ai-chat-header">
        <div className="ai-chat-header-text">
          <div className="section-eyebrow">AI RISK ADVISOR · GROQ LLM</div>
          <div className="ai-chat-title-row">
            <h2 className="card-title">CASCADE AI EXPLANATION & CHAT</h2>
            <span className="ai-model-badge">Groq · openai/gpt-oss-120b</span>
          </div>
          <p className="card-subtitle">
            Contextual reasoning and audit recommendations grounded strictly in deterministic CASCADE analysis findings.
          </p>
        </div>

        {proposedAction && (
          <div className="ai-tx-badge" title="Active transaction context">
            <span className="tx-dot"></span>
            <code>{proposedAction.object}.{proposedAction.field}</code>
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="ai-chat-body">
        {/* State 1: Prior to any analysis */}
        {!analysisResult && (
          <div className="ai-idle-state">
            <div className="ai-idle-icon">⚡</div>
            <div className="ai-idle-title">AI Explanation Standing By</div>
            <p className="ai-idle-desc">
              Select a demo scenario or CRM field above and click <strong>Analyze before execution</strong> to generate deterministic analysis and AI reasoning.
            </p>
          </div>
        )}

        {/* State 2: Generating Initial Explanation */}
        {analysisResult && isLoadingExplanation && (
          <div className="ai-loading-state">
            <div className="spinner ai-spinner"></div>
            <div className="ai-loading-text">
              <strong>Generating AI Explanation...</strong>
              <span>Synthesizing findings from deterministic dependency graph and reachable subgraph.</span>
            </div>
          </div>
        )}

        {/* State 3: AI Service Error / Graceful Fallback */}
        {analysisResult && error && !explanation && (
          <div className="ai-error-banner">
            <div className="ai-error-header">
              <span className="ai-error-icon">⚠️</span>
              <strong>AI Explanation Unavailable</strong>
            </div>
            <p className="ai-error-msg">
              AI explanation could not be loaded ({error}).
            </p>
            <p className="ai-error-reassurance">
              ✓ <strong>The deterministic CASCADE analysis completed successfully.</strong> Risk metrics, cycle detection, and the visual dependency graph above remain authoritative and fully functional.
            </p>
            {onRetryExplanation && (
              <button
                type="button"
                className="btn-retry-ai"
                onClick={onRetryExplanation}
              >
                ↻ Retry AI Explanation
              </button>
            )}
          </div>
        )}

        {/* State 4: Explanation & Follow-Up Chat Available */}
        {analysisResult && explanation && (
          <div className="ai-chat-content">
            {/* Initial Explanation Block */}
            <div className="ai-initial-explanation">
              <div className="ai-message-header">
                <div className="ai-avatar">AI</div>
                <div className="ai-author-info">
                  <span className="ai-author-name">CASCADE AI</span>
                  <span className="ai-author-role">Initial Analysis Explanation</span>
                </div>
              </div>
              <div className="ai-explanation-text markdown-rendered">
                <ReactMarkdown>{explanation}</ReactMarkdown>
              </div>
            </div>

            {/* Chat History */}
            {messages.length > 0 && (
              <div className="ai-messages-list">
                {messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`ai-chat-message message-${msg.role}`}
                  >
                    <div className="chat-msg-header">
                      <span className="chat-msg-sender">
                        {msg.role === 'user' ? 'You' : 'CASCADE AI'}
                      </span>
                    </div>
                    <div className="chat-msg-body markdown-rendered">
                      {msg.role === 'assistant' ? (
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      ) : (
                        <div className="user-message-text">{msg.content}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Sending follow-up loading state */}
            {isSendingMessage && (
              <div className="ai-chat-message message-assistant ai-thinking">
                <div className="chat-msg-header">
                  <span className="chat-msg-sender">CASCADE AI</span>
                </div>
                <div className="thinking-dots">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />

            {/* Quick Questions Chips */}
            <div className="ai-suggestions-row">
              <span className="suggestions-label">SUGGESTED QUESTIONS:</span>
              <div className="suggestions-chips">
                {quickQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="suggestion-chip"
                    onClick={() => handleChipClick(q)}
                    disabled={isSendingMessage}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Input Bar */}
            <form className="ai-input-form" onSubmit={handleSubmit}>
              <input
                type="text"
                className="ai-text-input"
                placeholder="Ask a follow-up question about this analysis..."
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
                disabled={isSendingMessage}
              />
              <button
                type="submit"
                className="btn-ai-send"
                disabled={isSendingMessage || !inputQuestion.trim()}
              >
                <span>Send</span>
                <span className="send-icon">➤</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
