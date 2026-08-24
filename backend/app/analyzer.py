"""Deterministic Graph Analyzer for CASCADE pre-execution impact analysis."""

from typing import List, Dict, Set, Any, Optional
import networkx as nx

from backend.app.models import (
    Automation,
    ProposedAction,
    AnalysisResult,
    CascadeMetrics,
    CascadePath,
    DependencyCycle,
    MultipleWriterConflict,
    RiskLevel,
)
from backend.app.graph_builder import DependencyGraphBuilder


class ImpactAnalyzer:
    """Performs deterministic dependency and risk analysis for proposed CRM field changes."""

    def __init__(self, automations: List[Automation]):
        self.automations = automations
        self.automations_by_id: Dict[str, Automation] = {a.id: a for a in automations}
        self.full_graph: nx.DiGraph = DependencyGraphBuilder.build_graph(automations)
        self.exec_graph: nx.DiGraph = DependencyGraphBuilder.get_execution_subgraph(self.full_graph)

    def analyze(self, proposed_action: ProposedAction) -> AnalysisResult:
        """Analyzes downstream dependencies and potential risks for a proposed action."""
        target_field = proposed_action.target_field
        start_node = DependencyGraphBuilder.field_node_id(target_field)

        # Handle case where start field has no modeled automations
        if start_node not in self.full_graph:
            return self._empty_result(proposed_action)

        # 1. Directly Triggered Automations
        directly_triggered_automations = self._get_directly_triggered(start_node)

        # 2. Reachable Execution Subgraph Traversal
        if start_node not in self.exec_graph or not directly_triggered_automations:
            return self._empty_result(
                proposed_action,
                directly_triggered=directly_triggered_automations,
            )

        descendants = nx.descendants(self.exec_graph, start_node)
        reachable_nodes: Set[str] = descendants | {start_node}
        reachable_exec_subgraph = self.exec_graph.subgraph(reachable_nodes).copy()

        # Extract reachable automations and fields
        reachable_automations = self._extract_reachable_automations(reachable_exec_subgraph)
        reachable_fields = self._extract_reachable_fields(reachable_exec_subgraph, exclude_node=start_node)

        # 3. Reachable Cycle Detection
        reachable_cycles = self._detect_reachable_cycles(reachable_exec_subgraph, start_node)

        # 4. Multiple-Writer Conflict Detection
        multiple_writer_conflicts = self._detect_multiple_writer_conflicts(
            reachable_exec_subgraph, reachable_nodes
        )

        # 5. Cascade Paths & Max Depth
        cascade_paths, max_depth = self._compute_paths_and_depth(
            reachable_exec_subgraph, start_node
        )

        # 6. Metrics & Risk Classification
        metrics = CascadeMetrics(
            directly_triggered_automations_count=len(directly_triggered_automations),
            reachable_automations_count=len(reachable_automations),
            reachable_fields_count=len(reachable_fields),
            max_cascade_depth=max_depth,
            reachable_cycles_count=len(reachable_cycles),
            multiple_writer_conflicts_count=len(multiple_writer_conflicts),
        )

        risk_level = self._classify_risk(metrics)

        return AnalysisResult(
            proposed_action=proposed_action,
            directly_triggered_automations=directly_triggered_automations,
            reachable_automations=reachable_automations,
            reachable_fields=reachable_fields,
            cascade_paths=cascade_paths,
            cycles=reachable_cycles,
            multiple_writer_conflicts=multiple_writer_conflicts,
            metrics=metrics,
            risk_level=risk_level,
        )

    def _get_directly_triggered(self, start_node: str) -> List[Automation]:
        """Finds automations explicitly triggered by the starting field (relation='triggers')."""
        triggered: List[Automation] = []
        if start_node in self.full_graph:
            for succ in self.full_graph.successors(start_node):
                edge_data = self.full_graph.get_edge_data(start_node, succ, default={})
                if edge_data.get("relation") == "triggers":
                    auto_id = self.full_graph.nodes[succ].get("id")
                    if auto_id and auto_id in self.automations_by_id:
                        triggered.append(self.automations_by_id[auto_id])
        return sorted(triggered, key=lambda a: a.id)

    def _extract_reachable_automations(self, subgraph: nx.DiGraph) -> List[Automation]:
        """Extracts all Automation models present in the reachable subgraph."""
        automations = []
        for node, data in subgraph.nodes(data=True):
            if data.get("node_type") == "automation":
                auto_id = data.get("id")
                if auto_id and auto_id in self.automations_by_id:
                    automations.append(self.automations_by_id[auto_id])
        return sorted(automations, key=lambda a: a.id)

    def _extract_reachable_fields(self, subgraph: nx.DiGraph, exclude_node: Optional[str] = None) -> List[str]:
        """Extracts names of all downstream fields reached in the execution cascade."""
        fields = []
        for node, data in subgraph.nodes(data=True):
            if data.get("node_type") == "field" and node != exclude_node:
                field_name = data.get("name")
                if field_name:
                    fields.append(field_name)
        return sorted(fields)

    def _detect_reachable_cycles(
        self, reachable_subgraph: nx.DiGraph, start_node: str
    ) -> List[DependencyCycle]:
        """Detects elementary cycles within the reachable subgraph."""
        raw_cycles = list(nx.simple_cycles(reachable_subgraph))
        formatted_cycles: List[DependencyCycle] = []

        seen_cycle_signatures = set()

        for cycle in raw_cycles:
            if not cycle:
                continue

            # Normalize cycle rotation so it starts with start_node if present,
            # otherwise starts with the smallest node identifier for canonical uniqueness
            if start_node in cycle:
                idx = cycle.index(start_node)
                rotated = cycle[idx:] + cycle[:idx]
            else:
                min_idx = cycle.index(min(cycle))
                rotated = cycle[min_idx:] + cycle[:min_idx]

            sig = tuple(rotated)
            if sig in seen_cycle_signatures:
                continue
            seen_cycle_signatures.add(sig)

            # Close loop for readable representation: [Node1, Node2, ..., Node1]
            display_path = [
                DependencyGraphBuilder.get_display_name(self.full_graph, n)
                for n in rotated
            ]
            display_path.append(DependencyGraphBuilder.get_display_name(self.full_graph, rotated[0]))

            formatted_cycles.append(
                DependencyCycle(
                    cycle_path=display_path,
                    description=f"Modeled recursive dependency cycle involving {len(cycle)} nodes.",
                )
            )

        return sorted(formatted_cycles, key=lambda c: " -> ".join(c.cycle_path))

    def _detect_multiple_writer_conflicts(
        self, reachable_subgraph: nx.DiGraph, reachable_nodes: Set[str]
    ) -> List[MultipleWriterConflict]:
        """Identifies downstream fields that can be written by 2 or more reachable automations."""
        conflicts: List[MultipleWriterConflict] = []

        for node in reachable_nodes:
            node_data = reachable_subgraph.nodes.get(node, {})
            if node_data.get("node_type") == "field":
                # Find reachable automation predecessors with relation="writes"
                writers = []
                for pred in reachable_subgraph.predecessors(node):
                    edge_data = reachable_subgraph.get_edge_data(pred, node, default={})
                    if edge_data.get("relation") == "writes":
                        auto_name = self.full_graph.nodes[pred].get("name", pred)
                        writers.append(auto_name)

                if len(writers) >= 2:
                    field_name = node_data.get("name", node)
                    conflicts.append(
                        MultipleWriterConflict(
                            field=field_name,
                            writing_automations=sorted(writers),
                        )
                    )

        return sorted(conflicts, key=lambda c: c.field)

    def _compute_paths_and_depth(
        self, reachable_subgraph: nx.DiGraph, start_node: str
    ) -> tuple[List[CascadePath], int]:
        """Computes downstream simple cascade paths and maximum automation depth."""
        # Find all simple paths from start_node to all reachable nodes
        all_paths: List[List[str]] = []
        max_depth = 0

        # Reachable targets (excluding start_node)
        targets = [n for n in reachable_subgraph.nodes if n != start_node]

        if not targets:
            return [], 0

        # Enumerate simple paths from start_node to every target node
        for target in targets:
            try:
                paths = list(nx.all_simple_paths(reachable_subgraph, source=start_node, target=target, cutoff=20))
                all_paths.extend(paths)
            except nx.NetworkXNoPath:
                continue

        # Calculate max depth based on number of automation nodes traversed in any simple path
        for path in all_paths:
            auto_count = sum(
                1 for n in path if reachable_subgraph.nodes[n].get("node_type") == "automation"
            )
            if auto_count > max_depth:
                max_depth = auto_count

        # Select representative endpoints (leaves or endpoints of maximal simple paths)
        # to return clean, concise cascade paths
        leaf_targets = [
            n for n in targets if reachable_subgraph.out_degree(n) == 0
        ]

        representative_paths: List[List[str]] = []
        if leaf_targets:
            for leaf in leaf_targets:
                for p in nx.all_simple_paths(reachable_subgraph, source=start_node, target=leaf, cutoff=20):
                    representative_paths.append(p)
        else:
            # If no leaf targets (e.g. pure cycle), use maximal simple paths
            representative_paths = sorted(all_paths, key=len, reverse=True)[:5]

        # Deduplicate and format paths
        formatted_paths: List[CascadePath] = []
        seen = set()
        for p in representative_paths:
            sig = tuple(p)
            if sig not in seen:
                seen.add(sig)
                step_names = [
                    DependencyGraphBuilder.get_display_name(self.full_graph, n) for n in p
                ]
                formatted_paths.append(CascadePath(steps=step_names))

        return sorted(formatted_paths, key=lambda p: " -> ".join(p.steps)), max_depth

    def _classify_risk(self, metrics: CascadeMetrics) -> RiskLevel:
        """Determines deterministic risk classification based on metrics.
        
        Rules:
        - HIGH: 1+ reachable dependency cycles OR 1+ multiple-writer conflicts
        - MEDIUM: No cycles or conflicts, but max cascade depth > 2 OR reachable automations > 2
        - LOW: No cycles, no conflicts, simple or no cascade
        """
        if metrics.reachable_cycles_count > 0 or metrics.multiple_writer_conflicts_count > 0:
            return RiskLevel.HIGH
        if metrics.max_cascade_depth > 2 or metrics.reachable_automations_count > 2:
            return RiskLevel.MEDIUM
        return RiskLevel.LOW

    def _empty_result(
        self,
        proposed_action: ProposedAction,
        directly_triggered: Optional[List[Automation]] = None,
    ) -> AnalysisResult:
        """Returns a baseline zero-impact analysis result."""
        triggered = directly_triggered or []
        metrics = CascadeMetrics(
            directly_triggered_automations_count=len(triggered),
            reachable_automations_count=len(triggered),
            reachable_fields_count=0,
            max_cascade_depth=1 if triggered else 0,
            reachable_cycles_count=0,
            multiple_writer_conflicts_count=0,
        )
        return AnalysisResult(
            proposed_action=proposed_action,
            directly_triggered_automations=triggered,
            reachable_automations=triggered,
            reachable_fields=[],
            cascade_paths=[],
            cycles=[],
            multiple_writer_conflicts=[],
            metrics=metrics,
            risk_level=RiskLevel.LOW,
        )
