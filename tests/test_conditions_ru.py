"""Условия и угрозы такими словами, какими их пишут в настоящих договорах и письмах."""

import pytest
from PIL import Image, ImageDraw, ImageFont

from kruchok.adapters.ocr import colour_bars, merge_lines
from kruchok.analysis.conditions import analyze_conditions
from kruchok.domain.entities import OcrLine
from kruchok.domain.taxonomy import rule_matches

TERMS = (
    "1. Пробный период составляет 14 дней. По его окончании подписка продлевается автоматически, "
    "и с карты ежемесячно списывается 599 рублей. 2. Отменить подписку можно только по телефону горячей линии. "
    "3. Средства за неиспользованный период не возвращаются. 4. За выставление счёта взимается комиссия 49 рублей. "
    "5. Товар можно взять в рассрочку на год."
)
POLICY = (
    "Оператор вправе передавать ваши персональные данные партнёрам в рекламных целях. "
    "Срок хранения сведений не ограничен. Мы собираем номер телефона, адрес и геолокацию. "
    "Чтобы удалить свои данные, отзовите согласие. Нажимая кнопку, вы соглашаетесь на обработку персональных данных."
)


def found(text, mode):
    return {c["code"] for c in analyze_conditions(text, mode)["categories"] if c["found"]}


def test_every_purchase_condition_is_found():
    assert found(TERMS, "purchase") == {
        "renewal", "recurring", "extra", "trial", "trial-convert", "cancel-channel", "refund", "cancel", "credit",
    }


def test_every_privacy_condition_is_found():
    assert found(POLICY, "privacy") == {"consent", "data", "purpose", "sharing", "retention", "ads", "delete"}


@pytest.mark.parametrize(
    "text",
    ["Гарантия 12 месяцев.", "Доставка завтра с 10 до 14.", "Лампа светит восемь часов.", "Стоимость 500 рублей."],
)
def test_ordinary_shop_text_is_not_a_condition(text):
    assert found(text, "purchase") == set()


@pytest.mark.parametrize(
    "text",
    [
        "От 24 ₽ в мес", "от 1 250 ₽/мес", "от 24 Р в мес", "4 платежа по 72 ₽", "Всего 10 рублей в день",
        "250 ₽ × 4 платежа", "72 ₽ сейчас, остальное потом", "Дешевле чашки кофе", "from $5 a month",
        "4 interest-free payments of $12.50",
    ],
)
def test_split_price_is_a_trick(text):
    assert "K9" in rule_matches(text)


@pytest.mark.parametrize(
    "text",
    [
        "Подписка стоит 499 ₽ в месяц", "Рассрочка на 12 месяцев без переплаты", "Доставка от 99 ₽",
        "Зарплата от 60 000 ₽ в месяц", "Квартиры от 35 000 ₽ в месяц", "Аренда от 1 500 ₽ в сутки",
        "2 × 500 ₽", "от 18 лет", "Скидка от 10% в день рождения", "Цена 288 ₽, можно платить частями",
    ],
)
def test_ordinary_price_is_not_a_trick(text):
    assert rule_matches(text) == {}


@pytest.mark.parametrize(
    "text,code",
    [
        ("Ваш аккаунт будет заблокирован через 24 часа", "K1"),
        ("Бонусы сгорят в полночь", "K6"),
        ("4 дня до конца", "K6"),
        ("77 ед осталось", "K7"),
        ("Поторопитесь, скидка скоро исчезнет", "K6"),
        ("Нас уже выбрали: уже 12 000 клиентов", "K7"),
        ("Все умные люди уже перешли на новый тариф", "K7"),
    ],
)
def test_real_pressure_phrases(text, code):
    assert code in rule_matches(text)


@pytest.mark.parametrize(
    "text",
    [
        "Как заблокировать карту в приложении",
        "Данные будут удалены по вашему запросу",
        "Заказ будет доставлен завтра",
        "Предложение о работе",
        "Счёт будет выставлен в понедельник",
    ],
)
def test_ordinary_phrases_are_not_tricks(text):
    assert rule_matches(text) == {}


def test_white_text_on_a_red_bar_becomes_readable():
    image = Image.new("RGB", (600, 200), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 40, 600, 80), fill=(232, 73, 43))
    draw.text((40, 50), "SALE TODAY", fill="white", font=ImageFont.load_default(18))
    sheet = colour_bars(image)
    assert sheet is not None and sheet.size == image.size
    assert sheet.getpixel((300, 45)) > 230 and min(sheet.crop((40, 45, 200, 78)).tobytes()) < 60
    assert colour_bars(Image.new("RGB", (600, 200), "white")) is None


def test_second_pass_adds_lines_and_does_not_repeat_them():
    line = lambda text, box, confidence: OcrLine(text, box, confidence, ("1", "1"))
    first = [line("Абажур", (0, 0, 90, 20), 90), line("ToIbKo", (0, 40, 200, 60), 30)]
    extra = [line("Только сегодня", (0, 40, 200, 60), 88), line("Абажур", (0, 0, 90, 20), 70)]
    assert [k.text for k in merge_lines(first, extra)] == ["Абажур", "Только сегодня"]
