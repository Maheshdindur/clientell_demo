import React, { useState } from 'react';

export function DemoEnvironment({ metadata, onSelectField, isLoading }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeView, setActiveView] = useState('objects'); // 'objects' | 'automations'
  const [selectedObjectName, setSelectedObjectName] = useState('Opportunity');

  const automations = metadata?.automations || [];
  const objects = metadata?.objects || [];
  const totalAutomationsCount = metadata?.total_automations || automations.length;
  const totalObjectsCount = objects.length || 4;

  // Selected Object
  const currentObject =
    objects.find((obj) => obj.name === selectedObjectName) ||
    objects[0] ||
    null;

  return (
    <div className="card demo-env-card">
      {/* Collapsible Header Banner */}
      <div className="demo-env-header">
        <div className="demo-env-header-text">
          <div className="section-eyebrow">SYNTHETIC CRM SCHEMA & AUTOMATIONS</div>
          <div className="demo-env-title-row">
            <h2 className="card-title">EXPLORE DEMO ENVIRONMENT</h2>
            <div className="demo-env-stats-pill">
              {totalAutomationsCount} Automations · {totalObjectsCount} Objects
            </div>
          </div>
          <p className="card-subtitle">
            Inspect the synthetic CRM objects, fields, and automation dependencies used by CASCADE.
          </p>
        </div>

        <button
          type="button"
          className="btn-toggle-env"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
        >
          <span>{isExpanded ? 'Hide Environment' : 'Explore Environment'}</span>
          <span className="toggle-icon">{isExpanded ? '▲' : '▼'}</span>
        </button>
      </div>

      {/* Expandable Inspection Drawer */}
      {isExpanded && (
        <div className="demo-env-content">
          {/* Subbar with Disclaimer & View Tabs */}
          <div className="demo-env-subbar">
            <div className="env-view-tabs">
              <button
                type="button"
                className={`env-view-tab ${activeView === 'objects' ? 'active' : ''}`}
                onClick={() => setActiveView('objects')}
              >
                <span className="tab-icon">📦</span>
                <span>OBJECTS & FIELDS</span>
              </button>
              <button
                type="button"
                className={`env-view-tab ${activeView === 'automations' ? 'active' : ''}`}
                onClick={() => setActiveView('automations')}
              >
                <span className="tab-icon">⚡</span>
                <span>AUTOMATIONS ({totalAutomationsCount})</span>
              </button>
            </div>

            <div className="demo-env-disclaimer">
              <span className="disclaimer-badge">NOTE</span>
              <span>Synthetic CRM automation environment for demonstration purposes.</span>
            </div>
          </div>

          <div className="demo-env-helper-tip">
            💡 <span><strong>Tip:</strong> Click any field pill below to populate the Proposed Action panel above for impact analysis.</span>
          </div>

          {isLoading ? (
            <div className="demo-env-loading">
              <div className="spinner"></div>
              <span>Loading demo environment metadata...</span>
            </div>
          ) : activeView === 'objects' ? (
            /* ============================================================= */
            /* 1. OBJECTS & FIELDS VIEW                                      */
            /* ============================================================= */
            <div className="objects-view-container">
              {/* Object Selector Pills */}
              <div className="object-selector-row">
                <span className="object-selector-label">SELECT OBJECT:</span>
                <div className="object-selector-pills">
                  {objects.map((obj) => {
                    const isSelected = (currentObject?.name || '') === obj.name;
                    return (
                      <button
                        key={obj.name}
                        type="button"
                        className={`obj-tab-pill ${isSelected ? 'active' : ''}`}
                        onClick={() => setSelectedObjectName(obj.name)}
                      >
                        <span className="obj-tab-name">{obj.label || obj.name}</span>
                        <span className="obj-tab-count">{obj.fields?.length || 0} fields</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Object Info & Field Table */}
              {currentObject ? (
                <div className="object-detail-panel">
                  <div className="object-info-banner">
                    <div className="object-info-name">
                      <span className="object-tag">OBJECT</span>
                      <span className="object-title">{currentObject.label || currentObject.name}</span>
                    </div>
                    <div className="object-info-desc">{currentObject.description}</div>
                  </div>

                  <div className="demo-env-table-wrapper">
                    <table className="demo-env-table fields-table">
                      <thead>
                        <tr>
                          <th>Field Name</th>
                          <th>Type</th>
                          <th>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(currentObject.fields || []).map((field) => (
                          <tr key={field.name}>
                            <td className="col-field-name">
                              <button
                                type="button"
                                className="clickable-field-pill obj-field-pill"
                                onClick={() => onSelectField && onSelectField(field.qualified_name)}
                                title={`Click to analyze ${field.qualified_name} in Action Panel`}
                              >
                                <code>{field.name}</code>
                                <span className="pill-action-icon">↳</span>
                              </button>
                              <div className="field-qualified-name">
                                <code>{field.qualified_name}</code>
                              </div>
                            </td>
                            <td className="col-field-type">
                              <span className={`field-type-badge type-${field.field_type.toLowerCase()}`}>
                                {field.field_type}
                              </span>
                            </td>
                            <td className="col-field-desc">
                              <div className="field-desc-text">{field.description}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="empty-meta">No object schema available.</div>
              )}
            </div>
          ) : (
            /* ============================================================= */
            /* 2. AUTOMATIONS VIEW                                           */
            /* ============================================================= */
            <div className="automations-view-container">
              <div className="demo-env-table-wrapper">
                <table className="demo-env-table">
                  <thead>
                    <tr>
                      <th>Automation</th>
                      <th>Type</th>
                      <th>Trigger Fields</th>
                      <th>Reads Context</th>
                      <th>Writes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {automations.map((auto) => {
                      const readsOnly = (auto.reads || []).filter(
                        (r) => !(auto.trigger_fields || []).includes(r)
                      );

                      let typeClass = 'type-flow';
                      if (auto.type?.includes('Trigger')) typeClass = 'type-trigger';
                      else if (auto.type?.includes('Workflow')) typeClass = 'type-workflow';
                      else if (auto.type?.includes('Process')) typeClass = 'type-process';

                      return (
                        <tr key={auto.id}>
                          <td className="col-automation">
                            <div className="auto-name">{auto.name}</div>
                            {auto.description && (
                              <div className="auto-desc">{auto.description}</div>
                            )}
                          </td>
                          <td className="col-type">
                            <span className={`node-type-badge ${typeClass}`}>
                              {auto.type}
                            </span>
                          </td>
                          <td className="col-triggers">
                            <div className="field-chips-list">
                              {auto.trigger_fields && auto.trigger_fields.length > 0 ? (
                                auto.trigger_fields.map((tf) => (
                                  <button
                                    key={tf}
                                    type="button"
                                    className="clickable-field-pill trigger-pill"
                                    onClick={() => onSelectField && onSelectField(tf)}
                                    title={`Click to load ${tf} into Action Panel`}
                                  >
                                    <code>{tf}</code>
                                    <span className="pill-action-icon">↳</span>
                                  </button>
                                ))
                              ) : (
                                <span className="empty-meta">—</span>
                              )}
                            </div>
                          </td>
                          <td className="col-reads">
                            <div className="field-chips-list">
                              {readsOnly.length > 0 ? (
                                readsOnly.map((rf) => (
                                  <span
                                    key={rf}
                                    className="reads-context-pill"
                                    title="Read dependency only (does not trigger)"
                                  >
                                    <code>{rf}</code>
                                  </span>
                                ))
                              ) : auto.reads && auto.reads.length > 0 ? (
                                <span className="reads-same-note">Same as triggers</span>
                              ) : (
                                <span className="empty-meta">—</span>
                              )}
                            </div>
                          </td>
                          <td className="col-writes">
                            <div className="field-chips-list">
                              {auto.writes && auto.writes.length > 0 ? (
                                auto.writes.map((wf) => (
                                  <button
                                    key={wf}
                                    type="button"
                                    className="clickable-field-pill write-pill"
                                    onClick={() => onSelectField && onSelectField(wf)}
                                    title={`Click to load ${wf} into Action Panel`}
                                  >
                                    <code>{wf}</code>
                                    <span className="pill-action-icon">↳</span>
                                  </button>
                                ))
                              ) : (
                                <span className="empty-meta">—</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
