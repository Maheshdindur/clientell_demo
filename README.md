# CASCADE

> **Pre-execution impact analysis for AI-driven CRM changes.**

CASCADE is a lightweight, deterministic impact analysis engine, FastAPI backend, and interactive React UI designed to inspect explicitly modeled CRM automation dependencies (Apex Triggers, Record-Triggered Flows, Process Builders, Workflow Rules) before an AI agent performs field mutations in enterprise CRM environments.

---

## 🎯 Purpose & Scope

In automation-heavy enterprise CRM systems (e.g., Salesforce), an automated agent modifying a single field (such as `Opportunity.StageName`) can inadvertently trigger cascading side effects, recursive execution loops, or write conflicts with other active automations.

CASCADE answers:
> *"If an AI agent is about to perform a specific change in an automation-heavy CRM environment, can we analyze the explicitly modeled downstream dependencies and flag potential risks before execution?"*

### ⚠️ Scope & Honesty Rules
- **Synthetic Demo Metadata**: Uses explicitly modeled synthetic CRM metadata for demo scenarios.
- **Explicit Relationships**: Findings are based strictly on explicit `trigger_fields`, `reads`, and `writes` declarations.
- **Deterministic**: Does not use LLMs or nondeterministic heuristics for dependency analysis.
- **Not Full Salesforce Runtime**: Does not simulate runtime governor limits, formula field evaluations, or undocumented Salesforce runtime behaviors.

---

## 🏗️ Architecture

```text
React 18 + @xyflow/react UI (frontend/)
    ↓ [Native Fetch to http://127.0.0.1:8000]
FastAPI Layer (backend/app/main.py)
    ↓ [Pydantic Validation via ProposedAction]
Analyzer Service (backend/app/analyzer.py)
    ↓
NetworkX Graph Builder (backend/app/graph_builder.py)
    ├── Field Nodes ('field:Object.Field')
    └── Automation Nodes ('automation:id')
    └── Explicit Edge Semantics:
        ├── Field --triggers--> Automation (Explicitly triggers execution)
        ├── Field --reads-----> Automation (Passive consumed input)
        └── Automation --writes--> Field (Field mutation)
    ↓
Deterministic Analysis Pipeline
    ├── 1. Directly Triggered Automations (outgoing 'triggers' edges)
    ├── 2. Reachable Execution Subgraph (nodes reachable via 'triggers' and 'writes')
    ├── 3. Cascade Paths & Max Depth (simple paths & automation execution hop counter)
    ├── 4. Reachable Cycles (nx.simple_cycles scoped strictly to reachable subgraph)
    ├── 5. Multiple-Writer Conflicts (fields with >= 2 reachable incoming writer automations)
    └── 6. Deterministic Risk Classification (LOW / MEDIUM / HIGH)
    ↓
Structured AnalysisResult Response
    ↓
Interactive UI: Risk Badge, Stepper Path, Metrics, & Live DAG
```

---

## 🚀 Setup & Startup

### 1. Backend Setup & Startup

```bash
# Setup Python virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install backend dependencies
pip install -r backend/requirements.txt

# Run backend tests (analyzer + API)
PYTHONPATH=. pytest -v

# Start FastAPI server (runs on http://127.0.0.1:8000)
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

### 2. Frontend Setup & Startup

```bash
# In a separate terminal, navigate to frontend
cd frontend

# Install dependencies
npm install

# Build for production verification
npm run build

# Start Vite development server (runs on http://127.0.0.1:5173)
npm run dev
```

Open `http://127.0.0.1:5173` in your browser to experience the interactive demo.

---

## 📡 API Endpoints

| Method | Endpoint | Description | Response Model |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Health check endpoint | `HealthResponse` |
| `GET` | `/demo-scenarios` | Predefined demo scenarios for UI selection | `List[DemoScenario]` |
| `GET` | `/demo-metadata` | Summary of synthetic automations & objects | `DemoMetadataResponse` |
| `POST` | `/analyze` | Run deterministic pre-execution impact analysis | `AnalysisResult` |

---

## 🧪 Example Request: `POST /analyze`

### Request (cURL)
```bash
curl -X POST "http://127.0.0.1:8000/analyze" \
  -H "Content-Type: application/json" \
  -d '{
    "object": "Opportunity",
    "field": "StageName",
    "proposed_value": "Closed Won",
    "affected_record_count": 500
  }'
```

