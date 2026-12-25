"""Reproducible robustness check on synthetic demo images; no population inference."""

from pathlib import Path
from io import BytesIO
from PIL import Image
import json, statistics
from kruchok.bootstrap import scan

ROOT = Path(__file__).resolve().parents[1]


def main():
    rows = []
    for name in ("pressure", "neutral"):
        im = Image.open(ROOT / "demo" / (name + ".png")).convert("RGB")
        for scale, fmt, quality in [
            (1, "PNG", 100),
            (0.75, "PNG", 100),
            (0.5, "PNG", 100),
            (1, "JPEG", 45),
            (1, "JPEG", 75),
            (0.75, "JPEG", 55),
        ]:
            buf = BytesIO()
            im.resize(
                (round(im.width * scale), round(im.height * scale)),
                Image.Resampling.LANCZOS,
            ).save(buf, fmt, quality=quality)
            r = scan(buf.getvalue())
            rows.append(
                {
                    "scene": name,
                    "scale": scale,
                    "format": fmt,
                    "quality": quality,
                    "awmi": r["awmi"],
                    "counts": r["counts"],
                    "blocks": len(r["blocks"]),
                    "ms": r["timings_ms"]["total"],
                }
            )
    results = {
        "scope": "two synthetic demos, six input variants each; timings machine-specific",
        "runs": rows,
        "median_ms": statistics.median(r["ms"] for r in rows),
        "max_ms": max(r["ms"] for r in rows),
    }
    (ROOT / "docs" / "robustness.json").write_text(
        json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(json.dumps(results, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
