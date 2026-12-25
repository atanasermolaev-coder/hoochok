"""Actual Chromium UI tests; optional extension native mode or adapter fallback."""
import os,sys,json,subprocess,time,tempfile,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"docs"/"screenshots";OUT.mkdir(exist_ok=True,parents=True)
BASE="http://127.0.0.1:8000"
CHROME=os.getenv("KRUCHOK_CHROME") or shutil.which("chromium")
ARGS=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--single-process","--no-zygote"]
def web(p):
 b=p.chromium.launch(executable_path=CHROME,headless=True,args=ARGS)
 page=b.new_page(viewport={"width":1440,"height":1000});errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
 page.goto(BASE);expect(page.get_by_role("heading",name="Что притягивает внимание?")).to_be_visible()
 page.get_by_role("button",name="Пример с давлением").click()
 page.get_by_role("button",name="Анализировать скриншот").click()
 expect(page.get_by_text("Карта и рамки")).to_be_visible(timeout=30000)
 expect(page.locator(".score").first).not_to_contain_text("—")
 assert page.locator("canvas").evaluate("(el)=>el.width")>0
 page.get_by_role("checkbox",name="Карта").uncheck();page.get_by_role("checkbox",name="Карта").check()
 expect(page.get_by_text("Три ведущих сигнала")).to_be_visible()
 page.screenshot(path=str(OUT/"01-screenshot-analysis.png"),full_page=True)
 print("PASS web OCR, heatmap toggles, blocks, index")
 page.get_by_role("button",name="Сохранить текст и итог").click();expect(page.get_by_role("status")).to_contain_text("Сохранено")
 page.reload();page.get_by_role("button",name="История").click();expect(page.get_by_role("button",name="pressure.png Открыть")).to_be_visible()
 page.get_by_role("button",name="pressure.png Открыть").click();expect(page.locator(".historydetail")).to_be_visible()
 assert not page.locator(".historydetail").inner_text().find("heatmap")>=0
 page.get_by_role("button",name="Удалить",exact=True).click();expect(page.get_by_text("Пока нет сохранённых результатов.")).to_be_visible()
 print("PASS local history save, open, delete; no screenshot persistence")
 page.get_by_role("button",name="Скриншот").click();page.get_by_role("button",name="Нейтральный пример").click();page.get_by_role("button",name="Анализировать скриншот").click()
 expect(page.locator(".score").first).to_contain_text("0.000",timeout=30000)
 print("PASS neutral screen")
 page.get_by_role("button",name="Текст",exact=True).click();page.get_by_role("button",name="Учебный пример").click();page.get_by_role("button",name="Проверить",exact=True).click()
 expect(page.locator(".tech").filter(has_text="Кликбейт").first).to_be_visible(timeout=10000)
 print("PASS selected-text analysis")
 page.get_by_role("button",name="Источники",exact=True).click();page.get_by_role("textbox",name="Утверждение").fill("Aalto исследовал 193 мобильных интерфейса")
 page.get_by_role("button",name="Проверить",exact=True).click();expect(page.get_by_role("heading",name="Подтверждается в указанном источнике")).to_be_visible()
 page.get_by_label("Название").fill("Учебный материал B")
 page.get_by_label("Ссылка",exact=True).fill("https://example.org/study")
 page.get_by_label("Выдержка").fill("В исследовании оценено 194 мобильных интерфейса при участии 30 человек.")
 page.get_by_role("button",name="Добавить (0/8)").click();page.get_by_role("combobox",name="Режим").select_option("compare");page.get_by_role("button",name="Проверить",exact=True).click()
 expect(page.get_by_role("table")).to_be_visible();page.screenshot(path=str(OUT/"02-compare.png"),full_page=True)
 assert not page.get_by_role("checkbox",name="Разрешаю внешний поиск").is_checked()
 print("PASS fact evidence, comparison, consent default off")
 page.get_by_role("textbox",name="Утверждение").fill("Наш продукт на 50% эффективнее и гарантированно работает")
 page.get_by_role("combobox",name="Режим").select_option("advertising")
 page.get_by_role("button",name="Проверить",exact=True).click()
 expect(page.get_by_text("Что нужно проверить в обещании")).to_be_visible()
 expect(page.get_by_text("Числовое обещание",exact=True)).to_be_visible()
 print("PASS advertising evidence requirements")
 page.get_by_role("button",name="Условия",exact=True).click();page.get_by_role("button",name="Учебный пример").click();page.get_by_role("button",name="Найти условия").click()
 expect(page.get_by_role("heading",name="Категории (6)")).to_be_visible()
 page.get_by_role("combobox",name="Тип проверки").select_option("privacy");page.get_by_role("button",name="Учебный пример").click();page.get_by_role("button",name="Найти условия").click()
 expect(page.get_by_role("heading",name="Категории (6)")).to_be_visible();page.screenshot(path=str(OUT/"03-privacy.png"),full_page=True)
 print("PASS purchase and privacy categories")
 page.get_by_role("button",name="О методике").click();expect(page.get_by_text("Таксономия")).to_be_visible()
 assert not errors,errors
 m=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
 m.goto(BASE);expect(m.get_by_role("heading",name="Что притягивает внимание?")).to_be_visible()
 assert m.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")
 m.screenshot(path=str(OUT/"04-mobile.png"),full_page=True)
 print("PASS mobile layout, no page JS errors")
 b.close()