### Response (200 OK)
```json
{
  "proposed_action": {
    "object": "Opportunity",
    "field": "StageName",
    "proposed_value": "Closed Won",
    "affected_record_count": 500
  },
  "directly_triggered_automations": [
    {
      "id": "opp_risk_trigger",
      "name": "Opportunity Risk Trigger",
      "type": "Apex Trigger",
      "object": "Opportunity",
      "trigger_fields": ["Opportunity.StageName"],
      "reads": ["Opportunity.StageName", "Opportunity.Amount"],
      "writes": ["Opportunity.RiskLevel"],
      "description": "Calculates Opportunity RiskLevel whenever StageName changes."
    },
    {
      "id": "revenue_status_flow",
      "name": "Revenue Status Flow",
      "type": "Record-Triggered Flow",
      "object": "Opportunity",
      "trigger_fields": ["Opportunity.StageName"],
      "reads": ["Opportunity.StageName"],
      "writes": ["Account.CustomerStatus"],
      "description": "Propagates Opportunity Stage changes to Account CustomerStatus."
    }
  ],
  "reachable_automations": [
    {
      "id": "opp_risk_trigger",
      "name": "Opportunity Risk Trigger",
      "type": "Apex Trigger",
      "object": "Opportunity",
      "trigger_fields": ["Opportunity.StageName"],
      "reads": ["Opportunity.StageName", "Opportunity.Amount"],
      "writes": ["Opportunity.RiskLevel"],
      "description": "Calculates Opportunity RiskLevel whenever StageName changes."
    },
    {
      "id": "revenue_status_flow",
      "name": "Revenue Status Flow",
      "type": "Record-Triggered Flow",
      "object": "Opportunity",
      "trigger_fields": ["Opportunity.StageName"],
      "reads": ["Opportunity.StageName"],
      "writes": ["Account.CustomerStatus"],
      "description": "Propagates Opportunity Stage changes to Account CustomerStatus."
    },
    {
      "id": "risk_assessment_flow",
      "name": "Risk Assessment Flow",
      "type": "Record-Triggered Flow",
      "object": "Opportunity",
      "trigger_fields": ["Opportunity.RiskLevel"],
      "reads": ["Opportunity.RiskLevel"],
      "writes": ["Opportunity.StageName"],
      "description": "Re-evaluates and resets StageName if RiskLevel exceeds threshold (closes cycle)."
    }
  ],
  "reachable_fields": [
    "Account.CustomerStatus",
    "Opportunity.RiskLevel"
  ],
  "cascade_paths": [
    {
      "steps": [
        "Opportunity.StageName",
        "Revenue Status Flow",
        "Account.CustomerStatus"
      ]
    }
  ],
  "cycles": [
    {
      "cycle_path": [
        "Opportunity.StageName",
        "Opportunity Risk Trigger",
        "Opportunity.RiskLevel",
        "Risk Assessment Flow",
        "Opportunity.StageName"
      ],
      "description": "Modeled recursive dependency cycle involving 4 nodes."
    }
  ],
  "multiple_writer_conflicts": [],
  "metrics": {
    "directly_triggered_automations_count": 2,
    "reachable_automations_count": 3,
    "reachable_fields_count": 2,
    "max_cascade_depth": 2,
    "reachable_cycles_count": 1,
    "multiple_writer_conflicts_count": 0
  },
  "risk_level": "HIGH"
}
```

---

## 📊 Predefined Demo Scenarios

1. **Safe Action (`Contact.Phone`)**:
   - Updates `Contact.Phone` triggering isolated `Contact Clean Phone Flow` updating `Contact.CleanPhone`.
   - Result: `LOW` risk (0 cycles, 0 conflicts, depth = 1).

2. **Multi-Hop Non-Recursive Cascade (`Opportunity.Amount`)**:
   - `Opportunity.Amount` → `Deal Size Categorizer Flow` → `Opportunity.DealTier` → `Executive Approval Rule` → `Opportunity.ApproverRole`.
   - Result: Multi-hop cross-field cascade, max depth = 2, `LOW` risk.

3. **Primary Recursive Risk (`Opportunity.StageName`)**:
   - `Opportunity.StageName` triggers `Opportunity Risk Trigger` (writes `Opportunity.RiskLevel`) and `Revenue Status Flow` (writes `Account.CustomerStatus`).
   - `Opportunity.RiskLevel` triggers `Risk Assessment Flow` (writes `Opportunity.StageName`), closing a cycle.
   - Result: `HIGH` risk, exact closed loop detected.

4. **Multiple-Writer Conflict (`Account.Type`)**:
   - `Account.Type` triggers both `Customer Classification Flow` and `Account Lifecycle Trigger`, both attempting to write `Account.CustomerStatus`.
   - Result: `HIGH` risk, potential multiple-writer collision detected.

5. **Cycle Isolation Verification (`Lead.Status`)**:
   - An independent cycle in the `Lead` domain (`Lead Scoring Process` ↔ `Lead Status Sync Flow`) is isolated and strictly excluded when analyzing `Opportunity` actions.
