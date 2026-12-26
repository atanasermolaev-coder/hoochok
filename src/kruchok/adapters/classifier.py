"""M1: independent multilabel logistic model with deterministic explanation rules."""

from functools import lru_cache
import json
import re
import numpy as np
from kruchok.config import MODELS
from kruchok.adapters.model_registry import integrity_status
from kruchok.domain.entities import TechniqueScore
from kruchok.domain.ports import ModelUnavailable
from kruchok.domain.taxonomy import ALL, TAXONOMY, rule_matches

TOKEN = re.compile(r"(?u)\b\w\w+\b")


def feature_tokens(text):
    tokens = TOKEN.findall(text.lower().replace("ё", "е"))
    grams = ["w:" + t for t in tokens] + [
        "w:" + a + " " + b for a, b in zip(tokens, tokens[1:])
    ]
    # Character subwords retain Russian morphology and English variants.
    for token in tokens:
        padded = " " + token + " "
        grams.extend(
            "c:" + padded[i : i + n]
            for n in (3, 4, 5)
            for i in range(len(padded) - n + 1)
        )
    return grams


def features(text, vocab, idf):
    x = np.zeros(len(vocab), np.float32)
    for g in feature_tokens(text):
        if g in vocab:
            x[vocab[g]] += 1
    x *= idf
    norm = np.linalg.norm(x)
    return x / norm if norm else x


def neutral_refusal(text):
    return bool(
        re.fullmatch(
            r"[\s.!?,]*(?:no[,]?\s*thanks?(?:\s*,?\s*thank you)?|no[,]?\s*thank you|нет[,]?\s*спасибо|нет|отказаться|отклонить|reject all|decline|cancel|cancel subscription|отмена|отменить подписку)[\s.!?,]*",
            text,
            re.I,
        )
    )


def ml_candidate_allowed(code, text):
    if neutral_refusal(text):
        return False
    # Guard high lexical model scores on short neutral labels: the visible
    # segment must also contain a concept appropriate to these UI classes.
    if code == "K6":
        return bool(
            re.search(
                r"сегодня|осталось|успей|срок|сейчас|минут|час|секунд|today|ends?|expire|left|remaining|hurry|now|within|minutes?|hours?|seconds?|countdown|\d\s*:\s*\d",
                text,
                re.I,
            )
        )
    if code == "K7":
        return bool(
            re.search(
                r"остал|последн|купил|смотрят|дефицит|шт\.|left|stock|sold|purchased|bought|ordered|view(?:ing|ed)|demand|last one|few|people|visitor|available",
                text,
                re.I,
            )
        ) and not bool(
            re.fullmatch(r"\s*\d+\s+items? in (?:your )?cart[.! ]*", text, re.I)
        )
    if code == "K8":
        return bool(
            re.search(
                r"нет|отказ|не хочу|переплач|\bno\b|don.t|rather|prefer|decline|skip",
                text,
                re.I,
            )
            and re.search(
                r"эконом|выгод|переплач|счаст|здоров|save|saving|pay|price|discount|deal|free|lucky|money|offer|hate|despise",
                text,
                re.I,
            )
        )
    return True


@lru_cache(maxsize=1)
def model():
    path = MODELS / "m1.json"
    if not path.exists():
        return None
    try:
        import onnxruntime as ort

        meta = json.loads(path.read_text(encoding="utf-8"))
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        session = ort.InferenceSession(
            str(MODELS / "m1.onnx"),
            sess_options=options,
            providers=["CPUExecutionProvider"],
        )
        return meta, session
    except Exception:
        return None


def classify(text, *, strict=False):
    rules = rule_matches(text)
    loaded = model()
    if strict and loaded is None:
        raise ModelUnavailable("Модель M1 недоступна.")
    scores = np.zeros(len(TAXONOMY))
    if loaded:
        meta, session = loaded
        x = features(text, meta["vocabulary"], np.array(meta["idf"], np.float32))
        if np.any(x):
            try:
                scores = session.run(None, {"features": x[None, :]})[0][0]
            except Exception as exc:
                if strict:
                    raise ModelUnavailable(
                        "Модель M1 не выполнила классификацию."
                    ) from exc
                loaded = None
    output = []
    for i, t in enumerate(ALL):
        rule = t.code in rules
        # После K8 идут уловки, которых модель не видела: о них судят только правила.
        known = i < len(TAXONOMY)
        ml = float(scores[i]) if known else 0.0
        threshold = loaded[0]["thresholds"][i] if loaded and known else 1.0
        # ML inference adds weak candidates only; rules give auditable evidence.
        score = (
            max(ml, 0.84 + min(0.10, 0.04 * (len(rules.get(t.code, [])) - 1)))
            if rule
            else ml
        )
        uncertain = (
            not rule
            and ml >= threshold
            and (not rules or ml >= 0.92)
            and ml_candidate_allowed(t.code, text)
        )
        if not (rule or uncertain):
            continue
        spans = rules.get(t.code, [])
        if uncertain and loaded:
            meta = loaded[0]
            tokens = TOKEN.finditer(text.lower().replace("ё", "е"))
            weights = meta["coefficients"][i]
            ranked = sorted(
                (
                    (
                        sum(
                            max(0, weights[meta["vocabulary"][g]])
                            for g in feature_tokens(m.group())
                            if g in meta["vocabulary"]
                        ),
                        m.start(),
                        m.end(),
                    )
                    for m in tokens
                ),
                reverse=True,
            )
            spans = [
                {"start": s, "end": e, "text": text[s:e]}
                for w, s, e in ranked[:3]
                if w > 0
            ]
            if not spans:
                continue
        output.append(
            {
                "code": t.code,
                "name": t.name,
                "score": round(float(score), 4),
                "model_score": round(ml, 4),
                "evidence": spans,
                "origin": "rule+model"
                if rule and loaded and known
                else "rule"
                if rule
                else "model",
                "explanation": t.explanation,
                "advice": t.advice,
                "confidence": "выраженный сигнал" if rule else "проверить вручную",
            }
        )
    return sorted(output, key=lambda t: (-t["score"], t["code"]))


class TechniqueClassifier:
    def ready(self) -> bool:
        return model() is not None and integrity_status()["ok"]

    def classify(self, text: str) -> list[TechniqueScore]:
        return [
            TechniqueScore.from_dict(score) for score in classify(text, strict=True)
        ]
