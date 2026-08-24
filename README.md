# CASCADE

> **Deterministic pre-execution impact analysis & AI risk advisor for enterprise CRM mutations.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-clientell--demo.vercel.app-6366f1?style=for-the-badge&logo=vercel)](https://clientell-demo.vercel.app/)
[![Python](https://img.shields.io/badge/Python-3.12-3776ab?style=flat-square&logo=python)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![NetworkX](https://img.shields.io/badge/NetworkX-3.2+-blue?style=flat-square)](https://networkx.org)
[![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react)](https://react.dev)
[![Groq](https://img.shields.io/badge/Groq-openai%2Fgpt--oss--120b-f55036?style=flat-square)](https://groq.com)

---

## ⚡ The Problem: Blind AI CRM Mutations

Enterprise CRMs (like Salesforce) are complex, reactive ecosystems with dozens of active **Apex Triggers**, **Record-Triggered Flows**, and **Workflow Rules**.

When an autonomous AI agent modifies a single field (e.g., setting `Opportunity.StageName = "Closed Won"` across 500 records), it often triggers unpredictable side effects:
- **Runaway Recursive Loops**: Automation A updates Field B $\to$ Flow B updates Field A $\to$ Salesforce governor limits hit ($16\times$ depth exceeded).
- **Multiple-Writer Conflicts**: Multiple downstream flows race to overwrite the same customer attribute simultaneously.
- **Unintended Cascade Explosions**: A single field mutation cascading through 4+ layers of unmonitored downstream objects.

**CASCADE provides a pre-execution safety gate**: before any AI agent or batch mutation executes, CASCADE deterministically traverses the automation dependency graph, calculates blast radius, detects recursive cycles, and uses an LLM to explain risks to the engineering team.

---

## 🧠 Core Architecture: Deterministic Truth + Grounded AI

```text
       Proposed Mutation (e.g. Opportunity.StageName = "Closed Won")
                                  │
                                  ▼
               ┌──────────────────────────────────────┐
               │    Deterministic Engine (NetworkX)   │
               │   • Traverses trigger/write DAG      │
               │   • Detects recursive cycle loops    │
               │   • Identifies multiple-writer paths │
               │   • Computes max cascade depth       │
               └──────────────────┬───────────────────┘
                                  │
                       Structured AnalysisResult
                        (Authoritative Truth)
                                  │
                                  ▼
               ┌──────────────────────────────────────┐
               │   CASCADE AI Risk Advisor (Groq)     │
               │        (openai/gpt-oss-120b)         │
               │   • Strict grounding on graph data   │
               │   • Separates "Detected" vs "Advise" │
               │   • Transaction-scoped follow-up Q&A │
               └──────────────────┬───────────────────┘
                                  │
                                  ▼
     Interactive 5-Tier Engineering Console (React + React Flow + Vite)
```

### Key Engineering Principles
1. **The LLM never guesses dependencies**: Cycle detection, reachable nodes, and risk classifications are calculated **100% deterministically** using graph theory (`networkx.simple_cycles`).
2. **Strict Grounding**: The AI layer (Groq `openai/gpt-oss-120b`) is strictly constrained to the deterministic graph output—it cannot hallucinate fields, edges, or cycles.
3. **Decoupled Architecture**: The graph engine operates on explicit CRM dependency schemas, designed to plug into live Salesforce Tooling & Metadata APIs.

---

## ✨ Features

- **🛡️ Pre-Flight Impact Analysis**: Instant deterministic risk evaluation (`HIGH`, `MEDIUM`, `LOW`) with metrics on directly triggered automations, reachable fields, and cascade depth.
- **🔄 Recursive Cycle Detection**: Pinpoints exact loop sequences (e.g., `Opportunity.StageName` $\to$ `Apex Trigger` $\to$ `RiskLevel` $\to$ `Flow` $\to$ `StageName`).
- **⚔️ Multiple-Writer Collision Isolation**: Highlights fields targeted by multiple simultaneous automations.
- **🤖 Groq AI Risk Advisor**: Explains the root cause of risk and recommends actionable mitigation steps (e.g., recursion guard flags, batch limits).
- **💬 Transaction-Scoped Chat**: Contextual conversational memory per unique transaction in React memory (zero persistence, cleared on refresh).
- **📊 Visual Execution DAG**: Interactive node-graph rendering with zoom, pan, and visual cycle path highlighting powered by `@xyflow/react`.
- **🔍 Synthetic CRM Explorer**: Live dual-view explorer of modeled synthetic CRM objects (`Opportunity`, `Account`, `Contact`, `Lead`) and automation definitions.

---

## 📡 API Contract

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health status. |
| `GET` | `/api/demo-scenarios` | Predefined enterprise CRM demo scenarios. |
| `GET` | `/api/demo-metadata` | Inspection metadata for synthetic CRM objects & fields. |
| `POST` | `/api/analyze` | Deterministic dependency graph analysis. |
| `POST` | `/api/ai/explain` | Grounded AI risk summary & remediation steps via Groq. |
| `POST` | `/api/ai/chat` | Follow-up conversational Q&A within active transaction context. |

---

## 🚀 Quickstart (Local Development)

### 1. Backend (FastAPI + NetworkX + Groq)
```bash
# Setup virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# (Optional) Export your Groq API Key for live AI reasoning
export GROQ_API_KEY="gsk_..."

# Start FastAPI server
uvicorn backend.app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
# In a separate terminal
npm install --prefix frontend
npm run dev --prefix frontend
```

Open **`http://localhost:5173`** in your browser. The Vite dev server automatically proxies all `/api/*` calls to `:8000`.

### 3. Run Backend Test Suite (20 Tests)
```bash
PYTHONPATH=backend pytest -v
```

---

## ☁️ Deployment (Vercel Multi-Service)

CASCADE is configured for zero-config deployment using Vercel Multi-Service:
- **Frontend**: Vite SPA automatically built from `frontend/`
- **Backend**: FastAPI Python Serverless runtime loaded from `backend/`
- **Rewrites**: Clean `/api/(.*)` routing preserving a unified origin domain.

Live Production URL: **[clientell-demo.vercel.app](https://clientell-demo.vercel.app/)**