def extension_native(p):
 ext=str(ROOT/"extension"/"dist");ctx=None
 try:
  ctx=p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix="kruchok-ext-"),executable_path=os.getenv("KRUCHOK_NATIVE_CHROME") or CHROME,headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]+[f"--disable-extensions-except={ext}",f"--load-extension={ext}"],ignore_default_args=["--disable-extensions"])
  worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker",timeout=8000)
  extension_id=worker.url.split("/")[2];print("Native extension worker:",extension_id)
  page=ctx.new_page();page.goto(BASE+"/demo/shop.html")
  # Test background scan via chrome API from real worker, equivalent to popup button.
  native=worker.evaluate("""async()=>{const tabs=await chrome.tabs.query({});const tab=tabs.find(t=>t.url?.includes('/demo/shop'));if(!tab)throw Error('tab absent');return await chrome.scripting.executeScript({target:{tabId:tab.id},files:['content.js']}).then(()=>chrome.tabs.sendMessage(tab.id,{type:'SCAN_PAGE',mode:'signals',highlight:true}))}""")
  assert native["findings"]
  page.screenshot(path=str(OUT/"05-extension-native.png"),full_page=True)
  popup=ctx.new_page();popup.goto("chrome-extension://"+extension_id+"/popup.html?panel=1");expect(popup.get_by_text("Проверка страницы")).to_be_visible()
  print("PASS native Manifest V3 worker, content script, popup")
  ctx.close();return True
 except Exception as e:
  print("NATIVE EXTENSION NOT VERIFIED:",str(e)[:400]);
  if ctx:
   try:ctx.close()
   except Exception:pass
  return False

