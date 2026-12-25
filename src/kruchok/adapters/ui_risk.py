"""Experimental broad UI-risk score for English ecommerce copy (not truth)."""

import json
import re
from functools import lru_cache

import numpy as np

from kruchok.adapters.classifier import features
from kruchok.adapters.semantic import embed
from kruchok.config import MODELS


@lru_cache(maxsize=1)
def risk_model():
    from kruchok.adapters.model_registry import integrity_status

    if not integrity_status()["ok"]:
        raise RuntimeError("Model manifest integrity failed")
    data = json.loads((MODELS / "ui-risk.json").read_text(encoding="utf-8"))
    return (
        data,
        np.asarray(data["weights"], np.float32),
        np.asarray(data["idf"], np.float32),
    )


def analyze_ui_risk(text):
    # The source benchmark is English ecommerce strings. Do not silently
    # transfer binary confidence to Russian, long articles or other domains.
    text = text.strip()
    letters = [x for x in text if x.isalpha()]
    latin = len(re.findall(r"[A-Za-z]", text))
    if not letters or latin / len(letters) < 0.9 or len(text) > 1200 or latin < 5:
        return {
            "available": False,
            "note": "Дополнительная модель проверена только на коротких англоязычных текстах интернет-магазинов. К1–К8 работают независимо.",
        }
    try:
        meta, weight, idf = risk_model()
        vec = (
            features(text, meta["vocabulary"], idf)
            if meta["model"] != "rubert"
            else np.zeros(0, np.float32)
        )
        if meta["model"] == "tfidf" and not np.any(vec):
            return {
                "available": False,
                "note": "Недостаточно известных признаков для дополнительной модели.",
            }
        if meta["model"] != "tfidf":
            vec = np.concatenate([vec, embed([text])[0]])
        raw = float(np.dot(vec, weight) + meta["bias"])
        score = float(1 / (1 + np.exp(-np.clip(raw, -35, 35))))
        return {
            "available": True,
            "score": round(score, 4),
            "threshold": round(meta["threshold"], 4),
            "candidate": score >= meta["threshold"],
            "model": meta["model"],
            "note": "Экспериментальный сигнал для английского e-commerce, не вероятность обмана, не оценка истинности и не вклад в AWMI.",
        }
    except Exception:
        return {
            "available": False,
            "note": "Дополнительная модель недоступна; К1–К8 работают независимо.",
        }
