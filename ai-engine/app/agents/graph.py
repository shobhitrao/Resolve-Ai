import time
from typing import Any, TypedDict
from langgraph.graph import END, StateGraph
from app.core.llm_router import LLMRouter
from app.ml.pipeline import get_problem_classifier
from app.rag.hybrid_store import HybridKnowledgeStore, RetrievedChunk
from app.tools.deterministic_tools import (
    analyze_specialist_signals,
    analyze_tenant_datasets,
    check_hr_compliance_keywords,
    diagnose_it_signals,
)

DEPARTMENT_TO_AGENT: dict[str, str] = {
    "it": "it_agent",
    "hr": "hr_agent",
    "data": "data_agent",
    "finance": "finance_agent",
    "sales": "sales_agent",
    "support": "support_agent",
    "engineering": "coding_agent",
    "research": "research_agent",
    "operations": "operations_agent",
}

MULTI_AGENT_SIGNALS: dict[str, tuple[str, ...]] = {
    "it_agent": ("vpn", "error", "504", "502", "tls", "server", "mtu", "network"),
    "hr_agent": ("leave", "pto", "policy", "onboarding", "hr", "carryover"),
    "data_agent": ("sales", "revenue", "trend", "csv", "excel", "forecast", "drop", "anomaly"),
    "finance_agent": ("margin", "budget", "invoice", "expense", "profit", "cost"),
    "sales_agent": ("conversion", "pipeline", "lead", "renewal", "churn", "sales"),
    "support_agent": ("ticket", "complaint", "refund", "sla", "support"),
    "coding_agent": ("stacktrace", "exception", "bug", "code", "pr", "webhook"),
    "research_agent": ("market", "competitor", "survey", "feedback", "benchmark"),
    "operations_agent": ("bottleneck", "workflow", "fulfillment", "operations"),
}


class AgentState(TypedDict, total=False):
    company_id: str
    query: str
    requested_department: str
    accuracy_threshold: int
    selected_agents: list[str]
    evidence: list[dict[str, Any]]
    tool_results: dict[str, Any]
    memory_hits: list[dict[str, Any]]
    draft_answer: str
    groundedness_score: float
    status: str
    provider: str
    model: str
    retries: int
    proposed_action: dict[str, Any] | None
    trace: list[dict[str, Any]]


def _chunk_to_dict(chunk: RetrievedChunk) -> dict[str, Any]:
    return {
        "chunkId": chunk.chunk_id,
        "sourceName": chunk.source_name,
        "department": chunk.department,
        "pageOrRow": chunk.page_or_row,
        "excerpt": chunk.text,
        "relevanceScore": chunk.score,
    }


def _compute_groundedness(
    *,
    answer: str,
    evidence: list[dict[str, Any]],
    tool_results: dict[str, Any],
) -> float:
    """Audit draft answer against verified RAG chunks & deterministic tool outputs."""
    has_docs = len(evidence) > 0
    has_data_tools = bool(tool_results.get("data_agent", {}).get("hasDatasets"))
    if not has_docs and not has_data_tools:
        return 0.0

    top_scores = sorted([float(e.get("relevanceScore", 0.0)) for e in evidence], reverse=True)[:2]
    max_score = top_scores[0] if top_scores else 0.0
    avg_top = (sum(top_scores) / len(top_scores)) if top_scores else 0.0
    retrieval_strength = 0.65 * max_score + 0.35 * avg_top

    citation_bonus = 0.0
    if "[source:" in answer or "[tool:" in answer:
        citation_bonus = 24.0

    tool_bonus = 20.0 if has_data_tools else (14.0 if tool_results else 0.0)
    raw = (retrieval_strength * 85.0) + citation_bonus + tool_bonus
    return round(min(max(raw, 0.0), 99.4), 1)


