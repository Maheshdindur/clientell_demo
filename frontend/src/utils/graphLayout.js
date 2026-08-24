/**
 * Deterministic graph node and edge generator for @xyflow/react
 * Strictly follows explicit CRM execution dependencies (Field -triggers-> Automation -writes-> Field).
 */

export function buildFlowElements(analysisResult) {
  if (!analysisResult) {
    return { nodes: [], edges: [] };
  }

  const {
    proposed_action,
    directly_triggered_automations = [],
    reachable_automations = [],
    reachable_fields = [],
    cycles = [],
    multiple_writer_conflicts = [],
  } = analysisResult;

  const startField = `${proposed_action.object}.${proposed_action.field}`;
  const startFieldNodeId = `field:${startField}`;

  // Pre-index cycle elements for fast lookup & visual highlighting
  const cycleNodeNames = new Set();
  const cycleEdgePairs = new Set(); // Stores "Source -> Target" names

  cycles.forEach((cycle) => {
    const path = cycle.cycle_path || [];
    path.forEach((name) => cycleNodeNames.add(name));
    for (let i = 0; i < path.length - 1; i++) {
      cycleEdgePairs.add(`${path[i]}->${path[i + 1]}`);
    }
  });

  // Pre-index multiple-writer conflict fields
  const conflictFields = new Set(
    multiple_writer_conflicts.map((c) => c.field)
  );

  // ---------------------------------------------------------------------------
  // 1. Layer Assignment via Breadth-First Layer Traversal
  // ---------------------------------------------------------------------------
  const layers = []; // Array of arrays of node items: { id, type, name, data }
  const visitedFields = new Set([startField]);
  const visitedAutomations = new Set();

  // Depth 0: Starting Field
  layers.push([
    {
      id: startFieldNodeId,
      type: 'fieldNode',
      name: startField,
      object: proposed_action.object,
      isStartField: true,
      inCycle: cycleNodeNames.has(startField),
      inConflict: conflictFields.has(startField),
    },
  ]);

  let currentFields = [startField];

  // Traverse downstream execution layers
  while (currentFields.length > 0) {
    // Next layer: Automations explicitly triggered by currentFields
    const nextAutomations = [];
    reachable_automations.forEach((auto) => {
      if (!visitedAutomations.has(auto.id)) {
        const isTriggeredByCurrent = (auto.trigger_fields || []).some((tf) =>
          currentFields.includes(tf)
        );
        if (isTriggeredByCurrent) {
          visitedAutomations.add(auto.id);
          nextAutomations.push({
            id: `automation:${auto.id}`,
            type: 'automationNode',
            name: auto.name,
            autoType: auto.type,
            object: auto.object,
            automation: auto,
            inCycle: cycleNodeNames.has(auto.name),
          });
        }
      }
    });

    if (nextAutomations.length === 0) {
      break;
    }
    layers.push(nextAutomations);

    // Following layer: Fields explicitly written by nextAutomations
    const nextFields = [];
    nextAutomations.forEach((autoItem) => {
      const writes = autoItem.automation.writes || [];
      writes.forEach((wf) => {
        // Only include if in reachable fields and not visited (start field is handled by cycle back-edge)
        if (reachable_fields.includes(wf) && !visitedFields.has(wf)) {
          visitedFields.add(wf);
          const obj = wf.split('.')[0] || '';
          nextFields.push({
            id: `field:${wf}`,
            type: 'fieldNode',
            name: wf,
            object: obj,
            isStartField: false,
            inCycle: cycleNodeNames.has(wf),
            inConflict: conflictFields.has(wf),
          });
        }
      });
    });

    if (nextFields.length === 0) {
      break;
    }
    layers.push(nextFields);

    currentFields = nextFields.map((f) => f.name);
  }

  // Handle any remaining reachable automations/fields not captured in BFS
  reachable_automations.forEach((auto) => {
    if (!visitedAutomations.has(auto.id)) {
      visitedAutomations.add(auto.id);
      layers[layers.length - 1] = layers[layers.length - 1] || [];
      layers[layers.length - 1].push({
        id: `automation:${auto.id}`,
        type: 'automationNode',
        name: auto.name,
        autoType: auto.type,
        object: auto.object,
        automation: auto,
        inCycle: cycleNodeNames.has(auto.name),
      });
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Coordinate Positioning
  // ---------------------------------------------------------------------------
  const X_SPACING = 300;
  const Y_SPACING = 130;
  const BASE_Y = 160;

  const nodes = [];
  const nodePositionMap = new Map();

  layers.forEach((layerNodes, layerIndex) => {
    const layerCount = layerNodes.length;
    const xPos = layerIndex * X_SPACING + 50;

    layerNodes.forEach((nodeItem, itemIndex) => {
      // Center vertically around BASE_Y
      const yOffset = (itemIndex - (layerCount - 1) / 2) * Y_SPACING;
      const yPos = BASE_Y + yOffset;

      nodePositionMap.set(nodeItem.id, { x: xPos, y: yPos });

      nodes.push({
        id: nodeItem.id,
        type: nodeItem.type,
        position: { x: xPos, y: yPos },
        data: nodeItem,
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Deterministic Edge Generation
  // ---------------------------------------------------------------------------
  const edges = [];
  const edgeSet = new Set();

  reachable_automations.forEach((auto) => {
    const autoNodeId = `automation:${auto.id}`;

    // Field --triggers--> Automation
    (auto.trigger_fields || []).forEach((tf) => {
      const fieldNodeId = `field:${tf}`;
      if (nodePositionMap.has(fieldNodeId) && nodePositionMap.has(autoNodeId)) {
        const edgeId = `e-${fieldNodeId}-${autoNodeId}`;
        if (!edgeSet.has(edgeId)) {
          edgeSet.add(edgeId);
          const isCycleEdge = cycleEdgePairs.has(`${tf}->${auto.name}`);

          edges.push({
            id: edgeId,
            source: fieldNodeId,
            target: autoNodeId,
            label: 'triggers',
            animated: isCycleEdge,
            type: 'smoothstep',
            style: {
              stroke: isCycleEdge ? '#ef4444' : '#64748b',
              strokeWidth: isCycleEdge ? 2.5 : 1.5,
              strokeDasharray: isCycleEdge ? undefined : '4 3',
            },
            labelStyle: {
              fill: isCycleEdge ? '#ef4444' : '#94a3b8',
              fontWeight: isCycleEdge ? 600 : 500,
              fontSize: 10,
            },
            data: { inCycle: isCycleEdge },
          });
        }
      }
    });

    // Automation --writes--> Field
    (auto.writes || []).forEach((wf) => {
      const fieldNodeId = `field:${wf}`;
      if (nodePositionMap.has(autoNodeId) && nodePositionMap.has(fieldNodeId)) {
        const edgeId = `e-${autoNodeId}-${fieldNodeId}`;
        if (!edgeSet.has(edgeId)) {
          edgeSet.add(edgeId);
          const isCycleEdge = cycleEdgePairs.has(`${auto.name}->${wf}`);

          edges.push({
            id: edgeId,
            source: autoNodeId,
            target: fieldNodeId,
            label: 'writes',
            animated: isCycleEdge,
            type: 'smoothstep',
            style: {
              stroke: isCycleEdge ? '#ef4444' : '#6366f1',
              strokeWidth: isCycleEdge ? 2.5 : 1.75,
            },
            labelStyle: {
              fill: isCycleEdge ? '#ef4444' : '#a5b4fc',
              fontWeight: isCycleEdge ? 600 : 500,
              fontSize: 10,
            },
            data: { inCycle: isCycleEdge },
          });
        }
      }
    });
  });

  return { nodes, edges };
}
