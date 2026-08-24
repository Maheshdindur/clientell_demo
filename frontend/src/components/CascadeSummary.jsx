import React from 'react';

export function CascadeSummary({ analysisResult }) {
  if (!analysisResult) return null;

  const {
    directly_triggered_automations = [],
    reachable_automations = [],
    reachable_fields = [],
    cascade_paths = [],
    metrics,
  } = analysisResult;

  return (
    <div className="card summary-card">
      <div className="card-header">
        <div className="section-eyebrow">STEP 4: TRACEABLE AUDIT TRAIL</div>
        <h2 className="card-title">CASCADE SUMMARY & MODEL METRICS</h2>
      </div>

      <div className="summary-grid">
        {/* Directly Triggered Automations */}
        <div className="summary-column">
          <div className="column-title">
            <span>Directly Triggered Automations</span>
            <span className="count-pill">{directly_triggered_automations.length}</span>
          </div>
          <div className="item-list">
            {directly_triggered_automations.length > 0 ? (
              directly_triggered_automations.map((auto) => (
                <div key={auto.id} className="summary-item">
                  <div className="item-name-row">
                    <span className="item-name">{auto.name}</span>
                    <span className="item-type-badge">{auto.type}</span>
                  </div>
                  <div className="item-meta">
                    <div><span className="meta-key">Object:</span> {auto.object}</div>
                    <div><span className="meta-key">Triggers on:</span> <code>{auto.trigger_fields.join(', ')}</code></div>
                    <div><span className="meta-key">Writes to:</span> <code>{auto.writes.join(', ')}</code></div>
                    {auto.reads.length > 0 && (
                      <div className="reads-note"><span className="meta-key">Reads context:</span> {auto.reads.join(', ')}</div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-item">None directly triggered.</div>
            )}
          </div>
        </div>

        {/* Reachable Downstream Automations */}
        <div className="summary-column">
          <div className="column-title">
            <span>Reachable Downstream Automations</span>
            <span className="count-pill">{reachable_automations.length}</span>
          </div>
          <div className="item-list">
            {reachable_automations.length > 0 ? (
              reachable_automations.map((auto) => (
                <div key={auto.id} className="summary-item">
                  <div className="item-name-row">
                    <span className="item-name">{auto.name}</span>
                    <span className="item-type-badge">{auto.type}</span>
                  </div>
                  <div className="item-meta">
                    <div><span className="meta-key">Object:</span> {auto.object}</div>
                    <div><span className="meta-key">Writes:</span> <code>{auto.writes.join(', ')}</code></div>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-item">None reachable.</div>
            )}
          </div>
        </div>

        {/* Reachable Fields & Cascade Paths */}
        <div className="summary-column">
          <div className="column-title">
            <span>Downstream Fields & Traversal Paths</span>
            <span className="count-pill">{reachable_fields.length} Fields</span>
          </div>
          <div className="item-list">
            <div className="summary-item fields-box">
              <div className="sub-header">Mutated Downstream Fields:</div>
              <div className="tags-container">
                {reachable_fields.map((f) => (
                  <span key={f} className="field-tag"><code>{f}</code></span>
                ))}
              </div>
            </div>

            {cascade_paths.length > 0 && (
              <div className="summary-item paths-box">
                <div className="sub-header">Modeled Downstream Paths:</div>
                <div className="paths-list">
                  {cascade_paths.map((p, idx) => (
                    <div key={idx} className="path-entry">
                      <span className="path-index">#{idx + 1}</span>
                      <span className="path-text">{p.steps.join(' → ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
