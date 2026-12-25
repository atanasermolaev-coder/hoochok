import json
from pathlib import Path

from kruchok.adapters.classifier import model
from kruchok.adapters.model_registry import integrity_status
from kruchok.adapters.ocr import ocr_status
from kruchok.adapters.saliency import onnx_model
from kruchok.bootstrap import scan

ROOT = Path(__file__).resolve().parents[1]
assert ocr_status()["available"], ocr_status()
assert model() and onnx_model()
assert integrity_status()["ok"], integrity_status()
from kruchok.adapters.semantic import similarity
from kruchok.adapters.ui_risk import analyze_ui_risk

scores = similarity(
    "В исследовании участвовали люди",
    ["В исследовании приняли участие люди", "Сегодня хорошая погода"],
)
assert scores[0] is not None and scores[1] is not None and scores[0] > scores[1], scores
assert analyze_ui_risk("Only two items left in stock")["available"]
print("RuBERT and UI-risk ready")
for name in ["pressure", "neutral"]:
    r = scan((ROOT / "demo" / (name + ".png")).read_bytes())
    print(
        name,
        json.dumps(
            {
                "awmi": r["awmi"],
                "counts": r["counts"],
                "blocks": len(r["blocks"]),
                "timings_ms": r["timings_ms"],
            },
            ensure_ascii=False,
        ),
    )
    assert r["awmi"] > 0 if name == "pressure" else r["awmi"] == 0
print("SELF-CHECK OK")
