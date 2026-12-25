"""Reproducible external English UI-risk benchmark; no synthetic labels.
Split connected components of page id + normalized text, then stratified groups.
Only validation determines model/threshold. Test data never used to fit.
"""

import csv
import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix, hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    confusion_matrix,
    precision_recall_fscore_support,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedGroupKFold

from kruchok.adapters.classifier import feature_tokens
from kruchok.adapters.semantic import embed

ROOT = Path(__file__).resolve().parents[1]
REV = "85ea9df31928d5ad6ea0b106316b441c201adbbe"
SOURCE = f"https://raw.githubusercontent.com/yamanalab/ec-darkpattern/{REV}/dataset/dataset.tsv"
SHA = "bd7bc7d93f5bf08591b10886d7aa3a7ba8ac266f5ce8206c00cd4daf7868508a"


def load(path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(SOURCE, path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError("Dataset hash differs; do not silently change benchmark")
    rows = list(csv.DictReader(path.open(encoding="utf-8"), delimiter="\t"))
    texts = [r["text"].strip() for r in rows]
    labels = np.asarray([int(r["label"]) for r in rows])
    parents = list(range(len(rows)))

    def find(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    seen = {}
    for i, r in enumerate(rows):
        normalized = re.sub(
            r"\d+", "0", re.sub(r"\W+", " ", r["text"].casefold())
        ).strip()
        for key in [("page", r["page_id"]), ("text", normalized)]:
            if key in seen:
                parents[find(i)] = find(seen[key])
            else:
                seen[key] = i
    groups = np.array([find(i) for i in range(len(rows))])
    return texts, labels, groups


def metrics(y, yscore, threshold):
    p = yscore >= threshold
    precision, recall, f1, _ = precision_recall_fscore_support(
        y, p, average="binary", zero_division=0
    )
    return dict(
        precision=float(precision),
        recall=float(recall),
        f1=float(f1),
        roc_auc=float(roc_auc_score(y, yscore)),
        confusion=confusion_matrix(y, p, labels=[0, 1]).tolist(),
        threshold=float(threshold),
        n=int(len(y)),
    )


def main(path):
    text, y, groups = load(path)
    folds = [
        test
        for _, test in StratifiedGroupKFold(5, shuffle=True, random_state=42).split(
            text, y, groups
        )
    ]
    test, val = folds[0], folds[1]
    train = np.concatenate(folds[2:])
    assert not (
        set(groups[train]) & set(groups[val])
        or set(groups[train]) & set(groups[test])
        or set(groups[val]) & set(groups[test])
    )
    v = TfidfVectorizer(analyzer=feature_tokens, min_df=2, max_features=18000)
    v.fit([text[i] for i in train])
    sparse = v.transform(text)
    dense = csr_matrix(embed(text))
    candidates = {
        "tfidf": sparse,
        "rubert": dense,
        "hybrid": hstack([sparse, dense], format="csr"),
    }
    report = {
        "source": SOURCE,
        "sha256": SHA,
        "rows": len(text),
        "groups": len(set(groups)),
        "split": {
            n: {"n": len(i), "positive": int(y[i].sum())}
            for n, i in [("train", train), ("validation", val), ("test", test)]
        },
        "grouping": "page_id + normalized text (digit masks), connected components; page id is not a verified domain",
        "metric_scope": "binary English ecommerce text only; not K1-K8 or independent domain-level generalization",
        "models": {},
    }
    heads = {}
    for name, x in candidates.items():
        clf = LogisticRegression(
            C=5, class_weight="balanced", max_iter=1000, random_state=42
        ).fit(x[train], y[train])
        vp = clf.predict_proba(x[val])[:, 1]
        thresholds = [metrics(y[val], vp, t) for t in np.arange(0.5, 0.951, 0.025)]
        qualified = [
            m for m in thresholds if m["precision"] >= 0.85 and m["recall"] > 0
        ]
        selected = max(
            qualified or thresholds,
            key=lambda m: (m["f1"], m["precision"], m["threshold"]),
        )
        threshold = selected["threshold"]
        report["models"][name] = {
            "validation": selected,
            "test": metrics(y[test], clf.predict_proba(x[test])[:, 1], threshold),
        }
        heads[name] = (clf, threshold)
    best = max(
        heads,
        key=lambda k: (
            report["models"][k]["validation"]["precision"] >= 0.85,
            report["models"][k]["validation"]["f1"],
        ),
    )
    clf, threshold = heads[best]
    meta = {
        "version": "ui-risk-1",
        "model": best,
        "threshold": threshold,
        "weights": clf.coef_[0].tolist(),
        "bias": float(clf.intercept_[0]),
        "vocabulary": {k: int(i) for k, i in v.vocabulary_.items()}
        if best != "rubert"
        else {},
        "idf": v.idf_.tolist() if best != "rubert" else [],
        "source": SOURCE,
    }
    report["selected_by_validation"] = best
    (ROOT / "models" / "ui-risk.json").write_text(
        json.dumps(meta, ensure_ascii=False), encoding="utf-8"
    )
    (ROOT / "docs" / "ui-risk-benchmark-v1.4.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8"
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main(
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else ROOT / ".cache" / "darkpattern-dataset.tsv"
    )
