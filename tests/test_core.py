from io import BytesIO
from pathlib import Path
import base64, json
import numpy as np
import pytest
from PIL import Image, ImageDraw, ImageFont
from sklearn.linear_model import LogisticRegression
from kruchok.domain.taxonomy import rule_matches, taxonomy_json
from kruchok.adapters.classifier import classify, model, features
from kruchok.analysis.ingest import decode_image, InvalidImage
from kruchok.adapters.ocr import parse_tsv, recognize, ocr_status
from kruchok.adapters.saliency import (
    attention,
    density,
    heatmap_png,
    features as visual_features,
)
from kruchok.bootstrap import scan
from kruchok.analysis.fusion import fuse
from kruchok.analysis.conditions import analyze_conditions
from kruchok.bootstrap import check
from kruchok.services.factcheck import compare, safe_url
from scripts.train_m2 import metrics

ROOT = Path(__file__).resolve().parents[1]


def image_bytes(color="white", fmt="PNG"):
    b = BytesIO()
    Image.new("RGB", (300, 200), color).save(b, fmt)
    return b.getvalue()


@pytest.mark.parametrize(
    "phrase,code",
    [
        ("Если не купите защиту, потеряете всё", "K1"),
        ("You will lose everything", "K1"),
        ("Шокирующее открытие", "K2"),
        ("Absolutely amazing offer", "K2"),
        ("Только дураки отказываются", "K3"),
        ("Only idiots disagree", "K3"),
        ("Третьего не дано", "K4"),
        ("There is no other choice", "K4"),
        ("Вы не поверите", "K5"),
        ("You won't believe this", "K5"),
        ("Только сегодня", "K6"),
        ("Only 5 minutes left", "K6"),
        ("Осталось 2 часа", "K6"),
        ("01:15:00", "K6"),
        ("Осталось всего 2 штуки", "K7"),
        ("Only 1 seat left", "K7"),
        ("Нет, я не хочу экономить", "K8"),
        ("No thanks, I don't want to save", "K8"),
    ],
)
def test_signals(phrase, code):
    assert code in rule_matches(phrase)
    res = classify(phrase)
    match = next(t for t in res if t["code"] == code)
    assert 0 <= match["score"] <= 1 and match["evidence"]
    for s in match["evidence"]:
        assert s["text"] == phrase[s["start"] : s["end"]]


@pytest.mark.parametrize(
    "text",
    [
        "Войти",
        "Корзина",
        "Гарантия 12 месяцев",
        "No thanks",
        "Cancel subscription",
        "Расписание занятий",
        "Доставка с 9 до 18 часов",
        "Стоимость 500 рублей",
    ],
)
def test_neutral(text):
    assert not rule_matches(text)
    assert not classify(text)


def test_multilabel():
    assert {"K5", "K6", "K7"}.issubset(
        {
            t["code"]
            for t in classify("Вы не поверите! Только сегодня! Осталось всего 2 штуки")
        }
    )


def test_taxonomy():
    assert [t["code"] for t in taxonomy_json()] == [f"K{i}" for i in range(1, 9)]


def test_model():
    meta, net = model()
    s = "only two options"
    x = features(s, meta["vocabulary"], np.array(meta["idf"], np.float32))
    y = net.run(None, {"features": x[None, :]})[0][0]
    assert y.shape == (8,) and np.all((0 <= y) & (y <= 1))
    # Verify ONNX linear layers versus exported sklearn coefficients, inferred intercepts.
    import onnx
    from onnx.numpy_helper import to_array

    graph = onnx.load(ROOT / "models" / "m1.onnx").graph
    init = {a.name: to_array(a) for a in graph.initializer}
    expected = 1 / (1 + np.exp(-(x @ init["W"] + init["B"])))
    assert np.allclose(y, expected, atol=1e-6)


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
def test_decode(fmt):
    assert decode_image(image_bytes(fmt=fmt)).size == (300, 200)


