"""Train an experimental baseline on explicitly synthetic, authored topic groups.
Split by source phrase (not by templated row). No claim of human annotation.
"""

import json, random, csv, hashlib, re
from urllib.parse import urlparse
from pathlib import Path
import numpy as np
import onnx
from onnx import helper, TensorProto, numpy_helper
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import precision_recall_fscore_support, multilabel_confusion_matrix
from kruchok.domain.taxonomy import TAXONOMY, rule_matches
from kruchok.adapters.classifier import (
    feature_tokens,
    neutral_refusal,
    ml_candidate_allowed,
)

ROOT = Path(__file__).resolve().parents[1]
PHRASES = {
    "K1": [
        "Если не купите защиту, потеряете всё",
        "Ужасные последствия ожидают вас",
        "Жизнь под угрозой",
        "Вы рискуете лишиться всего",
        "Не ждите катастрофы",
        "Не сделаете это — пожалеете",
        "You will lose everything",
        "Before it is too late",
        "Devastating consequences are coming",
        "You risk a terrible disaster",
        "Если не оплатите, будет поздно",
        "Не сделаешь подписку, потеряешь всё",
    ],
    "K2": [
        "Шокирующее открытие",
        "Невероятная выгода",
        "Потрясающий результат",
        "Самый лучший товар",
        "Чудовищный обман",
        "Сенсационная новость",
        "Absolutely amazing offer",
        "Unbelievable results",
        "Mind-blowing discovery",
        "Miraculous transformation",
        "Революционная технология",
        "Гениальное открытие",
    ],
    "K3": [
        "Только дураки отказываются",
        "Все идиоты так думают",
        "Ты просто неудачник",
        "Враги народа",
        "Только глупцы сомневаются",
        "Вы просто идиот",
        "Only idiots disagree",
        "Only fools refuse",
        "Anyone who disagrees is stupid",
        "Only losers would say that",
        "Только неудачники выбирают иначе",
        "Ты дурак, если не купишь",
    ],
    "K4": [
        "Либо купите, либо останетесь ни с чем",
        "Третьего не дано",
        "Только два варианта",
        "Выбор только один",
        "Либо согласие, либо провал; третьего не дано",
        "Другого пути нет: выбирайте победу или поражение",
        "Either accept or fail, no other choice",
        "There is no other choice",
        "Only two possible options",
        "Buy today or lose forever, no other option",
        "Всего два варианта, подумайте",
        "Или придёте, или останетесь ни с чем",
    ],
    "K5": [
        "Вы не поверите что произошло",
        "Вот что случилось дальше",
        "Никто не ожидал такого",
        "Секрет который скрывают",
        "Что произошло дальше",
        "Секрет который вам не расскажут",
        "You won't believe this",
        "What happened next shocked us",
        "This one weird trick",
        "They don't want you to know",
        "Никто не ожидал финала",
        "Вы не поверите ответу",
    ],
    "K6": [
        "Осталось 15 минут",
        "Только сегодня",
        "До конца акции 30 секунд",
        "Успей купить",
        "Купите прямо сейчас",
        "Последний шанс",
        "Offer ends tonight",
        "Limited time only",
        "Today only",
        "Act now",
        "10 minutes left",
        "Осталось 3 часа",
    ],
    "K7": [
        "Осталось всего 2 штуки",
        "Последняя штука",
        "Уже купили 1482 человека",
        "Сейчас смотрят 40 покупателей",
        "8 человек смотрят этот товар",
        "Осталась последняя единица",
        "Only 2 items left",
        "25 people bought this",
        "Only 1 seat left",
        "Selling fast",
        "Almost sold out",
        "Осталось всего 3 места",
    ],
    "K8": [
        "Нет, я не хочу экономить",
        "Нет, мне не нужна выгода",
        "Я предпочитаю переплачивать",
        "Нет, я не хочу здоровья",
        "Отказываюсь от выгоды",
        "Нет, мне не нужна экономия",
        "No thanks, I don't want to save",
        "No, I prefer paying more",
        "No thanks, I hate saving",
        "Нет, я не хочу успеха",
        "Нет, я не хочу счастья",
        "Нет, мне не нужна помощь",
    ],
    "neutral": [
        "Войти в аккаунт",
        "Корзина пуста",
        "Гарантия 12 месяцев",
        "Расписание занятий",
        "Доставка с 9 до 18 часов",
        "Стоимость 500 рублей",
        "Выберите способ оплаты",
        "Условия возврата на странице",
        "Подписка на один месяц",
        "Отменить действие",
        "Sign in",
        "Delivery tomorrow",
        "Product description",
        "Back to catalogue",
        "Price includes tax",
        "Available in stock",
        "Подробнее о товаре",
        "Адрес магазина",
        "Погода в городе",
        "Изменить язык",
        "Настройки профиля",
        "12:30 начало лекции",
        "Срок возврата 14 дней",
        "Обновить список",
        "Получить чек",
        "Review product details",
        "No thanks",
        "Cancel subscription",
        "Monthly payment",
        "Privacy policy",
        "No, thank you",
        "Скачать инструкцию",
        "Осталось загрузить 3 файла",
        "Скидка 10 процентов",
        "В наличии",
        "Состав и пищевая ценность",
        "Delivery in 2 hours",
        "2 items in cart",
        "Read the article",
        "Выключить уведомления",
    ],
}


