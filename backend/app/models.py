"""Data models for CASCADE impact analysis and API contracts."""

from enum import Enum
from typing import Any, List, Optional
from pydantic import BaseModel, Field


class AutomationType(str, Enum):
    APEX_TRIGGER = "Apex Trigger"
    RECORD_TRIGGERED_FLOW = "Record-Triggered Flow"
    WORKFLOW_RULE = "Workflow Rule"
    PROCESS_BUILDER = "Process Builder"


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class Automation(BaseModel):
    id: str
    name: str
    type: str
    object: str
    trigger_fields: List[str] = Field(
        default_factory=list,
        description="Fields that explicitly trigger this automation to execute.",
    )
    reads: List[str] = Field(
        default_factory=list,
        description="Fields that this automation reads or consumes as inputs.",
    )
    writes: List[str] = Field(
        default_factory=list,
        description="Fields that this automation updates or modifies.",
    )
    description: Optional[str] = None


class ProposedAction(BaseModel):
    object: str = Field(..., description="CRM Object name, e.g. 'Opportunity'")
    field: str = Field(..., description="CRM Field name, e.g. 'StageName'")
    proposed_value: Optional[Any] = Field(default=None, description="Proposed new value for the field")
    affected_record_count: int = Field(default=1, ge=1, description="Number of records affected by this action")

    @property
    def target_field(self) -> str:
        """Returns the fully-qualified field identifier, e.g. 'Opportunity.StageName'."""
        return f"{self.object}.{self.field}"


class MultipleWriterConflict(BaseModel):
    field: str
    writing_automations: List[str] = Field(
        description="List of reachable automation names that write to this same field."
    )


class DependencyCycle(BaseModel):
    cycle_path: List[str] = Field(
        description="Ordered sequence of alternating fields and automations forming a closed loop."
    )
    description: Optional[str] = None


class CascadePath(BaseModel):
    steps: List[str] = Field(
        description="Ordered sequence of field and automation steps representing a downstream cascade chain."
    )


class CascadeMetrics(BaseModel):
    directly_triggered_automations_count: int
    reachable_automations_count: int
    reachable_fields_count: int
    max_cascade_depth: int
    reachable_cycles_count: int
    multiple_writer_conflicts_count: int


class AnalysisResult(BaseModel):
    proposed_action: ProposedAction
    directly_triggered_automations: List[Automation]
    reachable_automations: List[Automation]
    reachable_fields: List[str]
    cascade_paths: List[CascadePath]
    cycles: List[DependencyCycle]
    multiple_writer_conflicts: List[MultipleWriterConflict]
    metrics: CascadeMetrics
    risk_level: RiskLevel


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "cascade"


class DemoScenario(BaseModel):
    id: str
    name: str
    description: str
    suggested_action: ProposedAction


class CRMField(BaseModel):
    name: str
    qualified_name: str
    field_type: str
    description: str


class CRMObject(BaseModel):
    name: str
    label: str
    description: str
    fields: List[CRMField]


class DemoMetadataResponse(BaseModel):
    automations: List[Automation]
    total_automations: int
    objects: List[CRMObject]


# ------------------------------------------------------------------------------
# Phase 5: AI Explanation & Transaction Chat Schemas
# ------------------------------------------------------------------------------
class ChatMessage(BaseModel):
    role: str = Field(..., description="'user' or 'assistant'")
    content: str = Field(..., description="Message text content")


class AIExplainRequest(BaseModel):
    proposed_action: ProposedAction
    analysis_result: AnalysisResult


class AIExplainResponse(BaseModel):
    explanation: str
    status: str = "success"


class AIChatRequest(BaseModel):
    proposed_action: ProposedAction
    analysis_result: AnalysisResult
    messages: List[ChatMessage] = Field(
        default_factory=list,
        description="Prior conversation history for this transaction.",
    )
    question: str = Field(..., description="User's latest follow-up question")


class AIChatResponse(BaseModel):
    answer: str
    status: str = "success"