@pytest.mark.parametrize("data", [b"", b"not an image", b"<svg>bad</svg>"])
def test_bad_input(data):
    with pytest.raises(InvalidImage):
        decode_image(data)


def test_wrong_format():
    with pytest.raises(InvalidImage):
        decode_image(image_bytes(fmt="BMP"))


def test_tsv():
    s = "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n5\t1\t1\t1\t1\t1\t20\t30\t50\t20\t91\tОсталось\n5\t1\t1\t1\t1\t2\t75\t30\t20\t20\t92\t15\n"
    r = parse_tsv(s, 2, (100, 100))
    assert r[0]["text"] == "Осталось 15" and r[0]["bbox"] == [10, 15, 48, 25]


def test_ocr_status():
    assert ocr_status()["available"] and {"rus", "eng"}.issubset(
        ocr_status()["languages"]
    )


@pytest.mark.parametrize(
    "name,expected", [("pressure", {"K6", "K7", "K8"}), ("neutral", set())]
)
def test_real_ocr(name, expected):
    r = scan((ROOT / "demo" / (name + ".png")).read_bytes())
    assert len(r["blocks"]) >= 4
    assert set(r["counts"]) == expected
    assert 0 <= r["awmi"] <= 1
    assert r["awmi"] > 0 if expected else r["awmi"] == 0
    assert len(r["top_blocks"]) <= 3
    assert all(
        0 <= b["attention"] <= 1 and 0 <= b["contribution"] <= 1 for b in r["blocks"]
    )
    assert sum(b["attention"] for b in r["blocks"]) <= 1.001


def test_blank():
    from kruchok.domain.ports import NoTextFound

    with pytest.raises(NoTextFound):
        scan(image_bytes())


def test_english_ocr():
    im = Image.new("RGB", (1000, 350), "white")
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 44)
    d.text((40, 60), "Today only", fill="black", font=f)
    d.text((40, 160), "Only 2 items left", fill="black", font=f)
    b = BytesIO()
    im.save(b, "PNG")
    r = scan(b.getvalue())
    assert {"K6", "K7"} <= set(r["counts"])


def test_density():
    assert np.allclose(density(np.zeros((2, 2))), np.ones((2, 2)) / 4)
    assert np.isclose(density(np.array([[np.nan, 1], [2, 4]])).sum(), 1)


@pytest.mark.parametrize("method", ["hybrid", "center", "spectral"])
def test_attention(method):
    a = attention(Image.new("RGB", (500, 700), "white"), method)
    assert (
        a.ndim == 2
        and np.isfinite(a).all()
        and (a >= 0).all()
        and abs(a.sum() - 1) < 1e-5
    )
    b = base64.b64decode(heatmap_png(a).split(",")[1])
    assert Image.open(BytesIO(b)).mode == "RGBA"


def test_overlap():
    blocks = [
        dict(id="b1", bbox=[0, 0, 10, 10], strength=0.8, ocr_confidence=0.8),
        dict(id="b2", bbox=[0, 0, 10, 10], strength=0.6, ocr_confidence=0.8),
    ]
    awmi = fuse(blocks, np.ones((10, 10), np.float32) / 100, 10, 10)
    assert awmi == 0.8 and blocks[1]["attention"] == 0


def test_metrics_perfect():
    a = np.array([[0, 1.0], [0, 2.0]])
    m = metrics(a, a, a > 0)
    assert m["CC"] == 1 or abs(m["CC"] - 1) < 1e-9
    assert abs(m["SIM"] - 1) < 1e-7 and abs(m["KLD"]) < 1e-7 and m["AUC_Judd"] == 1.0


