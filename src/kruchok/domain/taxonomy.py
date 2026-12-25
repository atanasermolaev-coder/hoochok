"""Interpretable signals; names in PR1."""

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Technique:
    code: str
    name: str
    explanation: str
    advice: str
    patterns: tuple[str, ...]


TAXONOMY = (
    Technique(
        "K1",
        "Страх и угроза",
        "Формулировка апеллирует к страху или описывает катастрофическое последствие.",
        "Отделите угрозу от фактов: насколько вероятно последствие, есть ли независимые данные?",
        (
            r"если .{0,70}(?:потеряете всё|лишитесь всего|будет поздно|вас ждёт катастрофа)",
            r"(?:страшные|ужасные|катастрофические) последствия",
            r"не сдела(?:ете|ешь).{0,60}(?:потеряете|пожалеете|погибнете)",
            r"you (?:will|could) lose everything",
            r"before it is too late",
            r"devastating consequences",
            r"жизнь под угрозой",
        ),
    ),
    Technique(
        "K2",
        "Эмоциональная лексика",
        "Сильные оценки или абсолютные эпитеты могут усиливать эмоциональное восприятие.",
        "Поищите конкретные характеристики вместо оценочной лексики.",
        (
            r"(?:невероятн|шокирующ|скандальн|сенсационн|чудовищн|потрясающ|безумн|революционн)\w*",
            r"самый лучший",
            r"100\s*%\s*(?:гарантированн|эффект|результат)",
            r"absolutely (?:amazing|incredible|shocking)",
            r"unbelievable|mind[- ]blowing|miraculous",
            r"гениальн\w* открытие",
        ),
    ),
    Technique(
        "K3",
        "Навешивание ярлыков",
        "Вместо аргумента оценивается личность или группа.",
        "Проверяйте аргумент отдельно от оценки его автора.",
        (
            r"только (?:дураки|идиоты|неудачники|глупцы)",
            r"все (?:дураки|идиоты|предатели)",
            r"(?:ты|вы) (?:просто )?(?:дурак|идиот|неудачник)",
            r"only (?:idiots|fools|losers)",
            r"anyone who disagrees is (?:stupid|an idiot)",
            r"враги народа",
        ),
    ),
    Technique(
        "K4",
        "Ложная дилемма",
        "Утверждение сводит выбор к двум вариантам; другие могут существовать.",
        "Поищите дополнительные альтернативы и условия.",
        (
            r"(?:либо|или) .{2,65}(?:либо|или) .{2,70}(?:третьего не дано|другого нет|останетесь ни с чем)",
            r"третьего не дано",
            r"(?:только два|всего два) варианта",
            r"either .{2,70} or .{2,80}(?:no other|nothing|fail)",
            r"there is no other choice",
            r"выбор только один",
        ),
    ),
    Technique(
        "K5",
        "Кликбейт",
        "Заголовок создаёт информационный пробел, скрывая содержание ради клика.",
        "Оцените источник и материал, не только заманчивый заголовок.",
        (
            r"вы не поверите",
            r"вот что случилось",
            r"никто не ожидал",
            r"секрет.{0,30}(?:скрывают|не расскажут)",
            r"что произошло дальше",
            r"you won.t believe",
            r"what happened next",
            r"this one weird trick",
            r"they don.t want you to know",
        ),
    ),
    Technique(
        "K6",
        "Давящая срочность",
        "Фраза побуждает действовать немедленно или указывает на ограниченное время.",
        "Уточните реальный срок акции. По снимку нельзя определить, настоящий ли таймер.",
        (
            r"осталось\s*\d+\s*(?:секунд\w*|минут\w*|час\w*)",
            r"(?:только|лишь) сегодня",
            r"до конца акции",
            r"успейте? (?:купить|заказать|сейчас)",
            r"(?:купите|закажите) (?:прямо )?сейчас",
            r"последний шанс",
            r"\b\d{1,2}:\d{2}:\d{2}\b",
            r"(?:offer ends|limited time|today only|act now|last chance)",
            r"\d+\s*(?:minutes?|hours?|seconds?) left",
            r"(?:offer|sale|deal|discount) (?:ends|expires)",
            r"(?:reserved|held) for .{0,30}\d+\s*(?:minutes?|mins?|hours?|seconds?)",
            r"order within\s+\d+",
            r"(?:time left|time remaining|ends in|expires in)\s*[:\d]",
            r"\b\d+\s*(?:mins?|hrs?|secs?|days?)\s*(?:left|remaining)\b",
        ),
    ),
    Technique(
        "K7",
        "Дефицит и социальное давление",
        "Ограниченный остаток или популярность используются как довод в пользу действия.",
        "Проверьте наличие и собственную потребность; популярность не равна ценности.",
        (
            r"остал(?:ось|ась)\s*(?:всего\s*)?(?:\d+|последн\w*)\s*(?:шт\w*|мест\w*|единиц\w*|товар\w*)",
            r"последн\w*\s+(?:штук\w*|товар\w*|мест\w*)",
            r"(?:уже\s+купили|сейчас смотрят)\s*\d[\d\s]*",
            r"\d[\d\s]*\s*человек\s*(?:купили|смотрят)",
            r"only\s+\d+\s+(?:items?|rooms?|seats?)\s+left",
            r"\d[\d,]*\s+people\s+(?:bought|are viewing)",
            r"selling fast|almost sold out",
            r"only\s+\d+\s*(?:left|in stock|available)",
            r"\b\d+\s*(?:items? |pieces? |units? )?left(?: in stock)?\b",
            r"low stock|limited stock|last one|high demand|hurry.{0,25}stock",
            r"(?:someone|\d+ people|a customer).{0,75}(?:purchased|bought|ordered)",
            r"(?:purchased|bought|ordered) .{0,50}(?:minutes?|hours?|days?) ago",
            r"\d+\s+(?:items? )?(?:sold|purchased|bought)\b",
            r"\d+\s+people\s+(?:viewing|looking|watching|have purchased)",
        ),
    ),
    Technique(
        "K8",
        "Стыдящий отказ",
        "Отказ оформлен как признание неразумности, плохого качества или нежелания выгоды.",
        "Отказ от предложения — нормальное решение, не оценка личности.",
        (
            r"нет[,!]?\s*(?:спасибо[,!]?\s*)?я\s+не\s+хочу\s+(?:экономить|выгод\w*|здоров\w*|успех\w*|счаст\w*)",
            r"нет[,!]?\s*мне\s+не\s+нужн\w*\s+(?:экономия|выгод\w*|помощь)",
            r"я\s+предпочитаю\s+переплачивать",
            r"no[,!]?\s*(?:thanks[,!]?\s*)?i\s+(?:don.t want to save|prefer paying more|hate saving)",
            r"отказываюсь от выгоды",
            r"no[,! ]*thanks.{0,35}(?:(?:pay|paying|spend|spending) (?:the )?full price|pay more|feel lucky|hate saving|don.t want (?:a |the )?(?:discount|deal|free|savings))",
            r"i(?:.d| would) rather (?:pay|spend) (?:more|full price)",
            r"i (?:like|prefer) (?:paying|to pay) (?:the )?(?:full price|more)",
            r"no thanks.{0,35}don.t like (?:saving|discounts|free)",
        ),
    ),
)


def taxonomy_json():
    return [
        {
            "code": t.code,
            "name": t.name,
            "explanation": t.explanation,
            "advice": t.advice,
        }
        for t in TAXONOMY
    ]


def rule_matches(text):
    # Return original indices; no HTML interpretation.
    matches = {}
    for t in TAXONOMY:
        spans = []
        for pattern in t.patterns:
            spans.extend(
                (m.start(), m.end(), m.group())
                for m in re.finditer(pattern, text, re.I)
            )
        unique = []
        for candidate in sorted(set(spans), key=lambda x: (x[0], -(x[1] - x[0]))):
            if not any(candidate[0] < e and candidate[1] > s for s, e, _ in unique):
                unique.append(candidate)
        unique.sort()
        if unique:
            matches[t.code] = [{"start": s, "end": e, "text": v} for s, e, v in unique]
    return matches
