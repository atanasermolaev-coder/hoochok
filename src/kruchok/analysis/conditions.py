import re
from kruchok.domain.entities import PurchaseTerm, PurchaseResult, utc_now

GROUPS = {
    "purchase": {
        "renewal": (
            "Автопродление",
            r"автоматическ\w*\s+(?:\w+\s+){0,2}(?:продл|пролонг|возобновл)\w*|(?:продл|пролонг|возобновл)\w*\s+(?:\w+\s+){0,3}автоматическ\w*|автопродлен\w*|auto(?:matic(?:ally)?)?[- ]renew\w*",
        ),
        "recurring": (
            "Регулярные списания",
            r"(?:ежемесячн\w*|ежегодн\w*|кажд\w* (?:месяц|год|неделю)).{0,55}(?:спис|оплат|плат[её]ж|руб|₽)|(?:спис|оплат|плат[её]ж).{0,55}(?:ежемесячн|каждый месяц)|(?:\d[\d\s.,]*\s*(?:руб(?:л[её]й|ля|ь)?\.?|₽|€|\$|тенге|₸|доллар\w*|евро))\s*(?:[/]|в\s+|за\s+)\s*(?:мес(?:яц\w*)?\.?|недел\w*|год\w*)|(?:[$€£]\s*\d[\d.,]*|\d[\d.,]*\s*(?:usd|eur|gbp))\s*(?:/|per\s+|a\s+|every\s+)\s*(?:month|year|week)\b|billed (?:monthly|annually|weekly)|recurring (?:payment|charge|billing)",
        ),
        "extra": (
            "Дополнительная плата",
            r"дополнительн\w* (?:плат\w*|сбор\w*|комисси\w*|услуг\w*)|платн\w* опци\w*|(?:взима|удержива|начисля)\w*.{0,40}(?:плат\w*|комисси\w*|сбор\w*)|(?:комисси\w*|сбор\w*).{0,40}(?:взима|удержива|начисля|составля)\w*|(?:сервисн|агентск)\w* сбор\w*|за (?:отдельную|дополнительную) плату|оплачива\w* отдельно|service fee|additional (?:fee|charge)|paid add[- ]on",
        ),
        "trial": (
            "Пробный период",
            r"(?:пробн|тестов|бесплатн|ознакомительн)\w* период\w*|перв\w* \d+ (?:дн|недел|месяц)\w* бесплатно|\d+ (?:дн|недел|месяц)\w* бесплатно|free trial|trial period",
        ),
        "trial-convert": (
            "После пробного придётся платить",
            r"(?:(?:бесплатн|пробн|тестов|ознакомительн)\w* период|\d+ (?:дн|недел|месяц)\w* бесплатно|free trial|\d+\s+days? free).{0,110}(?:затем|далее|после|потом|окончани\w*|истечени\w*|then|after).{0,90}(?:\d[\d.,]*\s*(?:₽|руб\w*|USD|EUR|€|\$)|[$€£]\s*\d|списан\w*|списыва\w*|оплат\w*|charged|billed)",
        ),
        "cancel-channel": (
            "Отменить можно не на сайте",
            r"(?:(?:отмен|отключ|прекрат)\w* подпис\w*|отказ\w* от подпис\w*|подпис\w* .{0,30}(?:отмен|отключ)\w*).{0,80}(?:по телефону|позвон|по электронной почте|обратиться в поддержку|в офисе|при личном|письменн\w* заявлени\w*|заказн\w* письм\w*)|(?:cancel|cancellation).{0,45}(?:by phone|call us|contact support|by email)",
        ),
        "refund": (
            "Возврат денег",
            r"возврат\w* (?:\w+\s+)?(?:средств|денег|товар\w*|оплат\w*|стоимост\w*)|(?:средств|деньги|оплата|стоимость|сумм|плат[аы]).{0,60}(?:возвраща|верн)\w*|(?:возвраща|верн)\w*.{0,40}(?:средств|деньги|оплат|стоимост|сумм)\w*|не подлеж\w* возврату|без возврата|refund\w*|return policy",
        ),
        "cancel": (
            "Отмена подписки",
            r"(?:отмен|отключ|прекрат)\w* подпис\w*|подпис\w* .{0,30}(?:отмен|отключ)\w*|отказ\w* от подпис\w*|расторжен\w*|расторг\w*|cancel(?:lation)? (?:your |the )?subscription|terminate (?:the )?agreement",
        ),
        "credit": (
            "Рассрочка или кредит",
            r"рассрочк\w*|\bв\s+кредит\b|кредит\w*\s+(?:от|на|под)\s+\d|оплат\w*\s+(?:частями|долями)|плат\w*\s+(?:частями|долями)|(?:яндекс|в|через)\s+сплит\b|частями\s*[×xх]\s*\d|льготн\w*\s+период|\binstal?lments?\b|buy now,? pay later",
        ),
    },
    "privacy": {
        "consent": (
            "Что считают согласием",
            r"(?:нажима|продолжа|оформля|регистрир|остава|отправля|использ|вход)\w*.{0,110}соглаша\w*|соглаша\w*\s+(?:на|с)\s+(?:\w+\s+){0,4}(?:обработк|политик|передач|cookie|куки)\w*|(?:да(?:ю|ё|е)\w*|выража\w*|подтвержда\w*)\s+(?:\w+\s+){0,2}согласи\w*|соглас(?:ен|на|ны|ие)\s+(?:на|с)\s+(?:\w+\s+){0,3}(?:обработк|политик|передач)\w*|by (?:clicking|continuing|using|signing).{0,90}agree",
        ),
        "data": (
            "Какие данные собирают",
            r"(?:собира|обрабатыва|запрашива|получа)\w* .{0,80}(?:данны|информаци|сведени|адрес|номер|телефон|геолокац|местоположен)\w*|(?:collect|process) .{0,75}(?:data|information|address)",
        ),
        "purpose": (
            "Зачем собирают",
            r"цел[яьи]\w* обработки|в (?:\w+\s+){0,2}целях|с целью|для (?:предоставления|улучшения|выполнения|аналитики|рекламы|маркетинга)|чтобы (?:улучш|показыв|предлаг|предостав)\w*|(?:purpose|to provide|to improve|to operate)",
        ),
        "sharing": (
            "Кому передают",
            r"третьи\w* лиц\w*|(?:переда|раскрыва|предоставля)\w* .{0,60}(?:партн[её]р\w*|компани\w*|данны\w*)|third[- ]part(?:y|ies)|share .{0,40}(?:partners|data)",
        ),
        "retention": (
            "Сколько хранят",
            r"хран\w*.{0,60}(?:дн\w*|месяц\w*|\bлет\b|год\w*|необходим\w*|срок\w*|бессрочно|не огранич\w*)|срок\w* хранен\w*|retain .{0,60}(?:days|months|years|necessary)|retention period",
        ),
        "ads": (
            "Реклама по вашим данным",
            r"персонализированн\w* реклам\w*|таргетированн\w* реклам\w*|рекламн\w* (?:цел|рассыл|сообщен|предложен)\w*|показыва\w* .{0,20}реклам\w*|маркетингов\w*|профилировани\w*|targeted advertising|profiling|personalized ads",
        ),
        "delete": (
            "Как удалить данные",
            r"удал\w* .{0,30}данны\w*|(?:отозва|отзыв)\w* .{0,20}согласи\w*|право на удаление|delete .{0,35}(?:data|information)|right to erasure",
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
        "note": "Крючок ищет по словам. Если пункт не нашёлся, он всё равно может быть в договоре. Юриста это не заменит.",
    }
