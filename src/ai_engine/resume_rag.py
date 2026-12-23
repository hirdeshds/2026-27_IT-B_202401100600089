import math
from typing import Any
from langchain_cohere import CohereEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class ResumeRAGPipeline:
    """LangChain + CohereEmbeddings RAG pipeline for resume chunking and retrieval."""

    def __init__(self, api_key: str, embed_model: str = "embed-english-v3.0") -> None:
        if not api_key or api_key == "your-cohere-api-key-here":
            raise RuntimeError("COHERE_API_KEY is not configured.")
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=450,
            chunk_overlap=80,
            separators=["\n\n", "\n", ". ", " ", ""],
        )
        self.doc_embeddings = CohereEmbeddings(
            cohere_api_key=api_key,
            model=embed_model,
        )
        self.embed_model = embed_model

    def chunk_resume(self, resume_text: str) -> list[str]:
        chunks = self.splitter.split_text((resume_text or "").strip())
        return [c.strip() for c in chunks if c.strip()]

    async def index_resume(self, resume_text: str) -> list[dict[str, Any]]:
        chunks = self.chunk_resume(resume_text)
        if not chunks:
            return []
        vectors = await self.doc_embeddings.aembed_documents(chunks)
        return [
            {"text": chunk, "embedding": vec}
            for chunk, vec in zip(chunks, vectors)
        ]

    async def retrieve_relevant_chunks(
        self,
        query: str,
        indexed_chunks: list[dict[str, Any]],
        top_k: int = 4,
    ) -> list[str]:
        if not indexed_chunks:
            return []
        query_vec = await self.doc_embeddings.aembed_query(query)
        scored = [
            (
                _cosine_similarity(query_vec, item.get("embedding", [])),
                item.get("text", ""),
            )
            for item in indexed_chunks
            if item.get("text") and item.get("embedding")
        ]
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [text for _score, text in scored[:top_k]]
