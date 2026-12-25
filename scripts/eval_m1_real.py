"""External positive recall check; Mathur et al. dataset is not a full K1-K8 labeling."""

from pathlib import Path
import csv, hashlib, json, re, collections
from urllib.parse import urlparse
from kruchok.adapters.classifier import classify

ROOT = Path(__file__).resolve().parents[1]
MAP = {
    "Countdown Timer": "K6",
    "Limited-time Message": "K6",
    "Low-stock Message": "K7",
    "Activity Notification": "K7",
    "High-demand Message": "K7",
    "Confirmshaming": "K8",
}


def run(path, report=False):
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    counts = collections.defaultdict(lambda: [0, 0])
    miss = collections.defaultdict(collections.Counter)
    for r in rows:
        label = MAP.get(r["Pattern Type"])
        t = r["Pattern String"].strip()
        if not label or not t:
            continue
        domain = (
            urlparse(
                r["Website Page"]
                if "://" in r["Website Page"]
                else "https://" + r["Website Page"]
            ).hostname
            or "unknown"
        )
        split = (
            "heldout"
            if int(hashlib.sha256(domain.encode()).hexdigest()[:8], 16) % 4 == 0
            else "dev"
        )
        codes = {x["code"] for x in classify(t)}
        key = (split, label)
        counts[key][0] += 1
        counts[key][1] += label in codes
        if split == "dev" and label not in codes:
            miss[label].update(set(re.findall(r"\b[a-z]{3,}\b", t.lower())))
    result = {
        s: {
            k: {
                "labeled": counts[(s, k)][0],
                "detected": counts[(s, k)][1],
                "recall": counts[(s, k)][1] / max(1, counts[(s, k)][0]),
            }
            for k in ("K6", "K7", "K8")
        }
        for s in ("dev", "heldout")
    }
    print(json.dumps(result, indent=2))
    print(
        "Development miss vocabulary:", {k: v.most_common(20) for k, v in miss.items()}
    )
    if report:
        out = {
            "source": "Mathur et al. 2019, https://webtransparency.cs.princeton.edu/dark-patterns/assets/dark-patterns-v2.csv",
            "dataset_sha256": hashlib.sha256(Path(path).read_bytes()).hexdigest(),
            "mapping": MAP,
            "split": "group by source domain, SHA256 mod 4; dev/heldout",
            "metric": "positive-class recall only; no neutral examples or exhaustive multilabel annotation, some labels are approximate",
            "results": result,
        }
        (ROOT / "docs" / "m1_external_metrics.json").write_text(
            json.dumps(out, indent=2), encoding="utf-8"
        )


if __name__ == "__main__":
    import sys

    run(
        sys.argv[1] if len(sys.argv) > 1 else ROOT / ".cache" / "dark-patterns-v2.csv",
        report="--report" in sys.argv,
    )