@pytest.mark.parametrize(
    "mode,phrase,code",
    [
        ("purchase", "Автоматическое продление подписки", "renewal"),
        ("purchase", "Ежемесячное списание 499 рублей", "recurring"),
        ("purchase", "Дополнительная плата за сервис", "extra"),
        ("purchase", "Бесплатный пробный период", "trial"),
        ("purchase", "Возврат денег", "refund"),
        ("purchase", "Отмена подписки", "cancel"),
        ("privacy", "Мы собираем персональные данные", "data"),
        ("privacy", "для предоставления услуг", "purpose"),
        ("privacy", "Передача третьим лицам", "sharing"),
        ("privacy", "Храним данные 12 месяцев", "retention"),
        ("privacy", "Используем персонализированную рекламу", "ads"),
        ("privacy", "Удаление персональных данных", "delete"),
    ],
)
def test_conditions(mode, phrase, code):
    r = analyze_conditions(phrase, mode)
    assert next(c for c in r["categories"] if c["code"] == code)["found"]


def test_conditions_no_invention():
    assert analyze_conditions("Гарантия 12 месяцев", "purchase")["found_count"] == 0


@pytest.mark.parametrize(
    "claim",
    [
        "Aalto исследовал 193 мобильных интерфейса",
        "Mathur обнаружил 1818 тёмных паттернов",
        "Неизвестный препарат лечит всё",
    ],
)
def test_no_hardcoded_verdict(claim):
    assert check(claim)["verdict"] == "unverified"


@pytest.mark.parametrize(
    "url,ok",
    [
        ("https://example.org", True),
        ("http://site.test/a", True),
        ("javascript:alert(1)", False),
        ("data:text/html,x", False),
        ("https://user:pass@example.org", False),
        ("https://", False),
    ],
)
def test_url(url, ok):
    assert safe_url(url) == ok


def test_compare():
    a = {
        "url": "https://test.org/a",
        "snippet": "Проверка 193 мобильных интерфейсов в исследовании",
    }
    b = {
        "url": "https://other.example/b",
        "snippet": "Проверка 194 мобильных интерфейсов в исследовании",
    }
    r = compare([a, b])[0]
    assert "числа" in r["relation"] and r["numbers_a"] == ["193"]


def test_compare_same_domain():
    r = compare(
        [
            {"url": "https://test.org/a", "snippet": "a"},
            {"url": "https://test.org/b", "snippet": "b"},
        ]
    )
    assert "один домен" in r[0]["relation"]


def test_search_consent(monkeypatch):
    def fail(_):
        raise AssertionError("unexpected external search")

    monkeypatch.setattr("kruchok.bootstrap.search", fail)
    assert not check("неизвестное утверждение", allow_search=False)["search_used"]


def test_search_explicit(monkeypatch):
    called = []
    monkeypatch.setattr(
        "kruchok.bootstrap.search", lambda q: (called.append(q) or [], [])
    )
    r = check("тест", allow_search=True)
    assert called == ["тест"] and r["search_used"]


def test_advertising_review():
    r = check("Наш продукт на 50% эффективнее и гарантированно работает", "advertising")
    types = {x["kind"] for x in r["advertising_review"]}
    assert {
        "Числовое обещание",
        "Сравнительное обещание",
        "Абсолютное обещание",
    } <= types
    assert r["verdict"] == "unverified"


def test_source_origin():
    r = check(
        "Проверка",
        "verify",
        origin={"url": "https://example.org/a", "author": "A", "date": "2020"},
    )
    assert (
        r["origin"]["url"] == "https://example.org/a" and r["origin"]["author"] == "A"
    )


def test_partial_claim():
    r = check(
        "Aalto исследовал 193 мобильных интерфейса, что доказывает отсутствие манипуляций"
    )
    assert r["verdict"] == "unverified"


@pytest.mark.parametrize(
    "phrase",
    [
        "No, thank you",
        "No thanks",
        "Нет, спасибо",
        "Decline",
        "Reject all",
        "Cancel subscription",
        "2 items in cart",
    ],
)
def test_plain_refusal_and_cart_not_shaming(phrase):
    assert not classify(phrase)
