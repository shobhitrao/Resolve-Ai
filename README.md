# ResolveAI — Enterprise AI Workforce

Multi-agent enterprise intelligence, grounded RAG knowledge engine, predictive ML analytics, and human-in-the-loop workflow automation platform.

## Architecture

- **`apps/web`** — React 19, TypeScript, Vite, Tailwind CSS, Recharts, Socket.IO client
- **`apps/api`** — Node.js 24, Express, TypeScript, Mongoose (MongoDB Atlas), Redis/Memory L1 cache, Socket.IO, JWT + RBAC, immutable audit trail
- **`apps/ai-engine`** — Python 3.12, FastAPI, LangGraph (`Master -> Specialist -> Verifier`), Embedded Qdrant + BM25 Hybrid RAG, Gemini/OpenAI multi-provider router, Scikit-learn + XGBoost ML pipelines
- **`packages/shared-types`** — Shared TypeScript DTOs and RBAC contracts

## 5-Layer Accuracy Guarantee

1. **Tenant-Isolated Hybrid RAG:** Embedded Qdrant dense search + BM25 lexical scoring with Reciprocal Rank Fusion (RRF), strictly filtered by `company_id`.
2. **Deterministic Tool Execution:** Numeric aggregations and trends run in Python Pandas/NumPy (`analyze_tenant_datasets`) rather than LLM text math.
3. **LangGraph Verifier Gate:** Audits every draft response against retrieved chunks and tool outputs, scoring groundedness (`0–100%`) and refusing with `insufficient_evidence` when ungrounded.
4. **Multi-Provider LLM Router:** Gemini primary (`google-genai`) with automatic OpenAI fallback (`openai`) and grounded extractive synthesis fallback.
5. **Human-in-the-Loop (HITL) Approval Gate:** Mutating actions pause in the Approval Queue until reviewed by a manager or administrator, and approved fixes feed back into episodic Qdrant memory.

## Local Development

1. Copy `.env.example` to `.env` and add optional `MONGODB_URI`, `REDIS_URL`, `GEMINI_API_KEY`, and `OPENAI_API_KEY`.
2. Start AI Engine (`http://127.0.0.1:8010`):
   ```powershell
   cd apps/ai-engine
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8010
   ```
3. Start Core API (`http://localhost:4100`): `pnpm --filter @resolveai/api dev`
4. Start Frontend (`http://localhost:5180`): `pnpm --filter @resolveai/web dev`
