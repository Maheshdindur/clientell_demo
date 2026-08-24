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
    ↓ [Native Fetch to relative /api/* paths]
Vite Dev Proxy (Local) / Vercel Serverless Rewrites (Production)
    ↓
FastAPI Layer (backend/app/main.py / api/index.py)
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

## 📡 API Endpoints (Uniform `/api` Namespace)

| Method | Endpoint | Description | Response Model |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Health check endpoint | `HealthResponse` |
| `GET` | `/api/demo-scenarios` | Predefined demo scenarios for UI selection | `List[DemoScenario]` |
| `GET` | `/api/demo-metadata` | Summary of synthetic automations & objects | `DemoMetadataResponse` |
| `POST` | `/api/analyze` | Run deterministic pre-execution impact analysis | `AnalysisResult` |

---

## 🧪 Example Request: `POST /api/analyze`

### Request (cURL)
```bash
curl -X POST "http://127.0.0.1:8000/api/analyze" \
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

## 💻 Local Development Setup

### 1. Backend Startup

```bash
# Setup Python virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run backend tests
PYTHONPATH=backend pytest -v

# Start FastAPI server (runs on http://127.0.0.1:8000)
PYTHONPATH=backend uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive OpenAPI documentation: `http://127.0.0.1:8000/docs`

### 2. Frontend Startup

```bash
# In a separate terminal, install dependencies
npm install --prefix frontend

# Start Vite dev server (runs on http://127.0.0.1:5173)
npm run dev --prefix frontend
```

The Vite dev server automatically proxies all `/api/*` calls from `http://127.0.0.1:5173/api/*` to `http://127.0.0.1:8000/api/*`.

---

## ☁️ Vercel Deployment Guide

CASCADE is configured for zero-configuration, single-project full-stack deployment on Vercel:
- **Vite SPA Frontend**: Built and served from `frontend/dist`.
- **FastAPI Backend**: Run natively as a Python Serverless Function via `api/index.py` using `vercel.json` rewrites.

### Deployment Steps:

1. **Push to GitHub**:
   ```bash
   git add .
   git commit -m "feat: configure unified Vercel deployment with /api routing"
   git push origin main
   ```

2. **Import Project into Vercel**:
   - Log into [vercel.com](https://vercel.com) and click **"Add New..."** → **"Project"**.
   - Select your GitHub repository (`cascade`).
   - Keep default settings (**Root Directory**: `.`, **Framework Preset**: `Vite`).
   - Click **"Deploy"**.

3. **Automatic Cloud Routing**:
   - Vercel automatically installs Python dependencies from root `requirements.txt`.
   - Vercel builds the React frontend via root `package.json` (`npm run build --prefix frontend`).
   - `vercel.json` routes all `/api/*` requests to the Python serverless function and all other paths to the SPA `index.html`.
   - **Zero CORS configuration required** because both frontend and API are served on the same origin domain!
