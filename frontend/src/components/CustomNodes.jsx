import React from 'react';
import { Handle, Position } from '@xyflow/react';

export function FieldNode({ data }) {
  const { name, object, isStartField, inCycle, inConflict } = data;
  const fieldOnly = name.includes('.') ? name.split('.')[1] : name;

  let borderColor = 'var(--border-default)';
  let glowStyle = '';
  let badge = null;

  if (inCycle) {
    borderColor = '#ef4444';
    glowStyle = '0 0 12px rgba(239, 68, 68, 0.25)';
    badge = <span className="node-badge badge-cycle">RECURSIVE CYCLE</span>;
  } else if (inConflict) {
    borderColor = '#f59e0b';
    glowStyle = '0 0 12px rgba(245, 158, 11, 0.25)';
    badge = <span className="node-badge badge-conflict">MULTI-WRITER</span>;
  } else if (isStartField) {
    borderColor = '#6366f1';
    glowStyle = '0 0 10px rgba(99, 102, 241, 0.2)';
    badge = <span className="node-badge badge-start">PROPOSED CHANGE</span>;
  }

  return (
    <div
      className="custom-node field-node"
      style={{ borderColor, boxShadow: glowStyle }}
    >
      <Handle type="target" position={Position.Left} className="flow-handle" />
      <div className="node-header">
        <span className="node-kind-tag">FIELD</span>
        {badge}
      </div>
      <div className="node-title">
        <span className="node-object-prefix">{object}.</span>
        <span className="node-field-name">{fieldOnly}</span>
      </div>
      <Handle type="source" position={Position.Right} className="flow-handle" />
    </div>
  );
}

export function AutomationNode({ data }) {
  const { name, autoType, object, automation, inCycle } = data;

  let borderColor = 'var(--border-default)';
  let glowStyle = '';

  if (inCycle) {
    borderColor = '#ef4444';
    glowStyle = '0 0 12px rgba(239, 68, 68, 0.25)';
  }

  // Type-specific badge color
  let typeClass = 'type-flow';
  if (autoType?.includes('Trigger')) typeClass = 'type-trigger';
  else if (autoType?.includes('Workflow')) typeClass = 'type-workflow';
  else if (autoType?.includes('Process')) typeClass = 'type-process';

  const readsContext = (automation?.reads || []).filter(
    (r) => !(automation?.trigger_fields || []).includes(r)
  );

  return (
    <div
      className="custom-node automation-node"
      style={{ borderColor, boxShadow: glowStyle }}
    >
      <Handle type="target" position={Position.Left} className="flow-handle" />
      <div className="node-header">
        <span className={`node-type-badge ${typeClass}`}>{autoType || 'Automation'}</span>
        {inCycle && <span className="node-badge badge-cycle">CYCLE</span>}
      </div>
      <div className="node-title automation-name">{name}</div>
      <div className="node-meta">
        <span className="meta-label">Object:</span> {object}
      </div>
      {readsContext.length > 0 && (
        <div className="node-reads-context">
          <span className="reads-context-tag">reads context:</span> {readsContext.join(', ')}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="flow-handle" />
    </div>
  );
}
