import pytest
from app.agents.graph import build_resolve_graph
from app.core.llm_router import LLMRouter
from app.ml.pipeline import get_problem_classifier, run_anomaly_and_forecast
from app.rag.hybrid_store import HybridKnowledgeStore
from app.rag.parser import parse_document_bytes


@pytest.mark.asyncio
async def test_hybrid_rag_tenant_isolation_and_zero_hallucination(tmp_path) -> None:
    store = HybridKnowledgeStore(qdrant_path=":memory:")
    graph = build_resolve_graph(store, LLMRouter())

    runbook = (
        "WireGuard relay nodes experience TLS handshake timeouts when MTU exceeds 1420 bytes. "
        "Set WireGuard interface MTU to 1380 to eliminate packet fragmentation."
    ).encode("utf-8")
    chunks, _ = parse_document_bytes(
        doc_id="doc-it-1",
        company_id="company-alpha",
        filename="vpn-runbook.txt",
        department="it",
        raw_bytes=runbook,
        dataset_root=str(tmp_path),
    )
    assert store.index_chunks(company_id="company-alpha", chunks=chunks) >= 1

    # Company Alpha gets a verified grounded answer with citations
    alpha_res = await graph.ainvoke(
        {
            "company_id": "company-alpha",
            "query": "How do we fix WireGuard TLS handshake timeouts and MTU fragmentation?",
            "requested_department": "it",
            "accuracy_threshold": 85,
            "trace": [],
            "retries": 0,
        }
    )
    assert alpha_res["status"] == "verified"
    assert alpha_res["groundedness_score"] >= 85.0
    assert len(alpha_res["evidence"]) >= 1
    assert alpha_res["evidence"][0]["sourceName"] == "vpn-runbook.txt"
    assert "1380" in alpha_res["draft_answer"]

    # Company Beta must NEVER see Alpha's chunks and must return insufficient_evidence
    beta_res = await graph.ainvoke(
        {
            "company_id": "company-beta",
            "query": "How do we fix WireGuard TLS handshake timeouts and MTU fragmentation?",
            "requested_department": "it",
            "accuracy_threshold": 85,
            "trace": [],
            "retries": 0,
        }
    )
    assert beta_res["status"] == "insufficient_evidence"
    assert beta_res["groundedness_score"] == 0.0
    assert len(beta_res["evidence"]) == 0


def test_csv_parsing_and_anomaly_xgboost_pipeline(tmp_path) -> None:
    csv_bytes = (
        "month,revenue\n"
        "Jan,10000\nFeb,10400\nMar,10800\nApr,11200\nMay,11500\nJun,4200\nJul,11900\nAug,12300\n"
    ).encode("utf-8")
    chunks, dataset_path = parse_document_bytes(
        doc_id="doc-sales-1",
        company_id="company-alpha",
        filename="sales.csv",
        department="data",
        raw_bytes=csv_bytes,
        dataset_root=str(tmp_path),
    )
    assert dataset_path is not None
    assert len(chunks) >= 2

    ml_report = run_anomaly_and_forecast(
        company_id="company-alpha",
        metric_name="revenue",
        dataset_root=str(tmp_path),
    )
    assert ml_report["source"] == "sales.csv"
    assert ml_report["summary"]["anomalyCount"] >= 1
    assert any(a["label"] == "Jun" for a in ml_report["anomalies"])
    assert len(ml_report["forecast"]) == 3


def test_problem_classifier_routes_departments() -> None:
    clf = get_problem_classifier()
    assert clf.predict("VPN TLS timeout on port 443")["predictedDepartment"] == "it"
    assert clf.predict("Annual paid leave carryover policy")["predictedDepartment"] == "hr"
    assert clf.predict("Forecast next quarter sales revenue from CSV")["predictedDepartment"] == "data"


def test_anomaly_pipeline_selects_requested_dataset(tmp_path) -> None:
    csv_a = "month,revenue\nJan,100\nFeb,110\nMar,120\nApr,130\nMay,140\nJun,150\n".encode("utf-8")
    csv_b = "month,revenue\nJan,500\nFeb,520\nMar,540\nApr,560\nMay,580\nJun,600\n".encode("utf-8")
    parse_document_bytes(
        doc_id="doc-a",
        company_id="company-ds",
        filename="alpha.csv",
        department="data",
        raw_bytes=csv_a,
        dataset_root=str(tmp_path),
    )
    parse_document_bytes(
        doc_id="doc-b",
        company_id="company-ds",
        filename="beta.csv",
        department="data",
        raw_bytes=csv_b,
        dataset_root=str(tmp_path),
    )
    report_b = run_anomaly_and_forecast(
        company_id="company-ds",
        metric_name="revenue",
        dataset_name="beta.csv",
        dataset_root=str(tmp_path),
    )
    assert report_b["source"] == "beta.csv"
    assert report_b["summary"]["mean"] == 550.0
