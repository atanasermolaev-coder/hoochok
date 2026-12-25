import re
from kruchok.domain.entities import PurchaseTerm, PurchaseResult, utc_now

GROUPS = {
    "purchase": {
        "renewal": (
            "Автопродление",
            r"автоматическ\w* продлен\w*|автопродлен\w*|auto(?:matic(?:ally)?)?[- ]renew\w*",
        ),
        "recurring": (
            "Регулярные списания",
            r"(?:ежемесячн\w*|ежегодн\w*|кажд\w* (?:месяц|год|неделю)).{0,55}(?:спис|оплат|плат[её]ж|руб|₽)|(?:спис|оплат|плат[её]ж).{0,55}(?:ежемесячн|каждый месяц)|(?:\d[\d\s.,]*\s*(?:руб(?:л[её]й|ля|ь)?\.?|₽|€|\$|тенге|₸|доллар\w*|евро))\s*(?:[/]|в\s+|за\s+)\s*(?:мес(?:яц\w*)?\.?|недел\w*|год\w*)|(?:[$€£]\s*\d[\d.,]*|\d[\d.,]*\s*(?:usd|eur|gbp))\s*(?:/|per\s+|a\s+|every\s+)\s*(?:month|year|week)\b|billed (?:monthly|annually|weekly)|recurring (?:payment|charge|billing)",
        ),
        "extra": (
            "Дополнительная плата",
            r"дополнительн\w* (?:плат\w*|сбор\w*|комисси\w*|услуг\w*)|платн\w* опци\w*|service fee|additional (?:fee|charge)|paid add[- ]on",
        ),
        "trial": (
            "Пробный период",
            r"пробн\w* период|бесплатн\w* период|free trial|trial period",
        ),
        "trial-convert": (
            "Платный период после пробного",
            r"(?:бесплатн\w* период|пробн\w* период|free trial|\d+\s+days? free).{0,110}(?:затем|далее|после|then|after).{0,75}(?:\d[\d.,]*\s*(?:₽|руб\w*|USD|EUR|€|\$)|[$€£]\s*\d|списан\w*|charged|billed)",
        ),
        "cancel-channel": (
            "Способ отмены вне интерфейса",
            r"(?:отмен\w* подпис\w*|отказ\w* от подпис\w*).{0,80}(?:по телефону|позвон|по электронной почте|обратиться в поддержку)|(?:cancel|cancellation).{0,45}(?:by phone|call us|contact support|by email)",
        ),
        "refund": (
            "Возврат",
            r"возврат\w* (?:средств|денег|товар\w*)|денежн\w* средств\w* не возвращ|без возврата|refund\w*|return policy",
        ),
        "cancel": (
            "Отмена",
            r"отмен\w* подпис\w*|отказ\w* от подпис\w*|расторжен\w*|cancel(?:lation)? (?:your |the )?subscription|terminate (?:the )?agreement",
        ),
    },
    "privacy": {
        "data": (
            "Собираемые данные",
            r"(?:собира|обрабатыва)\w* .{0,80}(?:данны\w*|информаци\w*|адрес\w*|номер\w*)|(?:collect|process) .{0,75}(?:data|information|address)",
        ),
        "purpose": (
            "Цели обработки",
            r"цел[яьи]\w* обработки|для (?:предоставления|улучшения|выполнения|аналитики)|(?:purpose|to provide|to improve|to operate)",
        ),
        "sharing": (
            "Передача третьим лицам",
            r"третьи\w* лиц\w*|переда\w* .{0,40}(?:партн[её]р\w*|данны\w*)|third[- ]part(?:y|ies)|share .{0,40}(?:partners|data)",
        ),
        "retention": (
            "Срок хранения",
            r"(?:храним|хранен\w*|хран\w*).{0,60}(?:дн\w*|месяц\w*|лет|год\w*|необходим\w*|срок\w*)|retain .{0,60}(?:days|months|years|necessary)|retention period",
        ),
        "ads": (
            "Реклама и профилирование",
            r"персонализированн\w* реклам\w*|таргетированн\w* реклам\w*|профилировани\w*|targeted advertising|profiling|personalized ads",
        ),
        "delete": (
            "Запрос на удаление",
            r"удал\w* (?:персональн\w* |личн\w* )?данны\w*|право на удаление|delete .{0,35}(?:data|information)|right to erasure",
        ),
    },
}


def analyze_conditions(text, mode, fragments=None):
    checked_at = utc_now()
    if mode not in GROUPS:
        raise ValueError("Неизвестный режим")
    source = (
        fragments
        if fragments is not None
        else [
            {"text": s.strip(), "ref": None}
            for s in re.split(r"\n+|(?<=[.!?;])\s+", text)
            if s.strip()
        ]
    )
    found = []
    for code, (title, pat) in GROUPS[mode].items():
        hits = []
        candidates = source
        if code == "trial-convert" and fragments is None:
            # Adjacent sentences only; avoid joining unrelated sections.
            candidates = source + [
                {"text": a["text"] + " " + b["text"], "ref": None}
                for a, b in zip(source, source[1:])
                if len(a["text"]) + len(b["text"]) <= 380
            ]
        for frag in candidates:
            line = frag.get("text", "")
            m = re.search(pat, line, re.I)
            if m:
                start = max(0, m.start() - 100)
                end = min(len(line), m.end() + 150)
                prefix = line[max(0, m.start() - 45) : m.start()]
                negated = bool(
                    re.search(
                        r"(?:\bне\s+(?:будет\s+|осуществляется\s+)?|\bбез\s+|\bnot\s+|\bno\s+|\bnever\s+)$",
                        prefix,
                        re.I,
                    )
                )
                quote = line[start:end]
                # Extract explicit price/currency/period without assuming a contract term.
                amount = re.search(
                    r"(?:(\d[\d\s.,]*?)\s*(₽|руб(?:л[её]й|ля|ь)?\.?|₸|тенге|USD|EUR|€|\$)|([$€£])\s*(\d[\d.,]*))",
                    quote,
                    re.I,
                )
                period = re.search(
                    r"(?:(?:в|каждый|per)\s+|/)(?:мес(?:яц\w*)?\.?|год\w*|недел\w*|month|year|week)\b|ежемесячн\w*|ежегодн\w*|monthly|annually|weekly",
                    quote,
                    re.I,
                )
                if any(h["quote"] == quote for h in hits):
                    continue
                hits.append(
                    {
                        "quote": quote,
                        "match": m.group(),
                        "ref": frag.get("ref"),
                        "url": frag.get("url"),
                        "qualifier": "possible_negation" if negated else "mentioned",
                        "amount_text": amount.group() if amount else None,
                        "period_text": period.group() if period else None,
                    }
                )
                if len(hits) >= 8:
                    break
        found.append(
            {"code": code, "title": title, "found": bool(hits), "quotes": hits}
        )
    terms = [
        PurchaseTerm(item["code"], q["quote"], q.get("ref") or q.get("url"), None)
        for item in found
        for q in item["quotes"]
    ]
    domain = (
        PurchaseResult(
            checked_at=checked_at,
            completed_at=utc_now(),
            page_url=None,
            options_read=None,
            terms=terms,
        ).to_dict()
        if mode == "purchase"
        else {
            "checkedAt": checked_at,
            "completedAt": utc_now(),
            "summary": "Анализ доступного текста политики",
        }
    )
    return {
        **domain,
        "mode": mode,
        "categories": found,
        "found_count": sum(x["found"] for x in found),
        "note": "Извлечены признаки из доступного текста; отсутствие цитаты не доказывает отсутствия условия. Это не юридический аудит.",
    }
