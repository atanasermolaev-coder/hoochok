"""Detect testable advertising claim type and missing evidence requirements."""
import re
def review_advertising(claim):
    items=[]
    def add(kind,pattern,question,requirements,method):
        for m in re.finditer(pattern,claim,re.I):
            items.append({"kind":kind,"quote":m.group(),"question":question,"requirements":requirements,"provided_hint":bool(re.search(method,claim,re.I))})
            if len(items)>=12:break
    add("Числовое обещание",r"\d+(?:[.,]\d+)?\s*(?:%|процент\w*|раз\w*|дн\w*|час\w*|минут\w*|кг|доллар\w*|times|days?|hours?|minutes?)","Как и на какой выборке измерялся результат?","Нужны единица измерения, исходный уровень, период, размер выборки и методика.",r"методик|выборк|исследован|при услови|compared with|sample of|measured by")
    add("Сравнительное обещание",r"(?:лучше|быстрее|дешевле|эффективнее|безопаснее|больше|меньше|best|faster|cheaper|better|more effective|safer)","С чем и по какому критерию сравнивают?","Нужен конкретный объект сравнения, критерий и одинаковые условия испытаний.",r"по сравнению с|чем у|относительно|compared (?:to|with)|than [\w-]+")
    add("Абсолютное обещание",r"100\s*%|гарантирован\w*|всегда|без рисков|без исключений|guaranteed|always|risk[- ]free","Какие есть ограничения и исключения?","Нужны условия гарантии, проверяемые оговорки и независимое подтверждение.",r"при услови|исключен|ограничен|subject to|except|terms")
    if not items:
        items.append({"kind":"Общее утверждение","quote":claim[:300],"question":"Можно ли сформулировать измеряемый эффект?","requirements":"Уточните объект, срок, измеримый показатель и источник; оценочные слова сами по себе не проверяются.","provided_hint":False})
    return items[:12]
