"""Tests for CASCADE deterministic graph analyzer."""

import pytest
from backend.app.models import ProposedAction, RiskLevel
from backend.app.demo_data import get_demo_automations
from backend.app.analyzer import ImpactAnalyzer


@pytest.fixture
def analyzer() -> ImpactAnalyzer:
    """Fixture providing an initialized ImpactAnalyzer with demo metadata."""
    automations = get_demo_automations()
    return ImpactAnalyzer(automations)


class TestImpactAnalyzer:

    def test_safe_action_unmapped_field(self, analyzer: ImpactAnalyzer):
        """Test a proposed field change on an unmapped field with no automations."""
        action = ProposedAction(
            object="Account",
            field="Description",
            proposed_value="Updated enterprise account description",
            affected_record_count=10,
        )
        result = analyzer.analyze(action)

        assert result.proposed_action == action
        assert len(result.directly_triggered_automations) == 0
        assert len(result.reachable_automations) == 0
        assert len(result.reachable_fields) == 0
        assert len(result.cycles) == 0
        assert len(result.multiple_writer_conflicts) == 0
        assert result.metrics.directly_triggered_automations_count == 0
        assert result.metrics.max_cascade_depth == 0
        assert result.risk_level == RiskLevel.LOW

    def test_safe_action_isolated_flow(self, analyzer: ImpactAnalyzer):
        """Scenario 1: Test a safe field change triggering a single isolated flow with no cycles or conflicts."""
        action = ProposedAction(
            object="Contact",
            field="Phone",
            proposed_value="+1-555-0199",
            affected_record_count=1,
        )
        result = analyzer.analyze(action)

        assert len(result.directly_triggered_automations) == 1
        assert result.directly_triggered_automations[0].id == "contact_clean_phone_flow"
        assert len(result.reachable_automations) == 1
        assert result.reachable_fields == ["Contact.CleanPhone"]
        assert len(result.cycles) == 0
        assert len(result.multiple_writer_conflicts) == 0
        assert result.metrics.max_cascade_depth == 1
        assert result.risk_level == RiskLevel.LOW

    def test_explicit_trigger_vs_reads_distinction(self, analyzer: ImpactAnalyzer):
        """Verify that an automation is only triggered by explicit trigger_fields, not by fields it reads."""
        # Opportunity Risk Trigger reads Opportunity.Amount, but is triggered ONLY by Opportunity.StageName.
        # Deal Size Categorizer Flow is explicitly triggered by Opportunity.Amount.
        action = ProposedAction(
            object="Opportunity",
            field="Amount",
            proposed_value=500000,
            affected_record_count=1,
        )
        result = analyzer.analyze(action)

        directly_triggered_ids = [a.id for a in result.directly_triggered_automations]
        assert "deal_size_categorizer_flow" in directly_triggered_ids
        # opp_risk_trigger reads Opportunity.Amount, but MUST NOT be triggered by Opportunity.Amount
        assert "opp_risk_trigger" not in directly_triggered_ids

    def test_cascade_traversal_multi_hop(self, analyzer: ImpactAnalyzer):
        """Scenario 2: Test a multi-hop downstream cascade without cycles."""
        # Opportunity.Amount -> Deal Size Categorizer Flow -> Opportunity.DealTier -> Executive Approval Rule -> Opportunity.ApproverRole
        action = ProposedAction(
            object="Opportunity",
            field="Amount",
            proposed_value=750000,
            affected_record_count=5,
        )
        result = analyzer.analyze(action)

        assert len(result.directly_triggered_automations) == 1
        assert result.directly_triggered_automations[0].name == "Deal Size Categorizer Flow"

        reachable_auto_names = [a.name for a in result.reachable_automations]
        assert "Deal Size Categorizer Flow" in reachable_auto_names
        assert "Executive Approval Rule" in reachable_auto_names

        assert "Opportunity.DealTier" in result.reachable_fields
        assert "Opportunity.ApproverRole" in result.reachable_fields

        assert len(result.cycles) == 0
        assert len(result.multiple_writer_conflicts) == 0
        assert result.metrics.max_cascade_depth == 2
        assert result.risk_level == RiskLevel.LOW

        # Check path reconstruction
        assert len(result.cascade_paths) >= 1
        expected_path = [
            "Opportunity.Amount",
            "Deal Size Categorizer Flow",
            "Opportunity.DealTier",
            "Executive Approval Rule",
            "Opportunity.ApproverRole",
        ]
        assert any(p.steps == expected_path for p in result.cascade_paths)

    def test_reachable_cycle_detection_primary_scenario(self, analyzer: ImpactAnalyzer):
        """Scenario 3: Primary recursive risk scenario with reachable dependency cycle."""
        # Opportunity.StageName triggers Opportunity Risk Trigger (writes Opportunity.RiskLevel)
        # and Revenue Status Flow (writes Account.CustomerStatus).
        # Opportunity.RiskLevel triggers Risk Assessment Flow (writes Opportunity.StageName - cycle).
        action = ProposedAction(
            object="Opportunity",
            field="StageName",
            proposed_value="Negotiation/Review",
            affected_record_count=20,
        )
        result = analyzer.analyze(action)

        # Directly triggered
        directly_triggered_ids = [a.id for a in result.directly_triggered_automations]
        assert set(directly_triggered_ids) == {"opp_risk_trigger", "revenue_status_flow"}

        # Reachable automations
        reachable_auto_ids = [a.id for a in result.reachable_automations]
        assert set(reachable_auto_ids) == {"opp_risk_trigger", "risk_assessment_flow", "revenue_status_flow"}

        # Reachable downstream fields
        assert "Opportunity.RiskLevel" in result.reachable_fields
        assert "Account.CustomerStatus" in result.reachable_fields

        # Cycle detection
        assert len(result.cycles) == 1
        detected_cycle = result.cycles[0].cycle_path
        expected_cycle = [
            "Opportunity.StageName",
            "Opportunity Risk Trigger",
            "Opportunity.RiskLevel",
            "Risk Assessment Flow",
            "Opportunity.StageName",
        ]
        assert detected_cycle == expected_cycle

        # In this primary scenario, Account.CustomerStatus is written only by Revenue Status Flow in the reachable path,
        # so multiple_writer_conflicts must be empty.
        assert len(result.multiple_writer_conflicts) == 0

        # Risk level must be HIGH due to the recursive cycle
        assert result.risk_level == RiskLevel.HIGH
        assert result.metrics.reachable_cycles_count == 1

    def test_multiple_writer_conflict_detection(self, analyzer: ImpactAnalyzer):
        """Test deterministic multiple-writer conflict detection on Account.Type."""
        # Account.Type triggers both Customer Classification Flow and Account Lifecycle Trigger,
        # both writing to Account.CustomerStatus.
        action = ProposedAction(
            object="Account",
            field="Type",
            proposed_value="Enterprise Customer",
            affected_record_count=15,
        )
        result = analyzer.analyze(action)

        assert len(result.directly_triggered_automations) == 2
        assert len(result.cycles) == 0
        assert len(result.multiple_writer_conflicts) == 1

        conflict = result.multiple_writer_conflicts[0]
        assert conflict.field == "Account.CustomerStatus"
        assert set(conflict.writing_automations) == {
            "Customer Classification Flow",
            "Account Lifecycle Trigger",
        }

        # Risk level must be HIGH due to multiple-writer conflict
        assert result.risk_level == RiskLevel.HIGH
        assert result.metrics.multiple_writer_conflicts_count == 1

    def test_unrelated_cycles_are_strictly_excluded(self, analyzer: ImpactAnalyzer):
        """Verify that an unrelated cycle (e.g. Lead scoring cycle) is NOT reported when analyzing Opportunity.StageName."""
        action = ProposedAction(
            object="Opportunity",
            field="StageName",
            proposed_value="Closed Won",
            affected_record_count=1,
        )
        result = analyzer.analyze(action)

        # Confirm that only the Opportunity cycle is reported, not the Lead cycle
        assert len(result.cycles) == 1
        cycle_nodes_str = " ".join(result.cycles[0].cycle_path)
        assert "Lead" not in cycle_nodes_str
        assert "Lead Scoring Process" not in cycle_nodes_str
        assert "Lead Status Sync Flow" not in cycle_nodes_str

        # Now test Lead.Status to confirm Lead cycle IS detected when Lead is the target
        lead_action = ProposedAction(
            object="Lead",
            field="Status",
            proposed_value="Working - Contacted",
            affected_record_count=5,
        )
        lead_result = analyzer.analyze(lead_action)
        assert len(lead_result.cycles) == 1
        lead_cycle_str = " ".join(lead_result.cycles[0].cycle_path)
        assert "Lead.Status" in lead_cycle_str
        assert "Opportunity" not in lead_cycle_str