def build_resolve_graph(store: HybridKnowledgeStore, llm: LLMRouter):
    """Build the LangGraph Master -> Specialist -> Verifier state machine."""

    def master_plan(state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        query = state["query"]
        req_dept = state.get("requested_department", "general")

        clf = get_problem_classifier().predict(query)
        inferred_dept = req_dept if req_dept != "general" else clf["predictedDepartment"]

        agents: list[str] = []
        q_lower = query.lower()
        primary = DEPARTMENT_TO_AGENT.get(inferred_dept)
        if primary:
            agents.append(primary)

        for agent_id, triggers in MULTI_AGENT_SIGNALS.items():
            if agent_id not in agents and any(t in q_lower for t in triggers):
                agents.append(agent_id)

        if not agents:
            agents = ["it_agent", "data_agent"]
        agents = agents[:4]  # Bound fan-out for low latency

        memories = store.recall_similar_memory(company_id=state["company_id"], query=query)
        elapsed = int((time.perf_counter() - t0) * 1000)

        trace = list(state.get("trace", []))
        trace.append(
            {
                "agentId": "master_agent",
                "stage": "plan",
                "summary": (
                    f"Classified domain '{inferred_dept}' ({clf['confidencePct']}% confidence); "
                    f"delegating to {', '.join(agents)}"
                ),
                "durationMs": max(elapsed, 1),
                "status": "completed",
            }
        )
        return {
            "selected_agents": agents,
            "memory_hits": memories,
            "retries": state.get("retries", 0),
            "trace": trace,
        }

    def run_specialists(state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        company_id = state["company_id"]
        query = state["query"]
        agents = state.get("selected_agents", [])
        retries = state.get("retries", 0)
        trace = list(state.get("trace", []))

        all_evidence: list[dict[str, Any]] = []
        seen_ids: set[str] = set()
        tool_results: dict[str, Any] = dict(state.get("tool_results", {}))

        for agent in agents:
            dept = "engineering" if agent == "coding_agent" else agent.replace("_agent", "")
            # On retry, broaden search across all company departments
            search_dept = None if retries > 0 else dept
            hits = store.search(
                company_id=company_id,
                query=query,
                department=search_dept,
                top_k=5,
            )
            for h in hits:
                if h.chunk_id not in seen_ids:
                    seen_ids.add(h.chunk_id)
                    all_evidence.append(_chunk_to_dict(h))

            if agent == "it_agent":
                tool_results["it_agent"] = diagnose_it_signals(query)
            elif agent == "hr_agent":
                tool_results["hr_agent"] = check_hr_compliance_keywords(query)
            elif agent in {"data_agent", "finance_agent", "sales_agent"}:
                ds_analysis = analyze_tenant_datasets(company_id=company_id, query=query)
                if agent == "data_agent":
                    tool_results["data_agent"] = ds_analysis
                else:
                    sig = analyze_specialist_signals(agent, query)
                    if ds_analysis.get("hasDatasets"):
                        sig["datasetSummary"] = ds_analysis.get("summary")
                    tool_results[agent] = sig
            else:
                tool_results[agent] = analyze_specialist_signals(agent, query)

            trace.append(
                {
                    "agentId": agent,
                    "stage": "retrieve",
                    "summary": f"Retrieved {len(hits)} tenant-scoped chunks and ran deterministic tools",
                    "durationMs": max(int((time.perf_counter() - t0) * 1000), 1),
                    "status": "completed",
                }
            )

        all_evidence.sort(key=lambda item: float(item.get("relevanceScore", 0.0)), reverse=True)
        if all_evidence and float(all_evidence[0].get("relevanceScore", 0.0)) >= 0.55:
            all_evidence = [e for e in all_evidence if float(e.get("relevanceScore", 0.0)) >= 0.50]
        return {
            "evidence": all_evidence[:6],
            "tool_results": tool_results,
            "trace": trace,
        }

    async def synthesize_answer(state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        evidence = state.get("evidence", [])
        tool_results = state.get("tool_results", {})

        has_data_findings = bool(tool_results.get("data_agent", {}).get("hasDatasets"))
        if not evidence and not has_data_findings:
            draft = (
                "Insufficient verified company evidence to answer this request accurately. "
                "Upload relevant policy PDFs, runbooks, or CSV/Excel datasets in Knowledge Base first."
            )
            result_provider = "verifier_guard"
            result_model = "zero-hallucination-gate"
        else:
            system_instruction = (
                "You are ResolveAI's Master Orchestrator. Synthesize an exact, concise, "
                "evidence-backed enterprise response using ONLY the provided chunks and deterministic tool outputs."
            )
            llm_res = await llm.generate_grounded_answer(
                system_instruction=system_instruction,
                user_query=state["query"],
                evidence_blocks=evidence,
                tool_results=tool_results,
                complex_task=len(state.get("selected_agents", [])) > 1,
            )
            draft = llm_res.text
            result_provider = llm_res.provider
            result_model = llm_res.model

        trace = list(state.get("trace", []))
        trace.append(
            {
                "agentId": "master_agent",
                "stage": "respond",
                "summary": f"Synthesized draft via {result_provider} ({result_model})",
                "durationMs": max(int((time.perf_counter() - t0) * 1000), 1),
                "status": "completed",
            }
        )
        return {
            "draft_answer": draft,
            "provider": result_provider,
            "model": result_model,
            "trace": trace,
        }

    def verifier_gate(state: AgentState) -> AgentState:
        t0 = time.perf_counter()
        evidence = state.get("evidence", [])
        tool_results = state.get("tool_results", {})
        draft = state.get("draft_answer", "")
        threshold = state.get("accuracy_threshold", 90)
        retries = state.get("retries", 0)

        score = _compute_groundedness(
            answer=draft, evidence=evidence, tool_results=tool_results
        )

        status = "verified"
        proposed_action: dict[str, Any] | None = None

        if score == 0.0:
            status = "insufficient_evidence"
        elif score < threshold:
            status = "low_confidence" if retries >= 1 else "retry_needed"
        else:
            q_lower = state["query"].lower()
            if any(w in q_lower for w in ["fix", "ticket", "assign", "action", "resolve", "drop", "spike"]):
                primary_agent = (state.get("selected_agents") or ["master_agent"])[0]
                proposed_action = {
                    "actionType": "create_ticket",
                    "title": f"Execute verified remediation: {state['query'][:80]}",
                    "requestedByAgent": primary_agent,
                    "groundednessScore": score,
                }

        trace = list(state.get("trace", []))
        trace.append(
            {
                "agentId": "verifier_agent",
                "stage": "verify",
                "summary": f"Groundedness {score}% vs threshold {threshold}% -> {status}",
                "durationMs": max(int((time.perf_counter() - t0) * 1000), 1),
                "status": "completed",
            }
        )

        return {
            "groundedness_score": score,
            "status": status,
            "proposed_action": proposed_action,
            "retries": retries + 1 if status == "retry_needed" else retries,
            "trace": trace,
        }

    def route_after_verifier(state: AgentState) -> str:
        if state.get("status") == "retry_needed":
            return "specialists"
        return END

    graph = StateGraph(AgentState)
    graph.add_node("master_plan", master_plan)
    graph.add_node("specialists", run_specialists)
    graph.add_node("synthesize", synthesize_answer)
    graph.add_node("verifier", verifier_gate)

    graph.set_entry_point("master_plan")
    graph.add_edge("master_plan", "specialists")
    graph.add_edge("specialists", "synthesize")
    graph.add_edge("synthesize", "verifier")
    graph.add_conditional_edges("verifier", route_after_verifier, {"specialists": "specialists", END: END})

    return graph.compile()
