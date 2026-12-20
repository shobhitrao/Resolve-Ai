import io
import re
from dataclasses import dataclass
from pathlib import Path
import pandas as pd


@dataclass
class ParsedChunk:
    chunk_id: str
    source_name: str
    department: str
    page_or_row: str
    text: str


def _clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _chunk_paragraph(
    text: str,
    *,
    source_name: str,
    department: str,
    page_or_row: str,
    doc_id: str,
    start_idx: int,
    max_chars: int = 800,
    overlap: int = 120,
) -> list[ParsedChunk]:
    cleaned = _clean_text(text)
    if not cleaned:
        return []
    if len(cleaned) <= max_chars:
        return [
            ParsedChunk(
                chunk_id=f"{doc_id}-{start_idx}",
                source_name=source_name,
                department=department,
                page_or_row=page_or_row,
                text=cleaned,
            )
        ]

    chunks: list[ParsedChunk] = []
    pos = 0
    idx = start_idx
    while pos < len(cleaned):
        end = min(pos + max_chars, len(cleaned))
        chunks.append(
            ParsedChunk(
                chunk_id=f"{doc_id}-{idx}",
                source_name=source_name,
                department=department,
                page_or_row=page_or_row,
                text=cleaned[pos:end],
            )
        )
        if end >= len(cleaned):
            break
        pos = max(end - overlap, pos + 1)
        idx += 1
    return chunks


def parse_document_bytes(
    *,
    doc_id: str,
    company_id: str,
    filename: str,
    department: str,
    raw_bytes: bytes,
    dataset_root: str = "./data/datasets",
) -> tuple[list[ParsedChunk], str | None]:
    """Parse PDF, XLSX, CSV, DOCX, or TXT/MD bytes into provenance-tagged chunks.

    Also persists tabular CSV/XLSX files under tenant-isolated dataset storage so
    the Data Agent and ML pipeline can perform deterministic Pandas calculations.
    """
    ext = Path(filename).suffix.lower()
    chunks: list[ParsedChunk] = []
    dataset_path: str | None = None

    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(raw_bytes))
        for page_num, page in enumerate(reader.pages, start=1):
            page_text = page.extract_text() or ""
            chunks.extend(
                _chunk_paragraph(
                    page_text,
                    source_name=filename,
                    department=department,
                    page_or_row=f"p. {page_num}",
                    doc_id=doc_id,
                    start_idx=len(chunks),
                )
            )
    elif ext == ".docx":
        from docx import Document

        doc = Document(io.BytesIO(raw_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        for p_idx, para in enumerate(paragraphs, start=1):
            chunks.extend(
                _chunk_paragraph(
                    para,
                    source_name=filename,
                    department=department,
                    page_or_row=f"para {p_idx}",
                    doc_id=doc_id,
                    start_idx=len(chunks),
                )
            )
    elif ext in {".csv", ".xlsx", ".xls"}:
        tenant_dir = Path(dataset_root) / company_id
        tenant_dir.mkdir(parents=True, exist_ok=True)
        safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
        target = tenant_dir / f"{doc_id}_{safe_name}"
        target.write_bytes(raw_bytes)
        dataset_path = str(target)

        df = (
            pd.read_csv(io.BytesIO(raw_bytes))
            if ext == ".csv"
            else pd.read_excel(io.BytesIO(raw_bytes))
        )
        # Summary chunk for schema awareness + row-group chunks for retrieval
        schema_summary = (
            f"Dataset {filename} contains {len(df)} rows and columns: "
            f"{', '.join(str(c) for c in df.columns)}."
        )
        chunks.append(
            ParsedChunk(
                chunk_id=f"{doc_id}-schema",
                source_name=filename,
                department=department,
                page_or_row="schema",
                text=schema_summary,
            )
        )
        batch_size = 10
        for start in range(0, min(len(df), 500), batch_size):
            subset = df.iloc[start : start + batch_size]
            text_rows = " | ".join(
                ", ".join(f"{col}={val}" for col, val in row.items())
                for _, row in subset.iterrows()
            )
            chunks.append(
                ParsedChunk(
                    chunk_id=f"{doc_id}-rows-{start}",
                    source_name=filename,
                    department=department,
                    page_or_row=f"rows {start + 1}-{start + len(subset)}",
                    text=_clean_text(text_rows),
                )
            )
    else:
        decoded = raw_bytes.decode("utf-8", errors="ignore")
        for line_idx, block in enumerate(decoded.split("\n\n"), start=1):
            chunks.extend(
                _chunk_paragraph(
                    block,
                    source_name=filename,
                    department=department,
                    page_or_row=f"sec {line_idx}",
                    doc_id=doc_id,
                    start_idx=len(chunks),
                )
            )

    return chunks, dataset_path
