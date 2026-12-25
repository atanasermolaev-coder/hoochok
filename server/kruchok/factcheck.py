"""Conservative source comparison: no inference of truth from popularity or snippets."""
from urllib.parse import urlparse
import re
from collections import Counter
from .search import search
from .advertising import review_advertising

# Explicit narrow factual criteria, paraphrased from the original studies.
CATALOG=[
 {"id":"mathur-patterns-count","title":"Dark Patterns at Scale (Mathur et al., 2019)","url":"https://webtransparency.cs.princeton.edu/dark-patterns/","author":"Arunesh Mathur et al.","date":"2019","provider":"Локальный проверенный справочник","source_type":"первичное исследование","snippet":"Авторы обнаружили 1818 экземпляров тёмных паттернов в исследованной выборке интернет-магазинов.","value":1818,"topic":r"mathur|матур|dark patterns at scale|princeton|принстон","metric":r"т[её]мн\w* паттерн\w*|dark patterns?","action":r"обнаруж|нашл|выяв|found|identified|detected"},
 {"id":"aalto-ui-count","title":"Understanding Visual Saliency in Mobile User Interfaces","url":"https://userinterfaces.aalto.fi/mobile-saliency/","author":"Luis A. Leiva et al.","date":"2020","provider":"Локальный проверенный справочник","source_type":"первичное исследование","snippet":"В эксперименте оценивались 193 мобильных интерфейса при участии 30 человек.","value":193,"topic":r"aalto|аалто|leiva|лейва|mobile saliency","metric":r"(?:мобильн\w* )?интерфейс\w*|mobile ui|screenshots?|экран\w*","action":r"оцен|изуч|исслед|анализ|включ|studied|evaluat|included"},
]
def domain(url):
    try:return (urlparse(url).hostname or "").lower().removeprefix("www.")
    except ValueError:return ""
def safe_url(url):
    try:
        p=urlparse(url)
        return p.scheme in ("https","http") and bool(p.hostname) and not p.username and not p.password
    except ValueError:return False
def catalog_check(claim):
    # Only a single unambiguous number (years are handled separately), no range,
    # negation, or alternate metric. Unknown scope => no claim of evidence.
    c=claim.lower()
    result=[];verdict="unverified"
    for r in CATALOG:
        if not (re.search(r["topic"],c) and re.search(r["metric"],c)):continue
        result.append({k:v for k,v in r.items() if k not in ("value","topic","metric","action","id")})
        if not re.search(r["action"],c):continue
        if re.search(r"\b(?:не|not|never|примерно|около|about|approximately|более|менее|more|less|процент\w*|percent|участник\w*|participants?|магазин\w*|shops?|sites?)\b",c) or "%" in c:continue
        year=int(r["date"])
        numbers=[int(n.replace(" ","").replace(",","").replace("\u202f","")) for n in re.findall(r"(?<![\w.])\d+(?:[ ,\u202f]\d{3})*(?![\w.])",c)]
        if any(1900<=n<=2100 and n!=year for n in numbers):continue
        values=[n for n in numbers if n!=year]
        if len(values)!=1:continue
        # require number adjacent to correct metric (or metric before number).
        metric=r["metric"];nstr=r"\d+(?:[ ,\u202f]\d{3})*"
        if not re.search(nstr+r"\s+(?:экземпляр\w* |случа\w* |instances? of |мобильн\w* )?"+metric,c) and not re.search(metric+r"\s*[:=]\s*"+nstr,c):continue
        verdict="supported" if values[0]==r["value"] else "contradicted"
        # A second clause goes beyond the verified numerical fact.
        if verdict=="supported" and re.search(r";|\s+(?:и также|а также|причём|and also|therefore|что доказывает)\s+",c):
            verdict="partially_supported"
        break
    return verdict,result
def normalize(text):
    return set(re.findall(r"\w{3,}",text.lower(),re.U))