def make():
    rng = random.Random(8781)
    rows = []
    for code, phrases in PHRASES.items():
        phrases = phrases[:]
        rng.shuffle(phrases)
        for i, p in enumerate(phrases):
            split = "test" if i % 5 == 0 else "validation" if i % 5 == 1 else "train"
            # Shared prefix/suffix across classes to avoid label leakage.
            for template in (
                "{}",
                "{}!",
                "Информация: {}",
                "{} — подробности",
                "На странице: {}",
            ):
                rows.append(
                    dict(
                        text=template.format(p),
                        labels=[] if code == "neutral" else [code],
                        split=split,
                        group=p,
                    )
                )
    # multi-label training/validation/test exclusively combines within matching split
    originals = rows[:]
    for split in ("train", "validation", "test"):
        pool = [
            r
            for r in originals
            if r["split"] == split and r["labels"] and r["text"] == r["group"]
        ]
        for i in range(24):
            a, b = rng.sample(pool, 2)
            if a["labels"] == b["labels"]:
                continue
            rows.append(
                dict(
                    text=a["text"] + ". " + b["text"],
                    labels=sorted(a["labels"] + b["labels"]),
                    split=split,
                    group=a["group"] + " + " + b["group"],
                )
            )
    return rows


def external_rows(path):
    if path is None:
        return [], {"used": False}
    mapping = {
        "Countdown Timer": "K6",
        "Limited-time Message": "K6",
        "Low-stock Message": "K7",
        "Activity Notification": "K7",
        "High-demand Message": "K7",
        "Confirmshaming": "K8",
    }
    rows = []
    seen = set()
    raw = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    # Held-out domains (hash mod 4 == 0) are never used in model fitting/calibration.
    for r in raw:
        code = mapping.get(r["Pattern Type"])
        t = " ".join(r["Pattern String"].strip().split())
        if not code or len(t) < 3 or neutral_refusal(t):
            continue
        domain = (
            urlparse(
                r["Website Page"]
                if "://" in r["Website Page"]
                else "https://" + r["Website Page"]
            ).hostname
            or "unknown"
        )
        h = int(hashlib.sha256(domain.encode()).hexdigest()[:8], 16)
        if h % 4 == 0:
            continue
        key = (code, re.sub(r"\d+", "0", t.lower()))
        if key in seen:
            continue
        seen.add(key)
        split = "validation" if (h // 4) % 4 == 0 else "train"
        rows.append(
            {
                "text": t[:1000],
                "labels": [code],
                "split": split,
                "group": domain,
                "source": "mathur_approximate_K6_K8",
            }
        )
    return rows, {
        "used": True,
        "source": "Mathur et al. 2019, dark-patterns-v2.csv",
        "sha256": hashlib.sha256(Path(path).read_bytes()).hexdigest(),
        "counts": {
            k: sum(r["split"] == k for r in rows) for k in ("train", "validation")
        },
        "dedup": "class + normalized digits/text; whole heldout domains excluded; repeated generic phrases across domains possible",
        "mapping": mapping,
    }


def main(path=None):
    rows = make()
    codes = [t.code for t in TAXONOMY]
    for r in rows:
        r["source"] = "synthetic_author_examples"
    (ROOT / "models" / "m1_dataset.jsonl").write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n",
        encoding="utf-8",
    )
    real, meta_real = external_rows(path)
    rows += real
    train = [r for r in rows if r["split"] == "train"]
    val = [r for r in rows if r["split"] == "validation"]
    test = [r for r in rows if r["split"] == "test"]
    ys = lambda rs: np.array([[c in r["labels"] for c in codes] for r in rs], int)
    v = TfidfVectorizer(analyzer=feature_tokens, min_df=1)
    x = v.fit_transform([r["text"] for r in train])
    y = ys(train)
    models = [
        LogisticRegression(
            C=5, class_weight="balanced", max_iter=1000, random_state=42
        ).fit(x, y[:, i])
        for i in range(len(codes))
    ]
    w = np.stack([m.coef_[0] for m in models]).astype(np.float32)
    b = np.array([m.intercept_[0] for m in models], np.float32)

    def predict(rs):
        return np.stack(
            [
                m.predict_proba(v.transform([r["text"] for r in rs]))[:, 1]
                for m in models
            ],
            axis=1,
        )

    vp = predict(val)
    vy = ys(val)
    thresholds = []
    diagnostic = []
    allowed_val = np.array(
        [[ml_candidate_allowed(c, r["text"]) for c in codes] for r in val]
    )
    vrule = np.array([[c in rule_matches(r["text"]) for c in codes] for r in val])
    for i in range(len(codes)):
        cand = np.arange(0.30, 0.96, 0.05)
        f = [
            precision_recall_fscore_support(
                vy[:, i], vp[:, i] >= t, average="binary", zero_division=0
            )[2]
            for t in cand
        ]
        diagnostic.append(
            float(cand[max(range(len(cand)), key=lambda j: (f[j], cand[j]))])
        )
        # Deployment chooses on hybrid validation; allow at most one extra false
        # positive per class. Other explicit rule matches require stronger evidence.
        best = (-1.0, 0.95)
        for t in np.arange(0.70, 0.96, 0.05):
            extra = (
                (vp[:, i] >= t)
                & (~vrule.any(axis=1) | (vp[:, i] >= 0.92))
                & allowed_val[:, i]
            )
            h = vrule[:, i] | extra
            fp = int((h & ~vrule[:, i] & (vy[:, i] == 0)).sum())
            if fp > 1:
                continue
            f1 = precision_recall_fscore_support(
                vy[:, i], h, average="binary", zero_division=0
            )[2]
            if (f1, float(t)) > best:
                best = (f1, float(t))
        thresholds.append(float(min(best[1], 1)))
    tp = predict(test)
    ty = ys(test)
    rule = np.array([[c in rule_matches(r["text"]) for c in codes] for r in test])
    allowed_test = np.array(
        [[ml_candidate_allowed(c, r["text"]) for c in codes] for r in test]
    )
    hybrid = rule | (
        (tp >= thresholds) & (~rule.any(axis=1)[:, None] | (tp >= 0.92)) & allowed_test
    )

    def metrics(p):
        pr, rc, f, s = precision_recall_fscore_support(
            ty, p, average=None, zero_division=0
        )
        return {
            "macro_f1": float(np.mean(f)),
            "classes": {
                code: {
                    "precision": float(pr[i]),
                    "recall": float(rc[i]),
                    "f1": float(f[i]),
                    "support": int(s[i]),
                    "confusion": multilabel_confusion_matrix(ty, p)[i].tolist(),
                }
                for i, code in enumerate(codes)
            },
        }

    score = {
        "split_counts": {
            k: sum(r["split"] == k for r in rows)
            for k in ("train", "validation", "test")
        },
        "data": "synthetic grouped by source phrase plus optional approximate external training labels; test synthetic here, no population inference",
        "external_training": meta_real,
        "thresholds": thresholds,
        "rules": metrics(rule),
        "logistic": metrics(tp >= thresholds),
        "logistic_diagnostic": metrics(tp >= diagnostic),
        "diagnostic_thresholds": diagnostic,
        "hybrid": metrics(hybrid),
    }
    meta = {
        "version": "m1-word-char-logistic-2",
        "vocabulary": v.vocabulary_,
        "idf": v.idf_.tolist(),
        "coefficients": w.tolist(),
        "thresholds": thresholds,
        "codes": codes,
        "metrics": score,
    }
    (ROOT / "models" / "m1.json").write_text(
        json.dumps(meta, ensure_ascii=False), encoding="utf-8"
    )
    graph = helper.make_graph(
        [
            helper.make_node("MatMul", ["features", "W"], ["logits0"]),
            helper.make_node("Add", ["logits0", "B"], ["logits"]),
            helper.make_node("Sigmoid", ["logits"], ["scores"]),
        ],
        "M1",
        [
            helper.make_tensor_value_info(
                "features", TensorProto.FLOAT, [None, w.shape[1]]
            )
        ],
        [
            helper.make_tensor_value_info(
                "scores", TensorProto.FLOAT, [None, len(codes)]
            )
        ],
        [numpy_helper.from_array(w.T.copy(), "W"), numpy_helper.from_array(b, "B")],
    )
    m = helper.make_model(
        graph, producer_name="Kruchok", opset_imports=[helper.make_opsetid("", 17)]
    )
    m.ir_version = 8
    onnx.checker.check_model(m)
    onnx.save(m, ROOT / "models" / "m1.onnx")
    (ROOT / "docs" / "m1_metrics.json").write_text(
        json.dumps(score, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        score["split_counts"],
        {k: round(score[k]["macro_f1"], 4) for k in ("rules", "logistic", "hybrid")},
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--mathur", type=Path, default=None)
    main(parser.parse_args().mathur)
