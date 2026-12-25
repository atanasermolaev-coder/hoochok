import re
GROUPS={
"purchase":{
 "renewal":("Автопродление",r"автоматическ\w* продлен\w*|автопродлен\w*|auto(?:matic(?:ally)?)?[- ]renew\w*"),
 "recurring":("Регулярные списания",r"(?:ежемесячн\w*|ежегодн\w*|кажд\w* (?:месяц|год|неделю)).{0,55}(?:спис|оплат|плат[её]ж|руб|₽)|(?:спис|оплат|плат[её]ж).{0,55}(?:ежемесячн|каждый месяц)|billed (?:monthly|annually|weekly)|recurring (?:payment|charge|billing)"),
 "extra":("Дополнительная плата",r"дополнительн\w* (?:плат\w*|сбор\w*|комисси\w*|услуг\w*)|платн\w* опци\w*|service fee|additional (?:fee|charge)|paid add[- ]on"),
 "trial":("Пробный период",r"пробн\w* период|бесплатн\w* период|free trial|trial period"),
 "refund":("Возврат",r"возврат\w* (?:средств|денег|товар\w*)|денежн\w* средств\w* не возвращ|без возврата|refund\w*|return policy"),
 "cancel":("Отмена",r"отмен\w* подпис\w*|отказ\w* от подпис\w*|расторжен\w*|cancel(?:lation)? (?:your |the )?subscription|terminate (?:the )?agreement"),
},
"privacy":{
 "data":("Собираемые данные",r"(?:собира|обрабатыва)\w* .{0,80}(?:данны\w*|информаци\w*|адрес\w*|номер\w*)|(?:collect|process) .{0,75}(?:data|information|address)"),
 "purpose":("Цели обработки",r"цел[яьи]\w* обработки|для (?:предоставления|улучшения|выполнения|аналитики)|(?:purpose|to provide|to improve|to operate)"),
 "sharing":("Передача третьим лицам",r"третьи\w* лиц\w*|переда\w* .{0,40}(?:партн[её]р\w*|данны\w*)|third[- ]part(?:y|ies)|share .{0,40}(?:partners|data)"),
 "retention":("Срок хранения",r"(?:храним|хранен\w*|хран\w*).{0,60}(?:дн\w*|месяц\w*|лет|год\w*|необходим\w*|срок\w*)|retain .{0,60}(?:days|months|years|necessary)|retention period"),
 "ads":("Реклама и профилирование",r"персонализированн\w* реклам\w*|таргетированн\w* реклам\w*|профилировани\w*|targeted advertising|profiling|personalized ads"),
 "delete":("Запрос на удаление",r"удал\w* (?:персональн\w* |личн\w* )?данны\w*|право на удаление|delete .{0,35}(?:data|information)|right to erasure"),
}}
def analyze_conditions(text,mode,fragments=None):
    if mode not in GROUPS:raise ValueError("Неизвестный режим")
    source=fragments if fragments is not None else [{"text":s.strip(),"ref":None} for s in re.split(r"\n+|(?<=[.!?;])\s+",text) if s.strip()]
    found=[]
    for code,(title,pat) in GROUPS[mode].items():
        hits=[]
        for frag in source:
            line=frag.get("text","")
            m=re.search(pat,line,re.I)
            if m:
                start=max(0,m.start()-100);end=min(len(line),m.end()+150)
                hits.append({"quote":line[start:end],"match":m.group(),"ref":frag.get("ref"),"url":frag.get("url")})
                if len(hits)>=8:break
        found.append({"code":code,"title":title,"found":bool(hits),"quotes":hits})
    return {"mode":mode,"categories":found,"found_count":sum(x["found"] for x in found),
            "note":"Извлечены признаки из доступного текста; отсутствие цитаты не доказывает отсутствия условия. Это не юридический аудит."}