STOP={"это","как","что","для","или","были","быть","при","the","and","for","are","was","with","that","from","has","have"}
def source_evidence(claim,source):
    """Rank the supplied snippet only; not full-document verification."""
    words=normalize(claim)-STOP
    material=normalize((source.get("title","")+" "+source.get("snippet","")))-STOP
    shared=sorted(words&material)
    coverage=len(shared)/max(1,len(words))
    claim_numbers=sorted(set(re.findall(r"\b\d+(?:[.,]\d+)?\b",claim)))
    source_numbers=sorted(set(re.findall(r"\b\d+(?:[.,]\d+)?\b",source.get("snippet",""))))
    match=set(claim_numbers)&set(source_numbers)
    return {"coverage":round(coverage,3),"shared_terms":shared[:12],
            "claim_numbers":claim_numbers,"source_numbers":source_numbers,
            "matching_numbers":sorted(match),
            "note":"Совпадение слов или чисел — только ориентир для чтения оригинала."}

def compare(sources):
    rows=[]
    for i,a in enumerate(sources):
        for j in range(i+1,len(sources)):
            b=sources[j];da,db=domain(a["url"]),domain(b["url"])
            ta,tb=normalize(a.get("snippet","")),normalize(b.get("snippet",""))
            shared=ta&tb;union=ta|tb;jaccard=len(shared)/len(union) if union else 0
            same_url=a["url"].split("#")[0].rstrip("/")==b["url"].split("#")[0].rstrip("/")
            same=bool(da and da==db)
            numbers=lambda s:sorted(set(re.findall(r"\b\d+(?:[.,]\d+)?\b",s)))
            na,nb=numbers(a.get("snippet","")),numbers(b.get("snippet",""))
            if same_url: relation="тот же материал"
            elif same:relation="один домен; независимость не установлена"
            elif jaccard>=.75 and len(shared)>=5:relation="возможная перепечатка/общий источник"
            elif na and nb and set(na)!=set(nb) and jaccard>=.25:relation="различаются числа; проверьте единицы, период и контекст"
            elif jaccard>=.25:relation="есть общая лексика; содержательное подтверждение не установлено"
            else:relation="недостаточно общего текста для сопоставления"
            rows.append({"a":i,"b":j,"relation":relation,"overlap":round(jaccard,3),"shared_terms":sorted(shared)[:12],"numbers_a":na,"numbers_b":nb,"quote_a":a.get("snippet",""),"quote_b":b.get("snippet","")})
    return rows

def check(claim,mode="verify",allow_search=False,sources=None,origin=None):
    src=[]
    for s in sources or []:
        if safe_url(s.get("url","")):
            src.append({"title":s.get("title","Материал")[:300],"url":s["url"],"snippet":s.get("snippet","")[:1600],"author":s.get("author","Не указан")[:160],"date":s.get("date","")[:30],"provider":"Материал пользователя","source_type":"не проверен автоматически"})
    verdict,local=catalog_check(claim)
    src=local+src;errors=[]
    if allow_search:
        remote,errors=search(claim);src+=remote
    seen=set();src=[a for a in src if a["url"] not in seen and not seen.add(a["url"])]
    for source in src:source["evidence"]=source_evidence(claim,source)
    if mode in ("search","compare"):verdict="unverified"
    msg={"partially_supported":"Число совпадает с опубликованным исследованием; дополнительная часть утверждения не подтверждена этой проверкой.","supported":"В узком формулированном утверждении число совпадает с опубликованным исследованием. Это не проверка всей публикации.",
         "contradicted":"Число в узкой формулировке расходится с указанным исследованием. Проверьте период, единицы и контекст.",
         "unverified":"Данных недостаточно для надёжного вывода. Поисковые сниппеты и совпадения слов не являются доказательством."}[verdict]
    origin=origin or {}
    origin_info={"url":origin.get("url") if safe_url(origin.get("url","")) else None,
                 "title":origin.get("title",""),"author":origin.get("author",""),"date":origin.get("date",""),
                 "note":"Метаданные исходной страницы переданы браузером или пользователем; их достоверность не установлена."}
    return {"claim":claim,"mode":mode,"verdict":verdict,"origin":origin_info,
            "advertising_review":review_advertising(claim) if mode=="advertising" else [],"explanation":msg,"sources":src[:15],"comparison":compare(src[:8]) if mode=="compare" else [],
            "search_used":allow_search,"provider_errors":errors,"warnings":["Интернет-поиск по умолчанию выключен для каждого запроса; источники проверяйте вручную.","Независимость источников и подлинность пользовательских выдержек не установлены."]}
