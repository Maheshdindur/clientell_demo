"""Deterministic synthetic CRM automation metadata for CASCADE demo scenarios."""

from typing import List
from backend.app.models import (
    Automation,
    AutomationType,
    CRMField,
    CRMObject,
    DemoScenario,
    DemoMetadataResponse,
    ProposedAction,
)


DEMO_OBJECTS: List[CRMObject] = [
    CRMObject(
        name="Opportunity",
        label="Opportunity",
        description="Represents a potential sales deal, revenue opportunity, and approval lifecycle.",
        fields=[
            CRMField(
                name="StageName",
                qualified_name="Opportunity.StageName",
                field_type="Picklist",
                description="Current stage of the opportunity (e.g., Prospecting, Negotiation, Closed Won).",
            ),
            CRMField(
                name="Amount",
                qualified_name="Opportunity.Amount",
                field_type="Currency",
                description="Expected total revenue value of the deal.",
            ),
            CRMField(
                name="RiskLevel",
                qualified_name="Opportunity.RiskLevel",
                field_type="Picklist",
                description="Calculated opportunity deal risk assessment level.",
            ),
            CRMField(
                name="DealTier",
                qualified_name="Opportunity.DealTier",
                field_type="Picklist",
                description="Deal tier classification based on total opportunity amount.",
            ),
            CRMField(
                name="ApproverRole",
                qualified_name="Opportunity.ApproverRole",
                field_type="Text",
                description="Required executive approval authority role.",
            ),
        ],
    ),
    CRMObject(
        name="Account",
        label="Account",
        description="Represents an enterprise organization, customer business account, and lifecycle tier.",
        fields=[
            CRMField(
                name="Type",
                qualified_name="Account.Type",
                field_type="Picklist",
                description="Account business relationship classification (e.g., Prospect, Enterprise Customer).",
            ),
            CRMField(
                name="CustomerStatus",
                qualified_name="Account.CustomerStatus",
                field_type="Picklist",
                description="Current lifecycle customer status of the account.",
            ),
            CRMField(
                name="AnnualRevenue",
                qualified_name="Account.AnnualRevenue",
                field_type="Currency",
                description="Reported annual company revenue.",
            ),
            CRMField(
                name="Description",
                qualified_name="Account.Description",
                field_type="Text",
                description="General account summary notes and description.",
            ),
        ],
    ),
    CRMObject(
        name="Contact",
        label="Contact",
        description="Represents an individual business contact associated with an account.",
        fields=[
            CRMField(
                name="Phone",
                qualified_name="Contact.Phone",
                field_type="Phone",
                description="Primary contact phone number.",
            ),
            CRMField(
                name="CleanPhone",
                qualified_name="Contact.CleanPhone",
                field_type="Text",
                description="Standardized, sanitized E.164 phone formatting.",
            ),
        ],
    ),
    CRMObject(
        name="Lead",
        label="Lead",
        description="Represents an inbound prospect or unqualified sales inquiry.",
        fields=[
            CRMField(
                name="Status",
                qualified_name="Lead.Status",
                field_type="Picklist",
                description="Current lead qualification status (e.g., Open, Working - Contacted, Qualified).",
            ),
            CRMField(
                name="Rating",
                qualified_name="Lead.Rating",
                field_type="Picklist",
                description="Calculated lead score rating tier (e.g., Hot, Warm, Cold).",
            ),
        ],
    ),
]


