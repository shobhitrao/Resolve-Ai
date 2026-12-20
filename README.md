<div align="center">ResolveAI
Enterprise AI Workforce

Ask questions about company documents, forecast trends from spreadsheets, and review changes before they run.

Open live demo ↗   ·   Architecture   ·   Local setup   ·   Tests   ·   Deployment





</div>ResolveAI in action
How many unused leave days can I carry over into Q1?

Up to 8 days. Full-time employees receive 24 days of paid leave each year, but only 8 unused days can carry over into Q1.

Source · [Sample HR policy in the accuracy tests](apps/ai-engine/tests/test_accuracy_benchmark.py)

The master agent routes the question to the HR specialist, who finds the policy. The verifier checks that the answer uses the carryover limit of 8 days instead of the annual allowance of 24.
Try asking	What happens
“How did revenue change from Q1 to Q2?”	The [data tool](apps/ai-engine/app/tools/deterministic_tools.py) calculates the change from the uploaded CSV or Excel file.
“Which sales figures look unusual?”	[Isolation Forest](apps/ai-engine/app/ml/pipeline.py) flags values for investigation.
“What might sales look like over the next three periods?”	[XGBoost](apps/ai-engine/app/ml/pipeline.py) forecasts from the historical data.
“Send this proposed change for review.”	A manager or administrator can approve or reject the task in the [approval queue](apps/api/src/modules/tasks/tasks.routes.ts).
Architecture
The React workspace connects to the core API over HTTP and Socket.IO. The API checks permissions, records activity, and sends AI requests to the Python service, where LangGraph coordinates the agents.
```mermaid
flowchart TD
    Web["React workspace"] <--> API["Express API"]
    API <--> DB[("MongoDB Atlas")]
    API <--> Cache["Redis or memory"]
    API --> Engine["FastAPI and LangGraph"]
    Engine --> Search["Qdrant and BM25"]
    Engine --> Tools["Data tools and ML"]
    Engine --> Models["Model router"]
    classDef app fill:#172554,stroke:#688BF7,color:#FFFFFF
    classDef ai fill:#38276B,stroke:#A78BFA,color:#FFFFFF
    classDef data fill:#0C4546,stroke:#30B8A4,color:#FFFFFF
    class Web,API app
    class Engine,Models ai
    class DB,Cache,Search,Tools data
```
Source	Responsibilities
apps/web	React 19 and TypeScript UI built with Vite, Tailwind CSS, Recharts, and Socket.IO.
apps/api	Node.js 24 and Express handle JWT authentication, role-based access, and an immutable audit trail. Mongoose connects the API to MongoDB.
apps/ai-engine	Python 3.12, FastAPI, and LangGraph coordinate retrieval, verification, and predictions with scikit-learn and XGBoost.
packages/shared-types	TypeScript definitions keep API requests, responses, roles, and permissions consistent across the web app and API.
How ResolveAI checks its answers
1. Search within one company. [Hybrid retrieval](apps/ai-engine/app/rag/hybrid_store.py) filters by company_id. Reciprocal rank fusion combines vector matches from embedded Qdrant with BM25 keyword matches for retrieval-augmented generation (RAG).
2. Calculate from the original data. The [dataset tool](apps/ai-engine/app/tools/deterministic_tools.py) runs analyze_tenant_datasets with pandas and NumPy to compute totals, averages, and percentage changes.
3. Draft an answer from the evidence. The [model router](apps/ai-engine/app/core/llm_router.py) tries Gemini (google-genai) first, then OpenAI (openai). If both are unavailable, it builds an answer directly from retrieved passages and tool results.
4. Check the draft. The [LangGraph verifier](apps/ai-engine/app/agents/graph.py) checks relevance, citations, and tool output. It can retry once, flag low_confidence, or return insufficient_evidence.
5. Pause for human approval. [Tasks that require approval](apps/api/src/modules/tasks/tasks.routes.ts) wait for a manager or administrator. Approved resolutions can inform later requests through the same company's Qdrant memory.
[!NOTE]
The verifier's 0–100% score measures how well the evidence supports an answer. A high score cannot guarantee that the source document is correct or up to date.

Local setup
Use Git, Node.js 24, pnpm 10, and Python 3.12. These commands use Windows PowerShell. The root [package.json](package.json) pins pnpm to 10.0.0.
1. Install dependencies
git clone https://github.com/shobhitrao/Resolve-Ai.git
cd Resolve-Ai
pnpm install --frozen-lockfile
pnpm --filter @resolveai/shared-types build

cd apps/ai-engine
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
cd ../..
2. Configure the environment
Create a local configuration from the example. This preserves any existing .env.
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
Set JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, and AI_INTERNAL_SECRET in the root .env. Run this command once per secret to generate three different values.
node -p "require('node:crypto').randomBytes(32).toString('hex')"
The API and AI engine must share the same AI_INTERNAL_SECRET. Keep credentials out of Git. Only public URLs belong in VITE_API_URL and VITE_SOCKET_URL.
<details>
<summary><strong>Optional settings for storage, caching, and model providers</strong></summary>Variable	Purpose
MONGODB_URI	Persist application records across restarts. Local development can use in-memory storage.
REDIS_URL	Connect to Redis. The API can also cache in memory.
GEMINI_API_KEY	Enable Gemini as the primary provider.
OPENAI_API_KEY	Enable OpenAI as a fallback provider.
QDRANT_PATH	Override the embedded vector store path. It defaults to ./data/qdrant relative to the AI engine.
</details>3. Run the workspace
Open three PowerShell terminals in the repository root. Leave each service running while you use the app.

Terminal 1 · AI engine
cd apps/ai-engine
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8010
Terminal 2 · Core API
pnpm --filter @resolveai/api dev
Terminal 3 · Web app
pnpm --filter @resolveai/web dev
Open the local workspace. Check the API and AI engine health endpoints for "status": "ok".
Tests
Run the same checks as [ResolveAI CI](.github/workflows/ci.yml) from the repository root.
pnpm --filter @resolveai/shared-types build
pnpm --filter @resolveai/api build
pnpm --filter @resolveai/api test
pnpm --filter @resolveai/web build

cd apps/ai-engine
.\.venv\Scripts\python.exe -m pytest -v
The [API tests](apps/api/src/tests/api.test.ts) cover workspace behavior. The AI engine tests cover retrieval, agent routing, ML pipelines, and requests with missing evidence.
Deployment
Use the [Vercel configuration](vercel.json) for the web app and the [Render blueprint](render.yaml) for the backend services. Set NODE_ENV=production on the API and APP_ENV=production on the AI engine. Configure separate JWT secrets and a shared internal secret, each at least 32 characters long.
<div align="center">Try ResolveAI ↗   ·   Source code   ·   Local setup

Use sample files when exploring the public demo.
</div>
