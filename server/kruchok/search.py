"""Public search only to fixed HTTPS endpoints. No arbitrary URL fetching."""
import html,re,time,threading
from collections import deque
import httpx
from .config import SEARCH_ENABLED
from html.parser import HTMLParser
class SearchUnavailable(RuntimeError):pass
_recent=deque()
_lock=threading.Lock()
def check_rate():
    with _lock:
        now=time.monotonic()
        while _recent and _recent[0]<now-60:_recent.popleft()
        if len(_recent)>=12:raise SearchUnavailable("Предел частоты поиска: повторите через минуту.")
        _recent.append(now)


class Strip(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.out=[]
    def handle_data(self,data):self.out.append(data)
def clean(value):
    p=Strip()
    try:p.feed(str(value or ""))
    except Exception:return str(value or "")[:1200]
    return re.sub(r"\s+"," ",html.unescape(" ".join(p.out))).strip()[:1200]
def source_type(url):
    from urllib.parse import urlparse
    host=urlparse(url).hostname or ""
    if host.endswith("wikipedia.org"):return "энциклопедия"
    if host.endswith(("doi.org","crossref.org")):return "научная публикация"
    return "публикация"
def wiki(client,q,language):
    base=f"https://{language}.wikipedia.org"
    resp=client.get(base+"/w/api.php",params={"action":"query","list":"search","srsearch":q,"srlimit":5,"format":"json","utf8":1});resp.raise_for_status()
    results=[]
    for a in resp.json().get("query",{}).get("search",[]):
        results.append({"title":clean(a.get("title")),"url":base+"/?curid="+str(int(a["pageid"])),"snippet":clean(a.get("snippet")),"author":"Участники Википедии","date":str(a.get("timestamp",""))[:10],"provider":"Wikipedia","source_type":"энциклопедическая справка (вторичный источник)"})
    return results
def crossref(client,q):
    resp=client.get("https://api.crossref.org/works",params={"query.bibliographic":q,"rows":5,"select":"DOI,title,author,published,abstract,URL,publisher"});resp.raise_for_status()
    out=[]
    for a in resp.json().get("message",{}).get("items",[]):
        doi=a.get("DOI","")
        if not doi.startswith("10."):continue
        dates=a.get("published",{}).get("date-parts",[[]])[0]
        names=[" ".join(filter(None,[n.get("given"),n.get("family")])) for n in a.get("author",[])[:4]]
        out.append({"title":clean((a.get("title") or ["Без заголовка"])[0]),"url":"https://doi.org/"+doi,"snippet":clean(a.get("abstract")) or "Аннотация не предоставлена поисковым API.","author":", ".join(names) or a.get("publisher") or "Не указан","date":"-".join(map(str,dates)),"provider":"Crossref","source_type":"библиографическая запись (проверьте оригинал)"})
    return out
def search(query,client=None):
    if not SEARCH_ENABLED:raise SearchUnavailable("Интернет-поиск отключён настройкой сервера.")
    # Query only, never URL, context, screenshot or cookies; caller has consented.
    q=" ".join(query.split())[:350]
    if not q:raise ValueError("Пустой запрос")
    language="ru" if re.search("[А-Яа-яЁё]",q) else "en"
    own=client is None
    if own:check_rate()
    try:
        client=client or httpx.Client(timeout=httpx.Timeout(6,connect=3),follow_redirects=False,headers={"User-Agent":"Kruchok-Research/1.0 (local educational project)"})
    except (ImportError,ValueError) as exc:
        raise SearchUnavailable("Проверьте настройки сетевого прокси.") from exc
    out=[];errors=[]
    try:
        for provider,fn in [("Wikipedia",lambda:wiki(client,q,language)),("Crossref",lambda:crossref(client,q))]:
            try:out+=fn()
            except (httpx.HTTPError,ValueError,TypeError,KeyError) as e:errors.append(provider)
        if len(errors)==2:raise SearchUnavailable("Оба поисковых сервиса временно недоступны.")
        seen=set();unique=[]
        for a in out:
            key=a["url"].lower()
            if key not in seen:unique.append(a);seen.add(key)
        return unique,errors
    finally:
        if own: client.close()
