"""Small, offline, Russian/English contextual sentence encoder (RuBERT-tiny).

Only local arrays enter ONNX. Never call external inference providers.
"""

from functools import lru_cache

import numpy as np

from kruchok.config import MODELS

MODEL_ID = "rubert-tiny-cls-int8"


@lru_cache(maxsize=1)
def encoder():
    from kruchok.adapters.model_registry import integrity_status

    if not integrity_status()["ok"]:
        raise RuntimeError("Model manifest integrity failed")
    import onnxruntime as ort
    from tokenizers import Tokenizer

    tok = Tokenizer.from_file(str(MODELS / "rubert-tokenizer.json"))
    tok.enable_truncation(max_length=128)
    tok.enable_padding(pad_id=0, pad_token="[PAD]")
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    s = ort.InferenceSession(
        str(MODELS / "rubert-encoder-int8.onnx"),
        sess_options=opts,
        providers=["CPUExecutionProvider"],
    )
    return tok, s


def embed(texts: list[str]) -> np.ndarray:
    if not texts:
        return np.empty((0, 312), dtype=np.float32)
    tokenizer, session = encoder()
    chunks = []
    for start in range(0, len(texts), 16):
        batch = tokenizer.encode_batch(
            [text[:3000] for text in texts[start : start + 16]]
        )
        data = {
            "input_ids": np.asarray([t.ids for t in batch], dtype=np.int64),
            "attention_mask": np.asarray(
                [t.attention_mask for t in batch], dtype=np.int64
            ),
            "token_type_ids": np.asarray([t.type_ids for t in batch], dtype=np.int64),
        }
        hidden = session.run(None, data)[0][:, 0, :]
        norms = np.maximum(np.linalg.norm(hidden, axis=1, keepdims=True), 1e-10)
        chunks.append((hidden / norms).astype(np.float32))
    result = np.concatenate(chunks)
    if not np.isfinite(result).all():
        raise ValueError("Invalid encoder result")
    return result


def similarity(query: str, candidates: list[str]) -> list[float | None]:
    """Cosine similarity, never a truth probability. Empty material is unknown."""
    if not query.strip() or not candidates:
        return [None] * len(candidates)
    try:
        # Keep inference bounded even on a large result set.
        active = [(i, s) for i, s in enumerate(candidates[:180]) if s.strip()]
        out: list[float | None] = [None] * len(candidates)
        if active:
            vectors = embed([query] + [s for _, s in active])
            for (i, _), value in zip(active, vectors[1:] @ vectors[0]):
                out[i] = round(float(np.clip(value, -1, 1)), 4)
        return out
    except (OSError, ImportError, ValueError, RuntimeError):
        return [None] * len(candidates)
    except Exception:  # provider-specific ORT failures are degraded gracefully
        return [None] * len(candidates)
