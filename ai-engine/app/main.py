from functools import lru_cache
from typing import Any
from fastapi import FastAPI, File, Form, UploadFile
from pydantic import BaseModel, Field
from app.agents.graph import build_resolve_graph
from app.core.config import get_settings
from app.core.llm_router import LLMRouter
from app.core.security import internal_hmac_middleware
from app.ml.pipeline import get_problem_classifier, run_anomaly_and_forecast
from app.rag.hybrid_store import HybridKnowledgeStore
from app.rag.parser import parse_document_bytes

app = FastAPI(
    title="ResolveAI AI & ML Engine",
    version="1.0.0",
    description="Multi-Agent LangGraph, Hybrid Qdrant RAG, and ML Inference Service",
)
app.middleware("http")(internal_hmac_middleware)


@lru_cache
def get_knowledge_store() -> HybridKnowledgeStore:
    return HybridKnowledgeStore()


@lru_cache
def get_agent_graph():
    return build_resolve_graph(get_knowledge_store(), LLMRouter())


class SolveRequest(BaseModel):
    company_id: str = Field(min_length=1)
    query: str = Field(min_length=3, max_length=4000)
    department: str = "general"
    accuracy_threshold: int = Field(default=90, ge=50, le=100)


class MemoryStoreRequest(BaseModel):
    company_id: str = Field(min_length=1)
    memory_id: str = Field(min_length=1)
    query: str = Field(min_length=1)
    resolution: str = Field(min_length=1)
    department: str = "general"
    groundedness_score: float = 95.0


class ClassifyRequest(BaseModel):
    text: str = Field(min_length=3, max_length=4000)


class AnomalyRequest(BaseModel):
    company_id: str = Field(min_length=1)
    metric_name: str = "revenue"
    dataset_name: str | None = None
    values: list[float] | None = None
    labels: list[str] | None = None


@app.get("/health")
async def health() -> dict[str, object]:
    """Public liveness/readiness probe with provider configuration status."""
    settings = get_settings()
    return {
        "status": "ok",
        "service": "resolveai-ai-engine",
        "version": "1.0.0",
        "primaryProvider": settings.llm_primary_provider,
        "providers": {
            "geminiConfigured": bool(settings.gemini_api_key),
            "openaiConfigured": bool(settings.openai_api_key),
        },
        "qdrantMode": "embedded",
    }


@app.get("/api/v1/agents/registry")
async def list_agent_registry() -> dict[str, object]:
    """Protected internal endpoint returning all registered specialist agents."""
    return {
        "orchestrator": "master_agent",
        "verifier": "verifier_agent",
        "agents": [
            {"id": "it_agent", "name": "IT & Technical Agent", "department": "it", "status": "active"},
            {"id": "hr_agent", "name": "HR & Policy Agent", "department": "hr", "status": "active"},
            {"id": "data_agent", "name": "Data & Analytics Agent", "department": "data", "status": "active"},
            {"id": "finance_agent", "name": "Finance & Margin Agent", "department": "finance", "status": "active"},
            {"id": "sales_agent", "name": "Sales Intelligence Agent", "department": "sales", "status": "active"},
            {"id": "support_agent", "name": "Customer Support Agent", "department": "support", "status": "active"},
            {"id": "coding_agent", "name": "Software Engineering Agent", "department": "engineering", "status": "active"},
            {"id": "research_agent", "name": "Market Research Agent", "department": "research", "status": "active"},
            {"id": "operations_agent", "name": "Operations Automation Agent", "department": "operations", "status": "active"},
        ],
    }


@app.post("/api/v1/rag/ingest")
async def ingest_document(
    company_id: str = Form(...),
    doc_id: str = Form(...),
    department: str = Form("general"),
    file: UploadFile = File(...),
) -> dict[str, Any]:
    """Parse PDF/XLSX/CSV/DOCX/TXT and index chunks into tenant-isolated Qdrant."""
    raw = await file.read()
    chunks, dataset_path = parse_document_bytes(
        doc_id=doc_id,
        company_id=company_id,
        filename=file.filename or "document.txt",
        department=department,
        raw_bytes=raw,
    )
    chunk_count = get_knowledge_store().index_chunks(company_id=company_id, chunks=chunks)
    return {
        "docId": doc_id,
        "filename": file.filename,
        "department": department,
        "chunkCount": chunk_count,
        "datasetPersisted": bool(dataset_path),
    }


@app.post("/api/v1/agents/solve")
async def solve_enterprise_query(req: SolveRequest) -> dict[str, Any]:
    """Run Master -> Specialist -> Verifier LangGraph pipeline with citations."""
    graph = get_agent_graph()
    result = await graph.ainvoke(
        {
            "company_id": req.company_id,
            "query": req.query,
            "requested_department": req.department,
            "accuracy_threshold": req.accuracy_threshold,
            "trace": [],
            "retries": 0,
        }
    )
    return {
        "answer": result.get("draft_answer", ""),
        "status": result.get("status", "verified"),
        "groundednessScore": result.get("groundedness_score", 0.0),
        "selectedAgents": result.get("selected_agents", []),
        "citations": result.get("evidence", []),
        "toolResults": result.get("tool_results", {}),
        "memoryHits": result.get("memory_hits", []),
        "proposedAction": result.get("proposed_action"),
        "provider": result.get("provider", "extractive_grounded"),
        "model": result.get("model", "deterministic-v1"),
        "trace": result.get("trace", []),
    }


@app.post("/api/v1/memory/store")
async def store_memory(req: MemoryStoreRequest) -> dict[str, Any]:
    get_knowledge_store().store_verified_memory(
        company_id=req.company_id,
        memory_id=req.memory_id,
        query=req.query,
        resolution=req.resolution,
        department=req.department,
        groundedness_score=req.groundedness_score,
    )
    return {"stored": True}


@app.post("/api/v1/ml/classify")
async def classify_problem(req: ClassifyRequest) -> dict[str, Any]:
    return get_problem_classifier().predict(req.text)


@app.post("/api/v1/ml/anomalies")
async def detect_anomalies(req: AnomalyRequest) -> dict[str, Any]:
    return run_anomaly_and_forecast(
        company_id=req.company_id,
        metric_name=req.metric_name,
        dataset_name=req.dataset_name,
        values=req.values,
        labels=req.labels,
    )
