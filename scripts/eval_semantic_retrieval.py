"""Translation retrieval diagnostic from the pinned LASER Tatoeba test set.

The RuBERT author used Tatoeba among pre-training corpora, so overlap is possible.
This is comparative diagnostic, not independent fact-check evaluation.
"""

import hashlib
import json
import urllib.request
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from kruchok.adapters.semantic import embed

ROOT = Path(__file__).resolve().parents[1]
REV = "d7e2544234c1d2a7076280944bdc2637f98ef3c2"
BASE = f"https://raw.githubusercontent.com/facebookresearch/LASER/{REV}/data/tatoeba/v1/tatoeba.rus-eng."
SHA = {
    "rus": "446ff2cae66053c2277d9735b2c2df6b786cae258385f7ade7bed68d8835c6a0",
    "eng": "7b26f52d6085b7c4944d6f5f6f5b6e1932085b42112f1444db515ce59e878fb8",
}


def get(lang):
    path = ROOT / ".cache" / f"tatoeba-{lang}.txt"
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        urllib.request.urlretrieve(BASE + lang, path)
    assert hashlib.sha256(path.read_bytes()).hexdigest() == SHA[lang]
    return path.read_text(encoding="utf-8").splitlines()


def result(scores, target):
    # Stable ties. Accept a duplicate exact target string as equivalent.
    order = np.argsort(-scores, axis=1, kind="stable")
    ranks = [
        next(j + 1 for j, t in enumerate(row) if target[t] == target[i])
        for i, row in enumerate(order)
    ]
    return dict(
        recall_at_1=float(np.mean(np.asarray(ranks) <= 1)),
        recall_at_5=float(np.mean(np.asarray(ranks) <= 5)),
        mrr=float(np.mean(1 / np.asarray(ranks))),
    )


def main():
    ru, en = get("rus"), get("eng")
    assert len(ru) == len(en) == 1000
    v = TfidfVectorizer(analyzer="char", ngram_range=(3, 5))
    x = v.fit_transform(ru + en)
    lex = (x[:1000] @ x[1000:].T).toarray()
    b = embed(ru + en)
    sem = b[:1000] @ b[1000:].T
    output = {
        "source": BASE + "{rus,eng}",
        "sha256": SHA,
        "pairs": len(ru),
        "caveat": "Translation retrieval; possible RuBERT pretraining overlap; not NLI or fact verification.",
        "tfidf": {"ru_to_en": result(lex, en), "en_to_ru": result(lex.T, ru)},
        "rubert": {"ru_to_en": result(sem, en), "en_to_ru": result(sem.T, ru)},
    }
    (ROOT / "docs" / "semantic-retrieval-v1.4.json").write_text(
        json.dumps(output, indent=2)
    )
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
