# ⚡ ResolveAI — Enterprise AI Workforce

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20ResolveAI-6366F1?style=for-the-badge&logo=vercel&logoColor=white)](https://resolve-ai-wheat-phi.vercel.app/)
[![CI](https://github.com/shobhitrao/Resolve-Ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/shobhitrao/Resolve-Ai/actions/workflows/ci.yml)

<p align="center">
  <strong>Intelligent Agents. Grounded Knowledge. Predictive Insights. Controlled Automation.</strong>
</p>

<p align="center">
  An enterprise-grade AI workforce platform combining multi-agent intelligence, hybrid RAG, predictive machine learning, and human-in-the-loop workflow automation.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Node.js-24-339933?style=for-the-badge&logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white" />
  <img src="https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white" />
  <img src="https://img.shields.io/badge/LangGraph-Multi--Agent-orange?style=for-the-badge" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/RAG-Hybrid%20Retrieval-blueviolet?style=flat-square" />
  <img src="https://img.shields.io/badge/ML-XGBoost-red?style=flat-square&logo=python" />
  <img src="https://img.shields.io/badge/Database-MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img src="https://img.shields.io/badge/Vector%20DB-Qdrant-DC244C?style=flat-square" />
</p>

---

## 📌 Overview

**ResolveAI** is a multi-agent enterprise intelligence platform designed to transform organizational data into actionable, verifiable decisions.

It combines specialized AI agents, tenant-isolated knowledge retrieval, deterministic analytics, predictive ML pipelines, and approval-controlled automation into a unified architecture.

Instead of relying entirely on LLM-generated answers, ResolveAI introduces multiple verification and execution layers to improve reliability, traceability, and enterprise control.

### 🎯 Core Capabilities

| Capability | Description |
|---|---|
| 🤖 Multi-Agent Intelligence | Master, Specialist, and Verifier agents orchestrated through LangGraph. |
| 📚 Grounded RAG Engine | Hybrid dense and lexical retrieval with tenant isolation. |
| 📊 Predictive Analytics | Scikit-learn and XGBoost-powered ML pipelines. |
| 🧮 Deterministic Computation | Pandas and NumPy-based numerical analysis. |
| 🔐 Enterprise Security | JWT authentication, RBAC, and tenant-aware access control. |
| ⚙️ Workflow Automation | Human-in-the-loop approval for mutating actions. |
| 📝 Auditability | Immutable audit trail for traceable operations. |
| 🔄 Model Resilience | Multi-provider LLM routing with fallback mechanisms. |

---

## 🏗️ System Architecture

ResolveAI follows a modular, service-oriented architecture with clearly separated frontend, core API, AI orchestration, and shared contracts.

```text
                    ┌──────────────────────────┐
                    │       React Frontend     │
                    │  React 19 + TypeScript   │
                    │  Tailwind + Recharts     │
                    └────────────┬─────────────┘
                                 │
                        REST API / WebSocket
                                 │
                    ┌────────────▼─────────────┐
                    │        Core API          │
                    │    Express + Node.js     │
                    │                          │
                    │  JWT + RBAC              │
                    │  Tenant Authorization    │
                    │  Cache + Audit Trail     │
                    │  Socket.IO               │
                    └────────────┬─────────────┘
                                 │
                           AI Service API
                                 │
                    ┌────────────▼─────────────┐
                    │       AI ENGINE          │
                    │      FastAPI + Python    │
                    │                          │
                    │  ┌────────────────────┐  │
                    │  │  LangGraph Agents  │  │
                    │  │                    │  │
                    │  │  Master Agent      │  │
                    │  │       ↓            │  │
                    │  │  Specialist Agent  │  │
                    │  │       ↓            │  │
                    │  │  Verifier Agent    │  │
                    │  └────────────────────┘  │
                    │                          │
                    │  Hybrid RAG + ML Engine  │
                    │  LLM Provider Router     │
                    │  Deterministic Analytics │
                    └────────────┬─────────────┘
                                 │
             ┌───────────────────┼──────────────────┐
             │                   │                  │
       ┌─────▼─────┐      ┌──────▼─────┐     ┌──────▼──────┐
       │  Qdrant   │      │  MongoDB   │     │    Redis    │
       │ Vector DB │      │  Database  │     │   Cache     │
       └───────────┘      └────────────┘     └─────────────┘
```

### 📂 Monorepo Structure

```text
ResolveAI/
│
├── apps/
│   │
│   ├── web/                  # React Frontend
│   │   ├── React 19
│   │   ├── TypeScript
│   │   ├── Vite
│   │   ├── Tailwind CSS
│   │   ├── Recharts
│   │   └── Socket.IO Client
│   │
│   ├── api/                  # Core Backend
│   │   ├── Node.js 24
│   │   ├── Express
│   │   ├── TypeScript
│   │   ├── Mongoose
│   │   ├── MongoDB Atlas
│   │   ├── Redis / Memory L1 Cache
│   │   ├── Socket.IO
│   │   ├── JWT + RBAC
│   │   └── Immutable Audit Trail
│   │
│   └── ai-engine/            # AI & ML Engine
│       ├── Python 3.12
│       ├── FastAPI
│       ├── LangGraph
│       ├── Qdrant
│       ├── BM25
│       ├── Gemini / OpenAI
│       ├── Pandas / NumPy
│       ├── Scikit-learn
│       └── XGBoost
│
├── packages/
│   └── shared-types/         # Shared TypeScript Contracts
│
├── .env.example
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

---

## 🧠 Multi-Agent Intelligence — LangGraph

ResolveAI uses a structured multi-agent workflow to separate task planning, domain execution, and response verification.

### Agent Execution Pipeline

| Agent | Responsibility |
|---|---|
| 🧭 Master Agent | Understands requests, coordinates execution, and delegates tasks. |
| 🔬 Specialist Agent | Performs domain-specific retrieval, analytics, and task execution. |
| 🛡️ Verifier Agent | Evaluates evidence, validates outputs, and checks groundedness. |

**Execution Flow:**

```text
       User Query
           │
           ▼
     Master Agent
           │
           ▼
   Task Classification
           │
           ▼
   Specialist Agent
           │
     ┌─────┴──────┐
     ▼            ▼
  Hybrid RAG   ML / Tools
     │            │
     └─────┬──────┘
           │
           ▼
     Verifier Agent
           │
      ┌────┴─────┐
      ▼          ▼
   Verified   Insufficient
   Response     Evidence
      │          │
      ▼          ▼
    Output     Refusal
```

---

## 🛡️ Five-Layer Accuracy Architecture

ResolveAI implements five complementary reliability mechanisms to reduce hallucinations, isolate organizational data, and control automated operations.

### 01. Tenant-Isolated Hybrid RAG

Combines semantic and lexical retrieval to improve knowledge discovery.

- **Dense Retrieval:** Embedded Qdrant vector search.
- **Lexical Retrieval:** BM25 keyword-based search.
- **Ranking:** Reciprocal Rank Fusion (RRF).
- **Isolation:** Strict `company_id` filtering.

```text
Knowledge Query
      │
      ├── Dense Vector Search
      │       └── Qdrant
      │
      ├── Lexical Search
      │       └── BM25
      │
      ▼
 Reciprocal Rank Fusion
      │
      ▼
 Tenant-Filtered Context
```

### 02. Deterministic Tool Execution

Numerical computations are performed using Python tools rather than relying on LLM-generated arithmetic.

**Technology:** Pandas + NumPy

Example tool:

```python
analyze_tenant_datasets()
```

This separates deterministic calculations from natural-language reasoning.

### 03. LangGraph Verifier Gate

Every draft response passes through an evidence-verification stage.

- Checks retrieved knowledge chunks.
- Validates tool-generated outputs.
- Evaluates response groundedness.
- Produces a groundedness score (0–100%).
- Refuses unsupported answers using `insufficient_evidence`.

### 04. Multi-Provider LLM Router

A provider-routing layer improves resilience against individual model-provider failures.

| Priority | Provider | Integration |
|---|---|---|
| Primary | Google Gemini | `google-genai` |
| Fallback | OpenAI | `openai` |
| Final Fallback | Extractive Synthesis | Grounded context |

### 05. Human-in-the-Loop Approval Gate

ResolveAI keeps sensitive or mutating operations under human supervision.

**Workflow:**

```text
AI Proposed Action
        │
        ▼
  Approval Queue
        │
        ▼
 Manager / Admin Review
        │
   ┌────┴─────┐
   ▼          ▼
 Approve     Reject
   │          │
   ▼          ▼
 Execute    Stop Action
   │
   ▼
 Episodic Qdrant Memory
```

Approved fixes feed back into episodic Qdrant memory.

---

## ⚙️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS |
| Visualization | Recharts |
| Real-Time | Socket.IO |
| Core Backend | Node.js 24, Express |
| Backend Language | TypeScript |
| Database | MongoDB Atlas, Mongoose |
| Caching | Redis, In-Memory L1 |
| AI Backend | Python 3.12, FastAPI |
| Agent Orchestration | LangGraph |
| Vector Database | Embedded Qdrant |
| Retrieval | BM25, Hybrid Search, RRF |
| LLM Providers | Google Gemini, OpenAI |
| Data Processing | Pandas, NumPy |
| Machine Learning | Scikit-learn, XGBoost |
| Authentication | JWT |
| Authorization | Role-Based Access Control |
| Package Manager | pnpm |

---

## 🚀 Local Development Setup

### Prerequisites

Ensure the following tools are installed:

- Node.js 24+
- Python 3.12
- pnpm
- Git
- MongoDB Atlas account (optional)
- Redis instance (optional)
- Gemini API key (optional)
- OpenAI API key (optional)

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd ResolveAI
```

### 2. Configure Environment Variables

Create your environment file:

```bash
cp .env.example .env
```

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure the optional services and credentials in `.env`:

```env
MONGODB_URI=
REDIS_URL=
GEMINI_API_KEY=
OPENAI_API_KEY=
```

Use the actual environment variable names expected by each application.

### 3. Install Dependencies

```bash
pnpm install
```

### 4. Start the AI Engine

```powershell
cd apps/ai-engine
```

Create and activate the virtual environment if it does not already exist:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install Python dependencies using the project's dependency file.

Start FastAPI:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8010
```

**AI Engine:** `http://127.0.0.1:8010`

### 5. Start the Core API

Open another terminal from the project root:

```bash
pnpm --filter @resolveai/api dev
```

**Core API:** `http://localhost:4100`

### 6. Start the Frontend

Open another terminal from the project root:

```bash
pnpm --filter @resolveai/web dev
```

**Frontend:** `http://localhost:5180`

### Local Service Endpoints

| Service | URL |
|---|---|
| Frontend | http://localhost:5180 |
| Core API | http://localhost:4100 |
| AI Engine | http://127.0.0.1:8010 |

---

## 🔐 Security & Governance

Security and controlled execution are integral to the ResolveAI architecture.

- **JWT Authentication:** Token-based authentication.
- **RBAC:** Role-based access control.
- **Tenant Isolation:** Company-scoped knowledge retrieval.
- **Approval Workflows:** Human authorization for mutating actions.
- **Audit Trail:** Immutable operation history.
- **Evidence Verification:** Unsupported responses are rejected by the verifier layer.

> Enterprise AI should not only generate answers. It should provide evidence, respect access boundaries, and keep critical operations under human control.

---

## 📈 Engineering Principles

ResolveAI is designed around the following engineering principles:

1. **Evidence over assumptions** — Ground responses in retrieved organizational knowledge.
2. **Deterministic over probabilistic computation** — Use code for numerical analysis.
3. **Isolation by design** — Enforce tenant boundaries in knowledge retrieval.
4. **Verification before delivery** — Validate generated responses before returning them.
5. **Human control over mutations** — Require approval for sensitive changes.
6. **Traceability by default** — Maintain an auditable record of operations.

---

## 🗺️ Project Roadmap

- [x] Modular monorepo architecture
- [x] Multi-agent orchestration architecture
- [x] Hybrid RAG architecture
- [x] Multi-provider LLM routing architecture
- [x] Deterministic analytics architecture
- [x] Verifier and groundedness architecture
- [x] Human-in-the-loop approval architecture
- [ ] Expanded enterprise integrations
- [ ] Advanced model evaluation and benchmarking

---

## 🧪 Continuous Integration

The GitHub Actions workflow checks the shared TypeScript package, builds and tests the API, builds the web app, installs the Python AI-engine dependencies, and runs its Pytest suite.

[View workflow runs](https://github.com/shobhitrao/Resolve-Ai/actions/workflows/ci.yml)

## 📄 License

This project is licensed under the [MIT License](LICENSE).
