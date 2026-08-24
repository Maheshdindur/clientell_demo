import React, { useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { FieldNode, AutomationNode } from './CustomNodes';
import { buildFlowElements } from '../utils/graphLayout';

export function DependencyGraph({ analysisResult }) {
  const nodeTypes = useMemo(
    () => ({
      fieldNode: FieldNode,
      automationNode: AutomationNode,
    }),
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  useEffect(() => {
    if (analysisResult) {
      const { nodes: newNodes, edges: newEdges } = buildFlowElements(analysisResult);
      setNodes(newNodes);
      setEdges(newEdges);
    } else {
      setNodes([]);
      setEdges([]);
    }
  }, [analysisResult, setNodes, setEdges]);

  return (
    <div className="card graph-card">
      <div className="graph-header">
        <div>
          <div className="section-eyebrow">STEP 3: DEPENDENCY MAP</div>
          <h2 className="graph-title">VISUAL EXECUTION CASCADE</h2>
        </div>

        <div className="graph-legend">
          <div className="legend-item">
            <span className="legend-dot dot-field"></span>
            <span>Field</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot dot-automation"></span>
            <span>Automation</span>
          </div>
          <div className="legend-item">
            <span className="legend-line line-trigger"></span>
            <span>Triggers</span>
          </div>
          <div className="legend-item">
            <span className="legend-line line-write"></span>
            <span>Writes</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot dot-cycle"></span>
            <span>Cycle Loop</span>
          </div>
        </div>
      </div>

      <div className="flow-wrapper">
        {nodes.length > 0 ? (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.2}
            maxZoom={1.5}
            defaultViewport={{ x: 0, y: 0, zoom: 0.85 }}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#334155" gap={20} size={1} />
            <Controls className="flow-controls" showInteractive={false} />
          </ReactFlow>
        ) : (
          <div className="graph-empty-state">
            <p>Run pre-execution analysis to render the deterministic dependency map.</p>
          </div>
        )}
      </div>
    </div>
  );
}
