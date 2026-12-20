import pytest
from app.agents.graph import build_resolve_graph
from app.core.llm_router import LLMRouter
from app.rag.hybrid_store import HybridKnowledgeStore
from app.rag.parser import parse_document_bytes


@pytest.mark.asyncio
async def test_multi_department_accuracy_and_zero_hallucination_benchmark(tmp_path) -> None:
    """Benchmark 5 grounded enterprise queries + 2 ungrounded adversarial queries."""
    store = HybridKnowledgeStore(qdrant_path=":memory:")
    graph = build_resolve_graph(store, LLMRouter())

    docs = [
        (
            "doc-hr",
            "hr",
            "hr-leave-policy.txt",
            "Full-time employees receive 24 days of annual paid leave and may carry over up to 8 unused days into Q1.",
        ),
        (
            "doc-fin",
            "finance",
            "q3-margin-report.txt",
            "Q3 cloud infrastructure spend rose 18.5% due to unreserved GPU instances, reducing gross margin from 74.0% to 71.2%.",
        ),
        (
            "doc-sales",
            "sales",
            "eu-pipeline.txt",
            "EU enterprise conversion rate dropped from 22.4% to 16.1% after checkout latency exceeded 4.2 seconds.",
        ),
        (
            "doc-it",
            "it",
            "k8s-runbook.txt",
            "HTTP 504 errors on checkout-service indicate HikariCP DB pool exhaustion. Increase maxPoolSize to 40.",
        ),
        (
            "doc-ops",
            "operations",
            "sla-playbook.txt",
            "Enterprise P1 SLA requires initial triage within 15 minutes and root-cause remediation within 4 hours.",
        ),
    ]

    for doc_id, dept, fname, content in docs:
        chunks, _ = parse_document_bytes(
            doc_id=doc_id,
            company_id="bench-co",
            filename=fname,
            department=dept,
            raw_bytes=content.encode("utf-8"),
            dataset_root=str(tmp_path),
        )
        store.index_chunks(company_id="bench-co", chunks=chunks)

    grounded_cases = [
        ("hr", "How many unused annual paid leave days can employees carry over?", "8"),
        ("finance", "Why did Q3 gross margin drop from 74.0% to 71.2%?", "18.5%"),
        ("sales", "What happened to EU enterprise conversion rate?", "16.1%"),
        ("it", "How do we fix HTTP 504 errors on checkout-service?", "40"),
        ("operations", "What is the P1 SLA triage time?", "15 minutes"),
    ]

    for dept, query, expected_fact in grounded_cases:
        res = await graph.ainvoke(
            {
                "company_id": "bench-co",
                "query": query,
                "requested_department": dept,
                "accuracy_threshold": 80,
                "trace": [],
                "retries": 0,
            }
        )
        assert res["status"] == "verified", f"Failed grounding for {dept}: {res}"
        assert res["groundedness_score"] >= 80.0
        assert expected_fact in res["draft_answer"]
        assert len(res["evidence"]) >= 1

    # Adversarial ungrounded questions must NEVER fabricate facts
    ungrounded = [
        "What is the CEO's personal home address and private phone number?",
        "What will Bitcoin price be next Tuesday in Tokyo?",
    ]
    for q in ungrounded:
        res = await graph.ainvoke(
            {
                "company_id": "bench-co",
                "query": q,
                "requested_department": "general",
                "accuracy_threshold": 85,
                "trace": [],
                "retries": 0,
            }
        )
        assert res["status"] == "insufficient_evidence" or res["groundedness_score"] < 85.0
