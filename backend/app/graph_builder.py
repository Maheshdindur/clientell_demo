"""Dependency graph construction for CRM automations using NetworkX."""

from typing import List, Dict, Any, Optional
import networkx as nx
from backend.app.models import Automation


class DependencyGraphBuilder:
    """Builds a directed dependency graph representing fields and automations.
    
    Graph Semantics:
    - Nodes represent either Fields ('field:Object.Field') or Automations ('automation:id').
    - Edges represent relationships:
        * Field -> Automation (relation='triggers'): Field explicitly triggers the automation.
        * Field -> Automation (relation='reads'): Field is read/consumed by the automation.
        * Automation -> Field (relation='writes'): Automation modifies/updates the field.
    """

    @staticmethod
    def field_node_id(field_name: str) -> str:
        """Returns the canonical node ID for a field."""
        return f"field:{field_name}"

    @staticmethod
    def automation_node_id(automation_id: str) -> str:
        """Returns the canonical node ID for an automation."""
        return f"automation:{automation_id}"

    @staticmethod
    def get_display_name(graph: nx.DiGraph, node_id: str) -> str:
        """Returns a clean display name for a graph node."""
        if node_id not in graph.nodes:
            # Fallback if node not found
            if node_id.startswith("field:"):
                return node_id[len("field:"):]
            elif node_id.startswith("automation:"):
                return node_id[len("automation:"):]
            return node_id
        
        node_data = graph.nodes[node_id]
        if node_data.get("node_type") == "field":
            return node_data.get("name", node_id)
        elif node_data.get("node_type") == "automation":
            return node_data.get("name", node_id)
        return node_id

    @classmethod
    def build_graph(cls, automations: List[Automation]) -> nx.DiGraph:
        """Constructs the directed dependency graph from a list of Automations."""
        graph = nx.DiGraph()

        for auto in automations:
            auto_node = cls.automation_node_id(auto.id)
            graph.add_node(
                auto_node,
                node_type="automation",
                id=auto.id,
                name=auto.name,
                automation_type=auto.type,
                crm_object=auto.object,
                automation=auto,
            )

            # Add trigger edges (Field -> Automation)
            for f in auto.trigger_fields:
                f_node = cls.field_node_id(f)
                if f_node not in graph:
                    obj_name = f.split(".")[0] if "." in f else ""
                    graph.add_node(f_node, node_type="field", name=f, crm_object=obj_name)
                graph.add_edge(f_node, auto_node, relation="triggers")

            # Add read edges (Field -> Automation)
            for f in auto.reads:
                f_node = cls.field_node_id(f)
                if f_node not in graph:
                    obj_name = f.split(".")[0] if "." in f else ""
                    graph.add_node(f_node, node_type="field", name=f, crm_object=obj_name)
                # If an edge already exists with relation="triggers", don't overwrite it with "reads"
                # but ensure relation="reads" is noted if not already a trigger edge
                if not graph.has_edge(f_node, auto_node):
                    graph.add_edge(f_node, auto_node, relation="reads")

            # Add write edges (Automation -> Field)
            for f in auto.writes:
                f_node = cls.field_node_id(f)
                if f_node not in graph:
                    obj_name = f.split(".")[0] if "." in f else ""
                    graph.add_node(f_node, node_type="field", name=f, crm_object=obj_name)
                graph.add_edge(auto_node, f_node, relation="writes")

        return graph

    @classmethod
    def get_execution_subgraph(cls, graph: nx.DiGraph) -> nx.DiGraph:
        """Returns a subgraph containing only execution edges ('triggers' and 'writes').
        
        This isolates the deterministic execution propagation flow from passive 'reads' dependencies.
        """
        exec_edges = [
            (u, v)
            for u, v, data in graph.edges(data=True)
            if data.get("relation") in ("triggers", "writes")
        ]
        return graph.edge_subgraph(exec_edges).copy()