DEMO_AUTOMATIONS: List[Automation] = [
    # --------------------------------------------------------------------------
    # Scenario 3: Primary Recursive Risk & Downstream Cascade
    # --------------------------------------------------------------------------
    Automation(
        id="opp_risk_trigger",
        name="Opportunity Risk Trigger",
        type=AutomationType.APEX_TRIGGER.value,
        object="Opportunity",
        trigger_fields=["Opportunity.StageName"],
        reads=["Opportunity.StageName", "Opportunity.Amount"],
        writes=["Opportunity.RiskLevel"],
        description="Calculates Opportunity RiskLevel whenever StageName changes.",
    ),
    Automation(
        id="risk_assessment_flow",
        name="Risk Assessment Flow",
        type=AutomationType.RECORD_TRIGGERED_FLOW.value,
        object="Opportunity",
        trigger_fields=["Opportunity.RiskLevel"],
        reads=["Opportunity.RiskLevel"],
        writes=["Opportunity.StageName"],
        description="Re-evaluates and resets StageName if RiskLevel exceeds threshold (closes cycle).",
    ),
    Automation(
        id="revenue_status_flow",
        name="Revenue Status Flow",
        type=AutomationType.RECORD_TRIGGERED_FLOW.value,
        object="Opportunity",
        trigger_fields=["Opportunity.StageName"],
        reads=["Opportunity.StageName"],
        writes=["Account.CustomerStatus"],
        description="Propagates Opportunity Stage changes to Account CustomerStatus.",
    ),

    # --------------------------------------------------------------------------
    # Separate Scenario: Multiple-Writer Conflict
    # --------------------------------------------------------------------------
    Automation(
        id="customer_classification_flow",
        name="Customer Classification Flow",
        type=AutomationType.RECORD_TRIGGERED_FLOW.value,
        object="Account",
        trigger_fields=["Account.Type"],
        reads=["Account.Type", "Account.AnnualRevenue"],
        writes=["Account.CustomerStatus"],
        description="Assigns Account CustomerStatus based on Account Type.",
    ),
    Automation(
        id="account_lifecycle_trigger",
        name="Account Lifecycle Trigger",
        type=AutomationType.APEX_TRIGGER.value,
        object="Account",
        trigger_fields=["Account.Type"],
        reads=["Account.Type"],
        writes=["Account.CustomerStatus"],
        description="Enforces lifecycle policy and updates Account CustomerStatus on Account Type change.",
    ),

    # --------------------------------------------------------------------------
    # Scenario 1: Safe Action
    # --------------------------------------------------------------------------
    Automation(
        id="contact_clean_phone_flow",
        name="Contact Clean Phone Flow",
        type=AutomationType.RECORD_TRIGGERED_FLOW.value,
        object="Contact",
        trigger_fields=["Contact.Phone"],
        reads=["Contact.Phone"],
        writes=["Contact.CleanPhone"],
        description="Standardizes Contact phone number format with no downstream chains or cycles.",
    ),

    # --------------------------------------------------------------------------
    # Scenario 2: Non-Recursive Multi-Hop Cascade
    # --------------------------------------------------------------------------
    Automation(
        id="deal_size_categorizer_flow",
        name="Deal Size Categorizer Flow",
        type=AutomationType.RECORD_TRIGGERED_FLOW.value,
        object="Opportunity",
        trigger_fields=["Opportunity.Amount"],
        reads=["Opportunity.Amount"],
        writes=["Opportunity.DealTier"],
        description="Calculates DealTier based on Opportunity Amount.",
    ),
    Automation(
        id="executive_approval_rule",
        name="Executive Approval Rule",
        type=AutomationType.WORKFLOW_RULE.value,
        object="Opportunity",
        trigger_fields=["Opportunity.DealTier"],
        reads=["Opportunity.DealTier"],
        writes=["Opportunity.ApproverRole"],
        description="Assigns Executive ApproverRole when DealTier is set.",
    ),

    # --------------------------------------------------------------------------
    # Unrelated Disconnected Cycle Scenario (Lead domain)
    # Used to verify that cycle detection strictly scopes to reachable subgraphs
    # --------------------------------------------------------------------------
    Automation(
        id="lead_scoring_process",
        name="Lead Scoring Process",
        type=AutomationType.PROCESS_BUILDER.value,
        object="Lead",
        trigger_fields=["Lead.Status"],
        reads=["Lead.Status"],
        writes=["Lead.Rating"],
        description="Computes Lead Rating score on Lead Status update.",
    ),
    Automation(
        id="lead_status_sync_flow",
        name="Lead Status Sync Flow",
        type=AutomationType.RECORD_TRIGGERED_FLOW.value,
        object="Lead",
        trigger_fields=["Lead.Rating"],
        reads=["Lead.Rating"],
        writes=["Lead.Status"],
        description="Syncs Lead Status based on Rating (isolated Lead cycle).",
    ),
]


DEMO_SCENARIOS: List[DemoScenario] = [
    DemoScenario(
        id="safe",
        name="Scenario 1: Safe Field Modification",
        description="Standard field update triggering a single isolated flow with no downstream chains or recursive dependencies.",
        suggested_action=ProposedAction(
            object="Contact",
            field="Phone",
            proposed_value="+1-555-0199",
            affected_record_count=1,
        ),
    ),
    DemoScenario(
        id="cascade",
        name="Scenario 2: Multi-Hop Downstream Cascade",
        description="Multi-hop downstream propagation across objects without cycles or write conflicts.",
        suggested_action=ProposedAction(
            object="Opportunity",
            field="Amount",
            proposed_value=750000,
            affected_record_count=5,
        ),
    ),
    DemoScenario(
        id="recursive-risk",
        name="Scenario 3: Primary Recursive Risk & Cascade",
        description="Cross-automation recursive loop (Opportunity StageName ↔ RiskLevel) with downstream account status cascade.",
        suggested_action=ProposedAction(
            object="Opportunity",
            field="StageName",
            proposed_value="Negotiation/Review",
            affected_record_count=20,
        ),
    ),
    DemoScenario(
        id="multiple-writer",
        name="Scenario 4: Multiple-Writer Conflict",
        description="Field update that triggers multiple competing automations attempting to write to the same target field (Account.CustomerStatus).",
        suggested_action=ProposedAction(
            object="Account",
            field="Type",
            proposed_value="Enterprise Customer",
            affected_record_count=15,
        ),
    ),
]


def get_demo_objects() -> List[CRMObject]:
    """Returns a fresh copy of all demo CRM objects and field definitions."""
    return [obj.model_copy(deep=True) for obj in DEMO_OBJECTS]


def get_demo_automations() -> List[Automation]:
    """Returns a fresh copy of all demo automations."""
    return [auto.model_copy() for auto in DEMO_AUTOMATIONS]


def get_demo_scenarios() -> List[DemoScenario]:
    """Returns the predefined demo scenarios."""
    return [scenario.model_copy() for scenario in DEMO_SCENARIOS]


def get_demo_metadata() -> DemoMetadataResponse:
    """Returns a structured summary of the synthetic demo environment including objects and fields."""
    automations = get_demo_automations()
    objects = get_demo_objects()
    return DemoMetadataResponse(
        automations=automations,
        total_automations=len(automations),
        objects=objects,
    )