def extension_adapter(p):
 # Built JS runs in Chromium, Chrome messages/storage only are adapted.
 b=p.chromium.launch(executable_path=CHROME,headless=True,args=ARGS)
 page=b.new_page(viewport={"width":1000,"height":900},bypass_csp=True)
 page.add_init_script("""window.__listener=null;window.chrome={runtime:{id:'adapter',onMessage:{addListener:fn=>window.__listener=fn}}};""")
 page.goto(BASE+"/demo/shop.html")
 page.add_script_tag(path=str(ROOT/"extension"/"dist"/"content.js"))
 def scan(mode):
  return page.evaluate("""mode=>new Promise(resolve=>window.__listener({type:'SCAN_PAGE',mode,highlight:true},{},resolve))""",mode)
 r=scan("signals");codes={x["code"] for x in r["findings"]}
 assert {"K5","K6","K7","K8","D2-asymmetry"}<=codes,codes
 assert any("outline" in a for a in page.locator("[style]").evaluate_all("els=>els.map(e=>e.getAttribute('style'))"))
 page.screenshot(path=str(OUT/"05-extension-dom.png"),full_page=True)
 r=scan("purchase");assert {"V1-renewal","V1-recurring","V1-preselected","V1-refund","V1-cancel"}<={x["code"] for x in r["findings"]},r
 r=scan("privacy");assert len({x["code"] for x in r["findings"]})>=5
 page.evaluate("""()=>{document.body.append(Object.assign(document.createElement('input'),{type:'password'}))}""")
 r=scan("signals");assert r["skipped"] and not r["findings"]
 print("PASS built extension content script: text, structure, purchase, privacy, restricted forms")
 # Popup browser with backend/check/storage adapter. Real server for network.
 popup=b.new_page(viewport={"width":460,"height":850});errors=[];popup.on("pageerror",lambda e:errors.append(str(e)))
 popup.add_init_script("""window.__hist={};window.chrome={runtime:{sendMessage:async m=>{if(m.type==='START_SCAN')return {url:'http://127.0.0.1:8000/demo/shop.html',findings:[{id:'f1',code:'K6',title:'Давящая срочность',quote:'Только сегодня',reason:'Проверьте срок',level:'rule'}],mode:m.mode};if(m.type==='CHECK'){const r=await fetch('http://127.0.0.1:8000/api/v1/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m.data)});return r.json()}if(m.type==='GET_SELECTION')return {text:'Aalto исследовал 193 мобильных интерфейса',tabId:1};if(m.type==='GET_LAST')return null;return {ok:true}}},tabs:{query:async()=>[{id:1}]},storage:{local:{get:async k=>({[k]:window.__hist[k]}),set:async x=>Object.assign(window.__hist,x),remove:async k=>delete window.__hist[k]}},permissions:{request:async()=>true,remove:async()=>true}};""")
 # serve real bundled popup at local origin without modifying product server
 popup.route(BASE+"/__extension__/**",lambda route:route.fulfill(path=str(ROOT/"extension"/"dist"/route.request.url.rsplit("/",1)[1].split("?")[0])))
 popup.goto(BASE+"/__extension__/popup.html?panel=1&mode=fact")
 expect(popup.locator("#claim")).to_have_value("Aalto исследовал 193 мобильных интерфейса")
 popup.locator("#check").click();expect(popup.get_by_text("Подтверждается в источнике")).to_be_visible(timeout=10000)
 popup.locator("#save-fact").click();popup.get_by_role("button",name="История",exact=True).click();expect(popup.locator("#history-list")).to_contain_text("Aalto")
 popup.get_by_role("button",name="Удалить",exact=True).click();expect(popup.get_by_text("История пуста.")).to_be_visible()
 popup.get_by_role("button",name="Страница",exact=True).click();popup.locator("#scan").click();expect(popup.locator("#findings")).to_contain_text("Давящая срочность")
 popup.screenshot(path=str(OUT/"06-extension-popup.png"),full_page=True)
 assert not errors,errors
 print("PASS built popup with Chrome API adapter: prefilled selection, check, history, page summary")
 b.close()

if __name__=="__main__":
 server=subprocess.Popen([sys.executable,"-m","uvicorn","server.kruchok.api:app","--host","127.0.0.1","--port","8000","--no-access-log"],cwd=ROOT,stdout=open(OUT.parent/"browser-server.log","w"),stderr=subprocess.STDOUT)
 try:
  import httpx
  for _ in range(25):
   try:
    if httpx.get(BASE+"/health",timeout=1,trust_env=False).status_code==200:break
   except Exception:time.sleep(.4)
  else:raise RuntimeError("Server failed to start")
  with sync_playwright() as p:
   web(p)
   native=extension_native(p)
   extension_adapter(p)
   print("Native extension verified:",native)
 finally:server.terminate();server.wait(timeout=10)
