"""API integration tests for CASCADE FastAPI endpoints."""

import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.models import RiskLevel


@pytest.fixture
def client() -> TestClient:
    """Fixture providing a FastAPI TestClient."""
    return TestClient(app)


class TestCascadeAPI:

    def test_health_endpoint(self, client: TestClient):
        """Verify GET /api/health returns 200 and valid health schema."""
        response = client.get("/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "cascade"

    def test_get_demo_scenarios(self, client: TestClient):
        """Verify GET /api/demo-scenarios returns all expected predefined scenarios."""
        response = client.get("/api/demo-scenarios")
        assert response.status_code == 200
        scenarios = response.json()
        assert isinstance(scenarios, list)
        assert len(scenarios) == 4

        scenario_ids = [s["id"] for s in scenarios]
        assert "safe" in scenario_ids
        assert "cascade" in scenario_ids
        assert "recursive-risk" in scenario_ids
        assert "multiple-writer" in scenario_ids

        # Verify structure of each scenario
        for s in scenarios:
            assert "id" in s
            assert "name" in s
            assert "description" in s
            assert "suggested_action" in s
            assert "object" in s["suggested_action"]
            assert "field" in s["suggested_action"]

    def test_get_demo_metadata(self, client: TestClient):
        """Verify GET /api/demo-metadata returns synthetic CRM environment summary with rich objects and fields."""
        response = client.get("/api/demo-metadata")
        assert response.status_code == 200
        data = response.json()
        assert "automations" in data
        assert "total_automations" in data
        assert "objects" in data
        assert data["total_automations"] == len(data["automations"])
        assert len(data["objects"]) == 4

        object_names = [o["name"] for o in data["objects"]]
        assert "Opportunity" in object_names
        assert "Account" in object_names
        assert "Contact" in object_names
        assert "Lead" in object_names

        # Verify Opportunity fields
        opp_obj = next(o for o in data["objects"] if o["name"] == "Opportunity")
        assert opp_obj["label"] == "Opportunity"
        assert len(opp_obj["fields"]) == 5
        opp_field_names = [f["name"] for f in opp_obj["fields"]]
        assert "StageName" in opp_field_names
        assert "Amount" in opp_field_names
        assert "RiskLevel" in opp_field_names
        assert "DealTier" in opp_field_names
        assert "ApproverRole" in opp_field_names

        # Verify field structure
        stage_field = next(f for f in opp_obj["fields"] if f["name"] == "StageName")
        assert stage_field["qualified_name"] == "Opportunity.StageName"
        assert stage_field["field_type"] == "Picklist"
        assert "Current stage" in stage_field["description"]

    def test_post_analyze_valid_safe_action(self, client: TestClient):
        """Verify POST /api/analyze returns 200 and low risk for a safe action."""
        payload = {
            "object": "Contact",
            "field": "Phone",
            "proposed_value": "+1-555-0199",
            "affected_record_count": 1,
        }
        response = client.post("/api/analyze", json=payload)
        assert response.status_code == 200
        data = response.json()

        assert data["proposed_action"]["object"] == "Contact"
        assert data["proposed_action"]["field"] == "Phone"
        assert len(data["directly_triggered_automations"]) == 1
        assert data["directly_triggered_automations"][0]["id"] == "contact_clean_phone_flow"
        assert len(data["cycles"]) == 0
        assert len(data["multiple_writer_conflicts"]) == 0
        assert data["risk_level"] == RiskLevel.LOW.value

    def test_post_analyze_primary_recursive_scenario(self, client: TestClient):
        """Verify POST /api/analyze returns reachable cycle and HIGH risk for Opportunity.StageName."""
        payload = {
            "object": "Opportunity",
            "field": "StageName",
            "proposed_value": "Closed Won",
            "affected_record_count": 500,
        }
        response = client.post("/api/analyze", json=payload)
        assert response.status_code == 200
        data = response.json()

        # Check directly triggered
        direct_ids = [a["id"] for a in data["directly_triggered_automations"]]
        assert "opp_risk_trigger" in direct_ids
        assert "revenue_status_flow" in direct_ids

        # Check reachable cycle
        assert len(data["cycles"]) == 1
        cycle = data["cycles"][0]["cycle_path"]
        expected_cycle = [
            "Opportunity.StageName",
            "Opportunity Risk Trigger",
            "Opportunity.RiskLevel",
            "Risk Assessment Flow",
            "Opportunity.StageName",
        ]
        assert cycle == expected_cycle

        # Check metrics and risk
        assert data["metrics"]["reachable_cycles_count"] == 1
        assert data["risk_level"] == RiskLevel.HIGH.value

    def test_post_analyze_multiple_writer_scenario(self, client: TestClient):
        """Verify POST /api/analyze detects multiple-writer conflicts on Account.Type."""
        payload = {
            "object": "Account",
            "field": "Type",
            "proposed_value": "Enterprise Customer",
            "affected_record_count": 15,
        }
        response = client.post("/api/analyze", json=payload)
        assert response.status_code == 200
        data = response.json()

        assert len(data["multiple_writer_conflicts"]) == 1
        conflict = data["multiple_writer_conflicts"][0]
        assert conflict["field"] == "Account.CustomerStatus"
        assert set(conflict["writing_automations"]) == {
            "Customer Classification Flow",
            "Account Lifecycle Trigger",
        }
        assert data["risk_level"] == RiskLevel.HIGH.value

    def test_post_analyze_invalid_payload(self, client: TestClient):
        """Verify POST /api/analyze rejects invalid payloads with 422 Unprocessable Entity."""
        # Missing required 'field' property
        invalid_payload = {
            "object": "Opportunity",
            "proposed_value": "Closed Won",
        }
        response = client.post("/api/analyze", json=invalid_payload)
        assert response.status_code == 422

        # Completely empty payload
        response_empty = client.post("/api/analyze", json={})
        assert response_empty.status_code == 422
