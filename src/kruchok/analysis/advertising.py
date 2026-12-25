"""Detect testable advertising claim type and missing evidence requirements."""

import re


def review_advertising(claim):
    items = []

    def add(kind, pattern, question, requirements, method):
        statements = re.split(r"(?<=[.!?;])\s+|\n+", claim)
        for statement in statements:
            statement = statement.strip()
            for m in re.finditer(pattern, statement, re.I):
                sample = re.search(
                    r"(?:выборк\w*\s*(?:из|:)?\s*|sample of\s+)(\d+)|\b(\d+)\s*(?:участник\w*|испытуем\w*|participants?)",
                    statement,
                    re.I,
                )
                base = re.search(
                    r"(?:по сравнению с|чем у|относительно|compared (?:to|with)|than)\s+([^.;!?]{2,100})",
                    statement,
                    re.I,
                )
                items.append(
                    {
                        "kind": kind,
                        "statement": statement[:500],
                        "quote": m.group(),
                        "question": question,
                        "requirements": requirements,
                        "provided_hint": bool(re.search(method, statement, re.I)),
                        "sample_size": int(next(x for x in sample.groups() if x))
                        if sample
                        else None,
                        "comparison_basis": base.group(1).strip() if base else None,
                        "evidence_required": True,
                    }
                )
                if len(items) >= 12:
                    return

    add(
        "Числовое обещание",
        r"\d+(?:[.,]\d+)?\s*(?:%|процент\w*|раз\w*|дн\w*|час\w*|минут\w*|кг|доллар\w*|times|days?|hours?|minutes?)",
        "Как и на какой выборке измерялся результат?",
        "Нужны единица измерения, исходный уровень, период, размер выборки и методика.",
        r"методик\w*\s*[:—]|выборк\w*\s*(?:из|:)?\s*\d+|\d+\s*(?:участник\w*|испытуем\w*)|sample of\s+\d+|measured by\s+\w+",
    )
    add(
        "Сравнительное обещание",
        r"(?:сам[а-яё]*\s+(?:безопасн[а-яё]*|эффективн[а-яё]*|быстр[а-яё]*|деш[её]в[а-яё]*|лучш[а-яё]*)|лучш[а-яё]*|быстрее|дешевле|эффективнее|безопаснее|больше|меньше|safest|fastest|cheapest|best|faster|cheaper|better|more effective|safer)",
        "С чем и по какому критерию сравнивают?",
        "Нужен конкретный объект сравнения, критерий и одинаковые условия испытаний.",
        r"по сравнению с|чем у|относительно|compared (?:to|with)|than [\w-]+",
    )
    add(
        "Абсолютное обещание",
        r"100\s*%|гарантирован\w*|всегда|без рисков|без исключений|guaranteed|always|risk[- ]free",
        "Какие есть ограничения и исключения?",
        "Нужны условия гарантии, проверяемые оговорки и независимое подтверждение.",
        r"при услови|исключен|ограничен|subject to|except|terms",
    )
    if not items:
        items.append(
            {
                "kind": "Общее утверждение",
                "statement": claim[:500],
                "quote": claim[:300],
                "question": "Можно ли сформулировать измеряемый эффект?",
                "requirements": "Уточните объект, срок, измеримый показатель и источник; оценочные слова сами по себе не проверяются.",
                "provided_hint": False,
            }
        )
    return items[:12]
