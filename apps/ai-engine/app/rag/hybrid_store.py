import hashlib
import math
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
    VectorParams,
)
from rank_bm25 import BM25Okapi
from sklearn.feature_extraction.text import HashingVectorizer
from app.core.config import get_settings
from app.rag.parser import ParsedChunk

VECTOR_DIM = 384
COLLECTION_NAME = "resolveai_knowledge_v1"
MEMORY_COLLECTION = "resolveai_memory_v1"


@dataclass
class RetrievedChunk:
    chunk_id: str
    source_name: str
    department: str
    page_or_row: str
    text: str
    score: float


STOP_WORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "do", "for", "from", "how",
    "in", "is", "it", "of", "on", "or", "the", "to", "we", "what", "when", "why",
    "with", "our", "us", "you", "your",
}


def _stem(token: str) -> str:
    if len(token) > 4 and token.endswith("ies"):
        return token[:-3] + "y"
    if len(token) > 4 and token.endswith("s") and not token.endswith("ss"):
        return token[:-1]
    return token


def _tokenize(text: str) -> list[str]:
    return [_stem(t) for t in re.findall(r"[a-z0-9_]+", text.lower()) if t not in STOP_WORDS]


class HybridKnowledgeStore:
    """Tenant-isolated Embedded Qdrant + BM25 Hybrid RAG Store with RRF reranking."""

    def __init__(self, qdrant_path: str | None = None) -> None:
        settings = get_settings()
        path = qdrant_path or settings.qdrant_path
        if path == ":memory:":
            self.client = QdrantClient(":memory:")
        else:
            Path(path).mkdir(parents=True, exist_ok=True)
            self.client = QdrantClient(path=path)

        self._vectorizer = HashingVectorizer(
            n_features=VECTOR_DIM,
            alternate_sign=False,
            norm="l2",
            ngram_range=(1, 2),
        )
        self._ensure_collection(COLLECTION_NAME)
        self._ensure_collection(MEMORY_COLLECTION)

    def _ensure_collection(self, name: str) -> None:
        existing = [c.name for c in self.client.get_collections().collections]
        if name not in existing:
            self.client.create_collection(
                collection_name=name,
                vectors_config=VectorParams(size=VECTOR_DIM, distance=Distance.COSINE),
            )

    def _embed(self, texts: list[str]) -> list[list[float]]:
        matrix = self._vectorizer.transform(texts)
        vectors: list[list[float]] = []
        for row in matrix.toarray():
            norm = math.sqrt(float(sum(x * x for x in row))) or 1.0
            vectors.append([float(x) / norm for x in row])
        return vectors

    def index_chunks(self, *, company_id: str, chunks: list[ParsedChunk]) -> int:
        if not chunks:
            return 0
        vectors = self._embed([c.text for c in chunks])
        points: list[PointStruct] = []
        for chunk, vec in zip(chunks, vectors, strict=True):
            point_id = str(
                uuid.UUID(
                    hashlib.md5(f"{company_id}:{chunk.chunk_id}".encode("utf-8")).hexdigest()
                )
            )
            points.append(
                PointStruct(
                    id=point_id,
                    vector=vec,
                    payload={
                        "company_id": company_id,
                        "chunk_id": chunk.chunk_id,
                        "source_name": chunk.source_name,
                        "department": chunk.department,
                        "page_or_row": chunk.page_or_row,
                        "text": chunk.text,
                    },
                )
            )
        self.client.upsert(collection_name=COLLECTION_NAME, points=points)
        return len(points)

    def search(
        self,
        *,
        company_id: str,
        query: str,
        department: str | None = None,
        top_k: int = 5,
    ) -> list[RetrievedChunk]:
        """Execute tenant-filtered Qdrant dense search + BM25 RRF fusion."""
        conditions = [FieldCondition(key="company_id", match=MatchValue(value=company_id))]
        if department and department != "general":
            conditions.append(FieldCondition(key="department", match=MatchValue(value=department)))

        tenant_filter = Filter(must=conditions)
        query_vec = self._embed([query])[0]

        dense_hits = self.client.query_points(
            collection_name=COLLECTION_NAME,
            query=query_vec,
            query_filter=tenant_filter,
            limit=max(top_k * 4, 20),
        ).points

        # Retry across all company departments if strict department filter returned nothing
        if not dense_hits and department and department != "general":
            tenant_filter = Filter(
                must=[FieldCondition(key="company_id", match=MatchValue(value=company_id))]
            )
            dense_hits = self.client.query_points(
                collection_name=COLLECTION_NAME,
                query=query_vec,
                query_filter=tenant_filter,
                limit=max(top_k * 4, 20),
            ).points

        if not dense_hits:
            return []

        corpus_tokens = [_tokenize(str(h.payload.get("text", ""))) for h in dense_hits]
        query_tokens = _tokenize(query)
        bm25 = BM25Okapi(corpus_tokens)
        bm25_scores = bm25.get_scores(query_tokens)

        # Reciprocal Rank Fusion (RRF) combining dense similarity and BM25 lexical rank
        dense_ranked = {i: rank + 1 for rank, i in enumerate(range(len(dense_hits)))}
        bm25_order = sorted(range(len(dense_hits)), key=lambda i: bm25_scores[i], reverse=True)
        bm25_ranked = {idx: rank + 1 for rank, idx in enumerate(bm25_order)}

        fused: list[tuple[float, Any]] = []
        k_rrf = 60.0
        max_rrf = 2.0 / (k_rrf + 1.0)
        q_set = set(query_tokens)
        for i, hit in enumerate(dense_hits):
            rrf_score = (1.0 / (k_rrf + dense_ranked[i])) + (1.0 / (k_rrf + bm25_ranked[i]))
            rrf_norm = rrf_score / max_rrf
            cosine = max(float(hit.score or 0.0), 0.0)
            token_overlap = len(q_set & set(corpus_tokens[i])) / max(len(q_set), 1)
            combined = round(min(0.30 * cosine + 0.45 * token_overlap + 0.25 * rrf_norm, 0.99), 4)
            fused.append((combined, hit))

        fused.sort(key=lambda pair: pair[0], reverse=True)

        results: list[RetrievedChunk] = []
        for score, hit in fused[:top_k]:
            p = hit.payload or {}
            # Filter out weak lexical/vector noise so unrelated departments do not pollute evidence
            if score < 0.38:
                continue
            results.append(
                RetrievedChunk(
                    chunk_id=str(p.get("chunk_id", hit.id)),
                    source_name=str(p.get("source_name", "unknown")),
                    department=str(p.get("department", "general")),
                    page_or_row=str(p.get("page_or_row", "")),
                    text=str(p.get("text", "")),
                    score=score,
                )
            )
        return results

    def store_verified_memory(
        self,
        *,
        company_id: str,
        memory_id: str,
        query: str,
        resolution: str,
        department: str,
        groundedness_score: float,
    ) -> None:
        vec = self._embed([f"{query}\n{resolution}"])[0]
        point_id = str(
            uuid.UUID(hashlib.md5(f"{company_id}:mem:{memory_id}".encode("utf-8")).hexdigest())
        )
        self.client.upsert(
            collection_name=MEMORY_COLLECTION,
            points=[
                PointStruct(
                    id=point_id,
                    vector=vec,
                    payload={
                        "company_id": company_id,
                        "query": query,
                        "resolution": resolution,
                        "department": department,
                        "groundedness_score": groundedness_score,
                    },
                )
            ],
        )

    def recall_similar_memory(self, *, company_id: str, query: str, limit: int = 2) -> list[dict[str, Any]]:
        vec = self._embed([query])[0]
        hits = self.client.query_points(
            collection_name=MEMORY_COLLECTION,
            query=vec,
            query_filter=Filter(
                must=[FieldCondition(key="company_id", match=MatchValue(value=company_id))]
            ),
            limit=limit,
        ).points
        return [
            {
                "previousQuery": h.payload.get("query"),
                "resolution": h.payload.get("resolution"),
                "groundednessScore": h.payload.get("groundedness_score"),
                "similarity": round(float(h.score or 0.0), 3),
            }
            for h in hits
            if float(h.score or 0.0) >= 0.45
        ]
