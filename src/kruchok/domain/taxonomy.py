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
        "Говорят, что будет плохо, но не говорят, откуда это известно.",
        "Настоящее предупреждение называет срок, сумму или источник. Поищите их в тексте.",
        (
            r"если .{0,70}(?:потеряете всё|лишитесь всего|будет поздно|вас ждёт катастрофа)",
            r"(?:страшные|ужасные|катастрофические) последствия",
            r"не сдела(?:ете|ешь).{0,60}(?:потеряете|пожалеете|погибнете)",
            r"you (?:will|could) lose everything",
            r"before it is too late",
            r"devastating consequences",
            r"жизнь под угрозой",
            r"(?:аккаунт|уч[её]тн\w* запис\w*|профиль|карта|сч[её]т|доступ|номер|подписка)\s+(?:\w+\s+){0,2}будет\s+(?:\w+\s+)?(?:заблокирован\w*|удал[её]н\w*|приостановлен\w*|отключ[её]н\w*|аннулирован\w*|закрыт\w*)",
        ),
    ),
    Technique(
        "K2",
        "Эмоциональная лексика",
        "Много восторга и ничего конкретного.",
        "Поищите рядом цифры: размеры, состав, результаты проверки.",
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
        "Вместо доводов ругают тех, кто думает иначе.",
        "По существу здесь ничего не сказано. Поищите, чем это подтверждают.",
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
        "Говорят, что вариантов всего два.",
        "Обычно можно отложить решение, поискать в другом месте или отказаться.",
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
        "Заголовок обещает что-то удивительное и не говорит, о чём речь.",
        "Если новость важная, её суть обычно видна прямо в заголовке.",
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
        "Делают вид, что времени почти нет.",
        "Поищите точную дату. Обновите страницу: если таймер начался заново, срок ненастоящий.",
        (
            r"осталось\s*\d+\s*(?:секунд\w*|минут\w*|час\w*)",
            r"(?:только|лишь) сегодня",
            r"до (?:конца|окончания|завершения) (?:акции|распродажи|скидок)",
            r"(?<![\d.,])\d+\s*(?:дн\w*|день|час\w*|мин\w*)\.?\s+до\s+(?:конца|окончания|завершения)",
            r"успейте? (?:купить|заказать|сейчас)",
            r"(?:купите|закажите) (?:прямо )?сейчас",
            r"последний шанс",
            r"не упустите?",
            r"(?:торопитесь|поспешите|поторопитесь|спешите)",
            r"(?:скидк|бонус|балл|купон|промокод|предложени)\w*\s+(?:\w+\s+){0,2}(?:сгор(?:ит|ят|ают)|пропад[её]т|исчезн\w*)",
            # Обычная дата со временем («26.12.2026 08:29:27») таймером не считается.
            r"\b(?<!\d[-./]\d\d[ T])(?<!\d[-./]\d{4} )(?<!\d[-./]\d{4}, )\d{1,2}:\d{2}:\d{2}\b",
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
        "Говорят, что товар вот-вот раскупят или что его берут все.",
        "Проверить это число нельзя. Подумайте, нужна ли вам вещь сама по себе.",
        (
            r"остал(?:ось|ась)\s*(?:всего\s*)?(?:\d+|последн\w*)\s*(?:шт\w*|мест\w*|единиц\w*|товар\w*)",
            r"(?<![\d.,])\d[\d\s]*(?:ед|шт|штук\w*|единиц\w*|товар\w*|мест\w*)\.?\s+остал(?:ось|ась|ись)",
            r"уже\s+\d[\d\s]*\s*(?:человек|покупател\w*|клиент\w*)",
            r"все\s+(?:\w+\s+){0,2}уже\s+(?:перешли|выбрали|купили|заказали|подписались)",
            r"(?:быстро|почти)\s+(?:раскупают|раскупили|разобрали|разбирают|заканчивается)",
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
        "Отказ написан так, чтобы вам стало неловко.",
        "Отказаться нормально. Нажимайте спокойно.",
        (
            r"нет[,!]?\s*(?:спасибо[,!]?\s*)?я\s+не\s+хочу\s+(?:экономить|выгод\w*|здоров\w*|успех\w*|счаст\w*)",
            r"нет[,!]?\s*мне\s+не\s+нужн\w*\s+(?:экономия|выгод\w*|помощь)",
            r"я\s+(?:люблю|предпочитаю)\s+(?:переплачивать|платить\s+больше)",
            r"no[,!]?\s*(?:thanks[,!]?\s*)?i\s+(?:don.t want to save|prefer paying more|hate saving)",
            r"отказываюсь от выгоды",
            r"no[,! ]*thanks.{0,35}(?:(?:pay|paying|spend|spending) (?:the )?full price|pay more|feel lucky|hate saving|don.t want (?:a |the )?(?:discount|deal|free|savings))",
            r"i(?:.d| would) rather (?:pay|spend) (?:more|full price)",
            r"i (?:like|prefer) (?:paying|to pay) (?:the )?(?:full price|more)",
            r"no thanks.{0,35}don.t like (?:saving|discounts|free)",
        ),
    ),
)

# Уловки, которых не было в обучающих данных. Модель M1 знает только K1–K8, поэтому эти находят одни правила.
MONEY = r"(?:₽|руб(?:\.|л\w*)?|[рp]\.?|₸|тенге|֏|драм\w*|\$|€)"
# До четырёх знаков: «от 60 000 ₽ в месяц» пишут про зарплату и аренду.
SMALL = r"(?:\d{1,4}|\d[\s.]\d{3})(?:[.,]\d{1,2})?"
RULES_ONLY = (
    Technique(
        "K9",
        "Дробление цены",
        "Показывают маленький платёж, чтобы цена казалась меньше.",
        "Умножьте его на число платежей и сравните с полной ценой.",
        (
            rf"\b[оo][тt]\s+{SMALL}\s*{MONEY}?\s*(?:в|/|за)\s*мес\w*",
            rf"\b(?:всего(?:\s+(?:за|по))?|лишь|только)\s+{SMALL}\s*{MONEY}\s*(?:в|/|за|каждый)\s*(?:мес\w*|недел\w*|день|сутки)",
            rf"\b\d{{1,2}}\s*(?:плат[её]ж\w*|част\w*|взнос\w*)\s+по\s+{SMALL}\s*{MONEY}",
            rf"\b{SMALL}\s*{MONEY}\s*[×xх]\s*\d{{1,2}}\s*(?:мес\w*|плат\w*|част\w*|недел\w*)",
            rf"\b{SMALL}\s*{MONEY}\s+(?:сейчас|сегодня)[\s,]+(?:а\s+)?(?:остальн\w*|остаток)\s+(?:потом|позже)",
            r"(?:дешевле|меньше)\s+(?:чашки|стакана)\s+кофе|меньше,?\s+чем\s+(?:чашка|стакан)\s+кофе|(?:по\s+цене|за\s+цену)\s+(?:одной\s+)?чашки\s+кофе",
            r"(?:from|only|just|as low as)\s+[$€£]?\s*\d[\d.,]*\s*(?:usd|eur|\$|€|£)?\s*(?:/|per\s+|a\s+)\s*(?:mo(?:nth)?|week|day)\b",
            r"\b\d{1,2}\s+(?:interest[- ]free\s+)?(?:payments|instal?lments)\s+of\s+[$€£]?\s*\d",
        ),
    ),
)
ALL = TAXONOMY + RULES_ONLY


def taxonomy_json():
    return [
        {
            "code": t.code,
            "name": t.name,
            "explanation": t.explanation,
            "advice": t.advice,
        }
        for t in ALL
    ]


def rule_matches(text):
    # Return original indices; no HTML interpretation.
    matches = {}
    for t in ALL:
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
