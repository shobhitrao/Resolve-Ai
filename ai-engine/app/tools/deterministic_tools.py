import re
from pathlib import Path
from typing import Any
import numpy as np
import pandas as pd


def diagnose_it_signals(query: str) -> dict[str, Any]:
    """Deterministically extract technical incident indicators from an IT query."""
    http_codes = re.findall(r"\b([45]\d{2})\b", query)
    ips = re.findall(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", query)
    ports = re.findall(r"\bport\s+(\d{2,5})\b", query, flags=re.IGNORECASE)
    keywords = [
        kw
        for kw in ["timeout", "latency", "tls", "ssl", "mtu", "vpn", "dns", "oom", "502", "504", "crash"]
        if kw in query.lower()
    ]
    return {
        "httpCodes": sorted(set(http_codes)),
        "ipAddresses": sorted(set(ips)),
        "ports": sorted(set(ports)),
        "matchedSignals": keywords,
        "summary": (
            f"IT diagnostics detected signals ({', '.join(keywords) or 'general infrastructure'})"
            + (f" with HTTP codes {', '.join(http_codes)}" if http_codes else "")
        ),
    }


def check_hr_compliance_keywords(query: str) -> dict[str, Any]:
    """Identify HR policy domain signals so retrieval targets exact compliance docs."""
    domains = [
        tag
        for tag in ["leave", "pto", "carryover", "onboarding", "remote", "expense", "reimbursement", "notice"]
        if tag in query.lower()
    ]
    return {
        "hrTopics": domains or ["general_policy"],
        "summary": f"HR policy lookup scoped to: {', '.join(domains or ['general policy'])}",
    }


def analyze_specialist_signals(agent_id: str, query: str) -> dict[str, Any]:
    """Uniform deterministic domain analyzer for specialist agents."""
    domain_keywords: dict[str, list[str]] = {
        "finance_agent": ["margin", "budget", "invoice", "expense", "revenue", "cost", "variance"],
        "sales_agent": ["lead", "pipeline", "conversion", "renewal", "churn", "deal", "quota"],
        "support_agent": ["ticket", "sla", "complaint", "refund", "escalation", "csat"],
        "coding_agent": ["exception", "stacktrace", "bug", "pr", "webhook", "memory leak", "jwt"],
        "research_agent": ["competitor", "market", "benchmark", "survey", "feedback", "positioning"],
        "operations_agent": ["bottleneck", "workflow", "fulfillment", "sla", "automation", "supply"],
    }
    keywords = domain_keywords.get(agent_id, [])
    matched = [kw for kw in keywords if kw in query.lower()]
    return {
        "agent": agent_id,
        "matchedSignals": matched or ["general_domain"],
        "summary": f"{agent_id} scoped analysis on: {', '.join(matched or ['domain records'])}",
    }


def analyze_tenant_datasets(
    *,
    company_id: str,
    query: str,
    dataset_root: str = "./data/datasets",
) -> dict[str, Any]:
    """Execute deterministic Pandas/NumPy calculations on tenant-uploaded CSV/XLSX files."""
    if not re.match(r"^[a-zA-Z0-9_-]{1,128}$", company_id):
        return {"hasDatasets": False, "datasets": [], "summary": ""}
    root_resolved = Path(dataset_root).resolve()
    tenant_dir = (root_resolved / company_id).resolve()
    if not tenant_dir.is_relative_to(root_resolved) or not tenant_dir.exists():
        return {"hasDatasets": False, "datasets": [], "summary": ""}

    files = sorted(
        [*tenant_dir.glob("*.csv"), *tenant_dir.glob("*.xlsx"), *tenant_dir.glob("*.xls")]
    )
    if not files:
        return {"hasDatasets": False, "datasets": [], "summary": ""}

    summaries: list[dict[str, Any]] = []
    text_lines: list[str] = []

    for path in files[:3]:
        try:
            df = pd.read_csv(path) if path.suffix.lower() == ".csv" else pd.read_excel(path)
        except Exception:
            continue

        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        col_stats: dict[str, Any] = {}
        for col in numeric_cols[:5]:
            series = df[col].dropna()
            if series.empty:
                continue
            mean_val = float(series.mean())
            total_val = float(series.sum())
            min_val = float(series.min())
            max_val = float(series.max())
            first_val = float(series.iloc[0])
            last_val = float(series.iloc[-1])
            pct_delta = ((last_val - first_val) / abs(first_val) * 100.0) if first_val != 0 else 0.0
            col_stats[str(col)] = {
                "count": int(len(series)),
                "sum": round(total_val, 2),
                "mean": round(mean_val, 2),
                "min": round(min_val, 2),
                "max": round(max_val, 2),
                "firstToLastDeltaPct": round(pct_delta, 2),
            }

        display_name = path.name.split("_", 1)[1] if "_" in path.name else path.name
        summaries.append(
            {
                "dataset": display_name,
                "rows": int(len(df)),
                "columns": [str(c) for c in df.columns],
                "numericStats": col_stats,
            }
        )
        if col_stats:
            first_col, stats = next(iter(col_stats.items()))
            text_lines.append(
                f"Dataset {display_name} ({len(df)} rows): {first_col} total={stats['sum']}, "
                f"mean={stats['mean']}, min={stats['min']}, max={stats['max']}, "
                f"trend={stats['firstToLastDeltaPct']}%."
            )

    return {
        "hasDatasets": bool(summaries),
        "datasets": summaries,
        "summary": " ".join(text_lines),
    }
