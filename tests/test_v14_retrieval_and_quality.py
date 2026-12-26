import json
from pathlib import Path

import numpy as np
from fastapi.testclient import TestClient

from kruchok.adapters.model_registry import integrity_status
from kruchok.adapters.semantic import embed, similarity
from kruchok.adapters.ui_risk import analyze_ui_risk
from kruchok.analysis.conditions import analyze_conditions
from kruchok.analysis.evidence import (
    explicit_differences,
    number_context,
    review_verdict,
)
from kruchok.api import app
from kruchok.services.factcheck import canonical_identity, compare

C = TestClient(app)
ROOT = Path(__file__).resolve().parents[1]


def test_encoder_normalized_finite():
    x = embed(["Это исследование", "This is a study", "Another sentence"])
    assert x.shape == (3, 312)
    assert np.allclose(np.linalg.norm(x, axis=1), 1, atol=1e-5)
    assert np.isfinite(x).all()


def test_bilingual_retrieval_paraphrase():
    scores = similarity(
        "Сколько людей принимало участие в исследовании?",
        [
            "В исследовании приняли участие 193 человека.",
            "193 people participated in the study.",
            "Сегодня заканчивается распродажа.",
            "",
        ],
    )
    assert scores[0] > scores[2] and scores[1] > scores[2] and scores[3] is None


def test_empty_query_returns_unknown():
    assert similarity("", ["foo", "bar"]) == [None, None]


def test_encoder_error_is_unavailable_not_probability(monkeypatch):
    import kruchok.adapters.semantic as m

    def fail(_):
        raise RuntimeError("test")

    monkeypatch.setattr(m, "embed", fail)
    assert m.similarity("claim", ["source"]) == [None]


def test_real_model_bounded_and_scope():
    positive = analyze_ui_risk("Only 2 items left in stock!")
    neutral = analyze_ui_risk("Product details and delivery options")
    assert positive["available"] and neutral["available"]
    assert positive["score"] > neutral["score"]
    assert not analyze_ui_risk("Только сегодня")["available"]
    assert not analyze_ui_risk("a" * 1201)["available"]


def test_actual_test_split_and_selection_locked():
    r = json.loads((ROOT / "docs/ui-risk-benchmark-v1.4.json").read_text(encoding="utf-8"))
    assert r["rows"] == 2356 and r["split"]["test"]["n"] == 467
    assert r["selected_by_validation"] == "tfidf"
    assert r["models"]["tfidf"]["test"]["f1"] > 0.9
    assert integrity_status()["ok"]


def test_text_api_preserves_taxonomy_and_auxiliary():
    r = C.post("/api/v1/text", json={"text": "Today only, 2 items left!"}).json()
    assert r["techniques"] and r["ui_risk"]["available"]
    assert r["ui_risk"]["model"] == "tfidf"


def test_semantic_manual_sources_no_verdict():
    r = C.post(
        "/api/v1/check",
        json={
            "claim": "В исследовании участвовали 193 человека",
            "sources": [
                {
                    "url": "https://example.org/study",
                    "title": "Study",
                    "snippet": "193 people participated in the study.",
                },
                {
                    "url": "https://example.net/weather",
                    "title": "Weather",
                    "snippet": "The weather is sunny.",
                },
            ],
        },
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["verdict"] == "unverified" and not data["search_used"]
    sources = data["sources"]
    assert (
        sources[0]["evidence"]["semantic_similarity"]
        > sources[1]["evidence"]["semantic_similarity"]
    )


def test_number_context_units():
    assert number_context("30 человек и 12 месяцев") == {
        "people": {"30"},
        "months": {"12"},
    }
    r = explicit_differences(
        "В исследовании участвовали 193 человека",
        "В исследовании участвовали 194 человека",
    )
    assert r[0]["kind"] == "number_unit" and r[0]["claim_values"] == ["193"]


def test_numbers_in_different_units_no_conflict():
    assert not any(
        d["kind"] == "number_unit"
        for d in explicit_differences(
            "В исследовании участвовали 193 человека",
            "В исследовании прошли 193 часа",
            0.9,
        )
    )


def test_negation_difference_is_candidate():
    assert any(
        x["kind"] == "negation"
        for x in explicit_differences(
            "Это исследование подтвердило результат испытания",
            "Это исследование не подтвердило результат испытания",
            0.95,
        )
    )


def test_tracking_dedup_and_query_identity():
    assert canonical_identity(
        "https://www.example.org/a?utm_source=x#other"
    ) == canonical_identity("https://example.org/a")
    assert canonical_identity(
        "https://en.wikipedia.org/?curid=1"
    ) != canonical_identity("https://en.wikipedia.org/?curid=2")
    a = {"url": "https://example.org/a?utm_source=x", "snippet": "same excerpt"}
    b = {"url": "https://example.org/a", "snippet": "same excerpt"}
    assert compare([a, b])[0]["relation"] == "тот же материал"


def test_nearby_semantic_review_not_verdict():
    rows = [
        {
            "source_kind": "claim_review",
            "url": "https://example.org/a",
            "review": {
                "publisher": "Example",
                "claim": "193 people participated in the study",
                "mapped_verdict": "supported",
                "rating": "True",
            },
        }
    ]
    assert (
        review_verdict("В исследовании участвовали 193 человека", rows)[0]
        == "unverified"
    )


def test_trial_and_cancel_channel():
    data = analyze_conditions(
        "Free trial for 7 days. Then $9.99 per month. To cancel your subscription call us.",
        "purchase",
    )
    found = {x["code"] for x in data["categories"] if x["found"]}
    assert {"trial-convert", "cancel-channel", "trial", "recurring"} <= found
    assert not analyze_conditions("Free delivery in 7 days. Price $99", "purchase")[
        "found_count"
    ]
