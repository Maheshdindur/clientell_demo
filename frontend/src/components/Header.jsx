import React from 'react';

export function Header({ apiConnected, onRetryConnection }) {
  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="brand-logo-badge">
          <svg className="brand-icon" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        </div>
        <div>
          <h1 className="brand-title">CASCADE</h1>
          <p className="brand-tagline">
            Pre-execution impact analysis for AI-driven CRM changes
          </p>
        </div>
      </div>

      <div className="header-status">
        {apiConnected ? (
          <div className="status-badge status-online">
            <span className="status-dot online"></span>
            <span>API Connected</span>
          </div>
        ) : (
          <div className="status-badge status-offline">
            <span className="status-dot offline"></span>
            <span>API Disconnected</span>
            <button className="btn-retry" onClick={onRetryConnection} title="Retry API connection">
              Retry
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
