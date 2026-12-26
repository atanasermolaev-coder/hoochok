"""Actual browser engine tests; optional Chromium native extension or adapter fallback."""

import io, os, re, sys, json, subprocess, time, tempfile, shutil, zipfile
import httpx
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ENGINE = os.getenv("KRUCHOK_BROWSER_ENGINE", "chromium")
if ENGINE not in ("chromium", "webkit", "firefox"):
    raise ValueError(f"Unknown browser engine: {ENGINE}")
EXT_DIST = (
    "dist-safari"
    if ENGINE == "webkit"
    else "dist-firefox"
    if ENGINE == "firefox"
    else "dist"
)
OUT = (
    ROOT / "docs" / ("screenshots" if ENGINE == "chromium" else f"screenshots-{ENGINE}")
)
OUT.mkdir(exist_ok=True, parents=True)
BASE = "http://127.0.0.1:8000"
CHROME = (
    None
    if os.getenv("KRUCHOK_USE_BUNDLED")
    else os.getenv("KRUCHOK_CHROME") or shutil.which("chromium")
)
ARGS = [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--single-process",
    "--no-zygote",
]


def launch(p):
    if ENGINE == "chromium":
        return (
            p.chromium.launch(executable_path=CHROME, headless=True, args=ARGS)
            if CHROME
            else p.chromium.launch(headless=True)
        )
    return getattr(p, ENGINE).launch(headless=True)


def until(page, script, what):
    """Wait for a state in the page. CSP forbids Playwright's string-based wait."""
    for _ in range(100):
        if page.evaluate(script):
            return
        page.wait_for_timeout(100)
    raise AssertionError(what)


def web(p):
    b = launch(p)
    page = b.new_page(viewport={"width": 1440, "height": 1000})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    title = page.get_by_role("heading", name="Крючок находит уловки на сайтах")
    # Landing sections and tools share one document: only the open page is visible.
    opened = page.locator(".page:not([hidden])")

    def section(name):
        page.get_by_role("navigation", name="Разделы").get_by_role(
            "link", name=name
        ).click()

    def check(name):
        page.get_by_role("navigation", name="Что проверить").get_by_role(
            "link", name=name
        ).click()

    page.goto(BASE)
    expect(title).to_be_visible()
    for name in (
        "Посмотрите, как это выглядит",
        "Девять уловок, которые он знает",
        "Можно ничего не устанавливать",
        "Что обычно спрашивают",
        "Поставьте себе Крючок",
    ):
        expect(page.get_by_role("heading", name=name)).to_be_visible()
    clock = page.locator(".rush-clock")
    clock.scroll_into_view_if_needed()
    expect(page.get_by_role("heading", name="Ничего не случилось")).to_be_visible(
        timeout=20000
    )
    page.get_by_role("button", name="Запустить ещё раз").click()
    expect(page.get_by_role("heading", name="Решайте быстрее!")).to_be_visible()
    print("PASS big timer counts down and restarts")
    page.get_by_role("button", name="Проверить эту страницу").click()
    expect(page.locator(".show-text li")).to_have_count(7)
    page.locator(".show-text li button").nth(2).click()
    expect(page.locator("kruchok-marks").get_by_role("tooltip")).to_contain_text(
        "Торопят"
    )
    page.get_by_role("tab", name="Создают ажиотаж").click()
    expect(page.get_by_role("tabpanel")).to_contain_text("Осталось всего 2 штуки")
    page.keyboard.press("ArrowLeft")
    expect(page.get_by_role("tabpanel")).to_contain_text("Торопят")
    print("PASS live demo, trick tabs")
    # The logo works on the landing itself, too: it returns to the top.
    page.evaluate("scrollTo(0, 2500)")
    until(page, "scrollY > 1000", "Landing did not scroll")
    page.get_by_role("link", name="Крючок, на главную").click()
    until(page, "scrollY === 0", "Logo did not scroll the landing to the top")
    print("PASS landing sections, logo scrolls to top")
    section("Проверить")
    page.get_by_role("button", name="С уловками").click()
    expect(page.get_by_role("heading", name="4 уловки на этом снимке")).to_be_visible(
        timeout=30000
    )
    expect(opened.locator(".spotted")).to_have_count(4)
    expect(opened.locator(".found li")).to_have_count(4)
    # The picture stays clean until the visitor asks for the attention map.
    expect(opened.locator(".picture canvas")).to_have_count(0)
    page.get_by_text("Куда упадёт взгляд").click()
    expect(opened.locator(".picture canvas")).to_be_visible()
    page.get_by_text("Куда упадёт взгляд").click()
    page.screenshot(path=str(OUT / "01-screenshot-analysis.png"), full_page=True)
    print("PASS web OCR, numbered frames, optional attention map, index")
    page.get_by_text("Заглянуть под воду").click()
    expect(opened.locator(".depths-drop.down")).to_have_count(4, timeout=15000)
    page.get_by_text("Заглянуть под воду").click()
    expect(opened.locator(".depths-drop.down")).to_have_count(0, timeout=15000)
    print("PASS underwater view: one lure per flagged block")
    with page.expect_download() as picture:
        page.get_by_role("button", name="Скачать", exact=True).click()
    assert re.fullmatch(r"kruchok-\d{4}-\d\d-\d\d\.png", picture.value.suggested_filename)
    opened.locator(".rest summary").click()
    expect(opened.locator(".rest .line")).to_have_text(re.compile(r"%$"))
    print("PASS report picture, attention share of the other lines")
    page.get_by_role("button", name="Сохранить").click()
    expect(page.get_by_role("button", name="Сохранено")).to_be_disabled()
    page.reload()
    check("История")
    row = opened.locator(".entry")
    expect(row).to_have_count(1)
    expect(row.locator(".thumb img")).to_be_visible()
    row.click()
    # Запись открывается на своей вкладке: тот же снимок, те же рамки, та же карта.
    expect(page.get_by_role("heading", name="4 уловки на этом снимке")).to_be_visible()
    until(page, "document.querySelector('main > :not([hidden]) .picture img')?.naturalWidth > 0", "Saved picture did not open")
    expect(opened.locator(".spotted")).to_have_count(4)
    page.get_by_text("Куда упадёт взгляд").click()
    expect(opened.locator(".picture canvas")).to_be_visible()
    print("PASS history keeps the picture and leads back to it")
    # Без цвета: всё серое, выбор остаётся после перезагрузки.
    page.locator("footer").get_by_role("button", name="Без цвета").click()
    page.reload()
    expect(page.locator("html")).to_have_css("filter", "grayscale(1)")
    page.locator("footer").get_by_role("button", name="Вернуть цвет").click()
    expect(page.locator("html")).to_have_css("filter", "none")
    check("Текст")
    opened.get_by_role("textbox", name="Текст", exact=True).fill("От 24 ₽ в мес")
    expect(page.locator(".tech").filter(has_text="Дробят цену")).to_be_visible(timeout=10000)
    page.get_by_role("button", name="Сохранить").click()
    opened.get_by_role("textbox", name="Текст", exact=True).fill("")
    check("История")
    expect(opened.locator(".entry")).to_have_count(2)
    opened.locator(".entry").filter(has_text="От 24 ₽ в мес").click()
    expect(opened.get_by_role("textbox", name="Текст", exact=True)).to_have_value("От 24 ₽ в мес")
    check("История")
    page.once("dialog", lambda d: d.accept())
    page.get_by_role("button", name="Удалить всё", exact=True).click()
    expect(page.get_by_text("Пока пусто.")).to_be_visible()
    left = page.evaluate(
        "()=>new Promise((ok,no)=>{const r=indexedDB.open('kruchok');r.onerror=()=>no(r.error);r.onsuccess=()=>{const q=r.result.transaction('pictures').objectStore('pictures').count();q.onsuccess=()=>ok(q.result)}})"
    )
    assert left == 0, left
    print("PASS history keeps the text, deletes everything together with pictures")
    check("Снимок экрана")
    page.get_by_role("button", name="Без уловок").click()
    expect(page.get_by_role("heading", name="Уловок не нашлось")).to_be_visible(
        timeout=30000
    )
    print("PASS neutral screen")
    check("Текст")
    page.get_by_role("button", name="Показать пример", exact=True).click()
    # The phrase is checked while typing, there is no button to press.
    expect(page.locator(".tech").filter(has_text="Интригуют").first).to_be_visible(
        timeout=10000
    )
    expect(opened.locator(".catch .hang.cast")).to_have_count(4)
    page.get_by_role("textbox", name="Текст", exact=True).fill(
        "Only 2 items left in stock!"
    )
    expect(page.get_by_text("Отдельная модель для английских магазинов: похоже на уловку")).to_be_visible(
        timeout=10000
    )
    print("PASS selected-text analysis and new real-data UI risk")
    check("Правда ли это")
    tool = opened.locator(".tool:not([hidden])")
    # One press is enough: no search switches, and the phrase stays in the field.
    tool.get_by_role("button", name="про Луну").click()
    expect(tool.locator(".result h2")).to_have_text("Вот что об этом известно")
    # The sinker goes through the real steps and stays at the deepest one with a find.
    expect(tool.locator(".sounding li")).to_have_count(4)
    expect(tool.locator(".sounding li").first).to_contain_text("4 слова")
    assert tool.locator(".sounding").evaluate("e=>e.style.getPropertyValue('--at')") == "4"
    expect(tool.locator("textarea")).to_have_value(
        "Высадку на Луну сняли в павильоне"
    )
    expect(tool.locator(".source")).to_have_count(1)
    # Без ключа перевода галочка одна. Она включена, опускает грузило и после поиска не сбрасывается.
    tick = tool.get_by_role("checkbox")
    expect(tick).to_have_count(1)
    expect(tick).to_be_checked()
    page.screenshot(path=str(OUT / "02-fact.png"), full_page=True)
    print("PASS claim: Russian example, one press, readable answer")
    tool.locator(".switch").get_by_text("Реклама").click()
    tool.get_by_role("button", name="Показать пример").click()
    expect(tool.locator(".checklist li.found")).to_have_count(3)
    tool.get_by_label("Обещание").fill("Вы почувствуете разницу")
    page.keyboard.press("Enter")
    expect(tool.get_by_text("Что именно обещают?")).to_be_visible()
    print("PASS advertising promise: questions for the seller")
    tool.locator(".switch").get_by_text("Два текста").click()
    tool.get_by_label("Первый текст").fill("В опросе участвовали 193 человека.")
    tool.get_by_label("Второй текст").fill("В опросе участвовали 194 человека.")
    tool.get_by_role("button", name="Сравнить").click()
    expect(tool.get_by_text("Только в первом: 193")).to_be_visible()
    expect(tool.get_by_text("Только во втором: 194")).to_be_visible()
    print("PASS two texts compared without links")
    check("Условия")
    # Two tools have such a button, and the page that is leaving is still on screen.
    expect(page.get_by_role("heading", name="Что написано в условиях?")).to_be_visible()
    expect(page.get_by_role("heading", name="Правда ли это?")).to_have_count(0)
    page.get_by_role("button", name="Показать пример", exact=True).click()
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.get_by_role("heading", name="Нашлось 6 из 9")).to_be_visible()
    page.get_by_text("Личные данные", exact=True).click()
    page.get_by_role("button", name="Показать пример", exact=True).click()
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.get_by_role("heading", name="Нашлось 6 из 7")).to_be_visible()
    page.screenshot(path=str(OUT / "03-privacy.png"), full_page=True)
    print("PASS purchase and privacy categories")
    section("Тренировка")
    hunt = opened.locator(".hunt")
    hunt.locator('[data-spot="today"]').click()
    expect(hunt.locator(".hunt-score")).to_have_text("Найдено 1 из 7")
    hunt.locator('[data-spot="spec"]').click()
    expect(hunt.get_by_text("Здесь чисто")).to_be_visible()
    hunt.locator('[data-spot="insurance"]').press("Enter")
    expect(hunt.locator(".hunt-score")).to_have_text("Найдено 2 из 7")
    hunt.get_by_role("button", name="Сдаюсь, показать все").click()
    expect(hunt.locator(".hunt-score")).to_have_text("Вы нашли 2 из 7")
    expect(hunt.get_by_text("Крючок нашёл 7.")).to_be_visible()
    print(
        "PASS training: baits, honest phrases, keyboard, comparison with the analyzer"
    )
    section("Как это работает")
    expect(page.get_by_role("heading", name="Что он находит")).to_be_visible()
    expect(page.get_by_role("table")).to_contain_text("50 из 51")
    page.get_by_role("link", name="Крючок, на главную").click()
    expect(title).to_be_visible()
    page.go_back()
    expect(page.get_by_role("heading", name="Как это работает", exact=True)).to_be_visible()
    page.locator("header").get_by_role("link", name="Скачать расширение").click()
    expect(opened.locator(".steps li")).to_have_count(5)
    with page.expect_download() as download:
        opened.get_by_role("link", name="Скачать для Chrome").click()
    assert download.value.suggested_filename == "kruchok-chrome.zip"
    opened.get_by_text("Firefox", exact=True).click()
    expect(opened.locator(".steps li")).to_have_count(4)
    print("PASS install page and archive download")
    print("PASS methodology, logo leads home, browser Back returns")
    assert not errors, errors
    m = b.new_page(
        viewport={"width": 390, "height": 844},
        is_mobile=ENGINE != "firefox",
        has_touch=True,
    )
    m.goto(BASE)
    first = m.get_by_role("heading", name="Крючок находит уловки на сайтах")
    expect(first).to_be_visible()
    assert m.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")
    m.screenshot(path=str(OUT / "04-mobile.png"))
    for name in (
        "Снимок экрана",
        "Текст",
        "Правда ли это",
        "Условия",
        "Тренировка",
        "Как это работает",
        "Расширение для компьютера",
        "История",
        "Главная",
    ):
        m.get_by_role("button", name="Меню").click()
        m.get_by_role("dialog").get_by_role("link", name=name, exact=True).click()
        expect(m.get_by_role("dialog")).to_be_hidden()
        assert m.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), (
            name
        )
    expect(first).to_be_visible()
    print("PASS mobile layout and menu on every page, no page JS errors")
    b.close()


# Окно расширения без самого расширения: страницу и вкладку изображают заглушки, сервер настоящий.
POPUP_API = """window.__hist={settings:{auto:true,highlight:true}};window.__sent=[];window.close=()=>{window.__closed=true};
const reply={
 START_SCAN:m=>window.__hist.settings?.skip?.length?{url:'http://127.0.0.1:8000/demo/shop.html',findings:[],mode:m.mode,skipped:'Вы просили не проверять этот сайт.',paused:true}:{url:'http://127.0.0.1:8000/demo/shop.html',findings:[{id:'f1',code:'K6',title:'Торопят',color:'#ff9a3d',quote:'Только сегодня',phrase:'Только сегодня',reason:'Делают вид, что времени почти нет.',level:'rule',sure:70}],mode:m.mode,counts:{signals:1,purchase:2,privacy:0}},
 CHECK:async m=>(await fetch('http://127.0.0.1:8000/api/v1/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m.data)})).json(),
 CAPTURE:async()=>{const blob=await (await fetch('http://127.0.0.1:8000/demo/pressure.png')).blob();const image=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(blob)});return {image,view:{x:0,y:0,width:900,height:660}}},
 SHOW_MAP:m=>{window.__map=m;return {ok:true}},
 JUMP:()=>({ok:true,box:{left:10,top:300,right:90,bottom:330},width:1200}),
 READ_SELECTED_TEXT:()=>({text:'Public selected phrase',origin:{title:'Public page'}}),
 GET_SELECTION:()=>({text:'Aalto исследовал 193 мобильных интерфейса',tabId:1}),
 GET_LAST:()=>null,
};
window.chrome={runtime:{sendMessage:async m=>{window.__sent.push(m);return reply[m.type]?reply[m.type](m):{ok:true}},onMessage:{addListener(){}}},
 tabs:{query:async()=>[{id:1,url:'http://127.0.0.1:8000/demo/shop.html',title:'Лампа'}],create:async t=>{window.__opened=t.url;return t}},
 storage:{local:{get:async k=>k===null?{...window.__hist}:typeof k==='string'?{[k]:window.__hist[k]}:Object.fromEntries(k.map(x=>[x,window.__hist[x]])),set:async x=>void Object.assign(window.__hist,x),remove:async k=>{for(const x of [k].flat())delete window.__hist[x]}},onChanged:{addListener(){}}},
 permissions:{contains:async()=>true,request:async()=>true,remove:async()=>true}};"""


def extension_native(p):
    # The same archive a visitor downloads from the site, unpacked into a folder.
    ext, ctx = tempfile.mkdtemp(prefix="kruchok-zip-"), None
    try:
        data = httpx.get(BASE + "/download/kruchok-chrome.zip", trust_env=False).content
        zipfile.ZipFile(io.BytesIO(data)).extractall(ext)
        # Вопрос браузера о доступе ко всем сайтам в тесте нажать некому, поэтому доступ даём заранее.
        manifest = Path(ext, "manifest.json")
        rules = json.loads(manifest.read_text(encoding="utf-8"))
        rules["host_permissions"] += rules.pop("optional_host_permissions")
        manifest.write_text(json.dumps(rules), encoding="utf-8")
        ctx = p.chromium.launch_persistent_context(
            tempfile.mkdtemp(prefix="kruchok-ext-"),
            executable_path=os.getenv("KRUCHOK_NATIVE_CHROME") or CHROME,
            channel=None
            if (os.getenv("KRUCHOK_NATIVE_CHROME") or CHROME)
            else "chromium",
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]
            + [f"--disable-extensions-except={ext}", f"--load-extension={ext}"],
            ignore_default_args=["--disable-extensions"],
        )
        worker = (
            ctx.service_workers[0]
            if ctx.service_workers
            else ctx.wait_for_event("serviceworker", timeout=8000)
        )
        extension_id = worker.url.split("/")[2]
        print("Native extension worker:", extension_id)
        page = ctx.new_page()
        page.goto(BASE + "/demo/shop.html")
        # Test background scan via chrome API from real worker, equivalent to popup button.
        native = worker.evaluate(
            """async()=>{const tabs=await chrome.tabs.query({});const tab=tabs.find(t=>t.url?.includes('/demo/shop'));if(!tab)throw Error('tab absent');return await chrome.scripting.executeScript({target:{tabId:tab.id},files:['content.js']}).then(()=>chrome.tabs.sendMessage(tab.id,{type:'SCAN_PAGE',mode:'signals',highlight:true}))}"""
        )
        assert native["findings"]
        page.screenshot(path=str(OUT / "05-extension-native.png"), full_page=True)
        popup = ctx.new_page()
        popup.goto("chrome-extension://" + extension_id + "/popup.html?panel=1")
        expect(popup.get_by_role("button", name="Страница")).to_be_visible()
        saved = worker.evaluate("()=>chrome.storage.local.get('settings')")
        assert saved["settings"]["apiBase"] == BASE, saved
        popup.locator("#auto").click()
        expect(popup.locator("#auto-note")).to_be_hidden()
        fresh = ctx.new_page()
        fresh.goto(BASE + "/demo/shop.html")
        expect(fresh.locator(".kruchok-highlight-v12").first).to_be_visible()
        popup.bring_to_front()
        popup.locator("#auto").click()
        expect(popup.locator("#auto-note")).to_be_visible()
        expect(fresh.locator(".kruchok-highlight-v12")).to_have_count(0)
        print("PASS native switch: a new page is marked with no clicks, off removes the marks")
        print("PASS native Manifest V3 worker, content script, popup")
        ctx.close()
        return True
    except Exception as e:
        print("NATIVE EXTENSION NOT VERIFIED:", str(e)[:400])
        if ctx:
            try:
                ctx.close()
            except Exception:
                pass
        return False


def extension_auto(b):
    """Галочка «Проверять каждую страницу»: содержимое страницы проверяет сам content.js, без окна расширения."""
    page = b.new_page(viewport={"width": 1000, "height": 900}, bypass_csp=True)
    page.add_init_script(
        """window.__said=[];window.chrome={runtime:{id:'adapter',sendMessage:async m=>{window.__said.push(m);return {ok:true}},onMessage:{addListener:fn=>window.__listener=fn}},storage:{local:{get:async()=>({settings:{auto:true,highlight:true}})},onChanged:{addListener:fn=>window.__changed=fn}}};""".replace(
            "window.chrome=",
            "window.browser=" if ENGINE != "chromium" else "window.chrome=",
        )
    )
    # Магазин на скриптах: сначала страница пустая. Форма входа есть, но спрятана в меню.
    page.route(
        BASE + "/late.html",
        lambda route: route.fulfill(
            content_type="text/html; charset=utf-8",
            body="<!doctype html><title>x</title><body><div id=app></div><div id=menu style='display:none'><input type=password></div>",
        ),
    )
    page.goto(BASE + "/late.html")
    page.add_script_tag(path=str(ROOT / "extension" / EXT_DIST / "content.js"))
    marks = page.locator(".kruchok-highlight-v12")
    expect(marks).to_have_count(0)
    page.evaluate("()=>{document.querySelector('#app').innerHTML='<h1>Плед</h1><p>Осталось 3 штуки</p>'}")
    expect(marks).to_have_count(1)
    page.evaluate("()=>{document.querySelector('#menu').style.display='block'}")
    expect(marks).to_have_count(0)
    assert page.evaluate("()=>window.__said.at(-1).status") == "unavailable"
    page.evaluate("()=>{document.querySelector('#menu').style.display='none'}")
    expect(marks).to_have_count(1)
    assert page.evaluate("()=>window.__said.at(-1).count") == 1
    print("PASS automatic check: empty page, late text, login form opens and closes")
    # Карта внимания поверх страницы: в размере снимка, отметки на это время спрятаны.
    page.evaluate(
        """()=>{const c=document.createElement('canvas');c.width=500;c.height=450;c.getContext('2d').fillRect(0,0,500,450);const view={image:c.toDataURL('image/jpeg'),x:0,y:0,width:1000,height:900,hooks:[{name:'Торопят, 2% внимания',color:'#ff9a3d',box:[.1,.1,.4,.2]}]};return new Promise(ok=>window.__listener({type:'SHOW_MAP',view},{},ok))}"""
    )
    sheet = page.locator("kruchok-map canvas")
    assert sheet.bounding_box() == {"x": 0, "y": 0, "width": 1000, "height": 900}
    expect(page.get_by_text("Торопят, 2% внимания")).to_be_visible()
    expect(page.locator("kruchok-marks button")).to_be_hidden()
    assert page.evaluate("()=>document.documentElement.scrollWidth<=innerWidth")
    page.get_by_role("button", name="Убрать карту").click()
    expect(sheet).to_have_count(0)
    expect(page.locator("kruchok-marks button")).to_be_visible()
    print("PASS full-size attention map over the page")
    page.evaluate("()=>window.__changed({settings:{newValue:{auto:false,highlight:true}}},'local')")
    expect(marks).to_have_count(0)
    page.close()


def extension_adapter(p):
    # Real built JS in a browser engine, with only extension APIs adapted.
    b = launch(p)
    extension_auto(b)
    page = b.new_page(viewport={"width": 1000, "height": 900}, bypass_csp=True)
    page.add_init_script(
        """window.__listener=null;window.chrome={runtime:{id:'adapter',sendMessage:async m=>{window.__lastUpdate=m;return {ok:true}},onMessage:{addListener:fn=>window.__listener=fn}}};""".replace(
            "window.chrome=",
            "window.browser=" if ENGINE != "chromium" else "window.chrome=",
        )
    )
    page.goto(BASE + "/demo/shop.html")
    page.add_script_tag(path=str(ROOT / "extension" / EXT_DIST / "content.js"))

    def scan(mode):
        return page.evaluate(
            """mode=>new Promise(resolve=>window.__listener({type:'SCAN_PAGE',mode,highlight:true},{},resolve))""",
            mode,
        )

    r = scan("signals")
    codes = {x["code"] for x in r["findings"]}
    assert {"K5", "K6", "K7", "K8", "D2-asymmetry"} <= codes, codes
    assert all(0 < x["sure"] <= 95 for x in r["findings"]), r
    assert page.locator(".kruchok-highlight-v12").count() > 0
    page.screenshot(path=str(OUT / "05-extension-dom.png"), full_page=True)
    r = scan("purchase")
    assert {
        "V1-renewal",
        "V1-recurring",
        "V1-preselected",
        "V1-refund",
        "V1-cancel",
    } <= {x["code"] for x in r["findings"]}, r
    r = scan("privacy")
    assert len({x["code"] for x in r["findings"]}) >= 5
    page.evaluate(
        """()=>new Promise(resolve=>window.__listener({type:'SCAN_PAGE',mode:'signals',highlight:true,auto:true},{},resolve))"""
    )
    page.evaluate(
        """()=>{const p=document.createElement('p');p.id='new-pressure';p.textContent='Только сегодня, успейте купить';document.body.append(p)}"""
    )
    # Playwright string-based wait uses eval, disallowed by real WebKit CSP.
    for _ in range(50):
        if page.evaluate("() => window.__lastUpdate?.type === 'PAGE_UPDATE'"):
            break
        page.wait_for_timeout(100)
    else:
        raise AssertionError("Dynamic update was not delivered")
    assert page.locator("#new-pressure").evaluate(
        "el=>el.classList.contains('kruchok-highlight-v12')"
    )
    # Attribute-only SPA mutation must refresh and not analyze hidden text.
    page.evaluate(
        "()=>{document.querySelector('#new-pressure').style.opacity='0';window.__lastUpdate=null}"
    )
    for _ in range(50):
        if page.evaluate("() => window.__lastUpdate?.type === 'PAGE_UPDATE'"):
            break
        page.wait_for_timeout(100)
    else:
        raise AssertionError("Attribute-only update was not delivered")
    assert not page.locator("#new-pressure").evaluate(
        "el=>el.classList.contains('kruchok-highlight-v12')"
    )
    print("PASS dynamic DOM auto-observer, attribute change, invisible signal excluded")
    page.evaluate(
        """()=>{const group=document.createElement('section');group.innerHTML='<p>Free trial for 7 days</p><p>Then $9.99 per month</p><label><input id="manual-paid" type="checkbox">Дополнительная страховка 79 рублей</label><label><input type="radio" checked name="extra">Дополнительная страховка 89 рублей</label>';document.body.append(group);document.querySelector('#manual-paid').checked=true}"""
    )
    r = scan("purchase")
    assert any(x["code"] == "V1-trial-convert" for x in r["findings"]), r
    assert any(
        x["code"] == "V1-selected" and "79 рублей" in x["quote"] for x in r["findings"]
    ), r
    assert not any(
        x["code"] == "V1-preselected" and "79 рублей" in x["quote"]
        for x in r["findings"]
    ), r
    assert any(
        x["code"] == "V1-preselected" and "89 рублей" in x["quote"]
        for x in r["findings"]
    ), r
    print("PASS trial conversion, currently selected vs default radio/checkbox")
    page.evaluate(
        """()=>{const input=document.createElement('input');input.autocomplete='cc-number';input.value='4111111111111111';document.body.append(input);const sw=document.createElement('div');sw.setAttribute('role','switch');sw.setAttribute('aria-checked','mixed');sw.textContent='Дополнительная страховка';document.body.append(sw);const a=document.createElement('a');a.href='https://example.org/privacy-policy';a.textContent='Политика конфиденциальности';document.body.append(a)}"""
    )
    r = scan("purchase")
    assert (
        not r.get("skipped")
        and r["optionsRead"] is False
        and "4111111111111111" not in json.dumps(r)
    )
    assert any(
        x.get("selected", "missing") is None and x["code"] == "V1-option-unknown"
        for x in r["findings"]
    )
    print(
        "PASS checkout public conditions without payment-field values, unknown custom option"
    )
    page.evaluate("document.querySelector('[autocomplete=cc-number]').remove()")
    r = scan("privacy")
    policy = [x for x in r["findings"] if x["code"] == "V2-policy"]
    assert any(x["link"] == "https://example.org/privacy-policy" for x in policy), policy
    # Из списка можно перейти к самой ссылке, где бы на странице она ни была.
    page.evaluate("()=>{scrollTo(0,0);document.body.append(Object.assign(document.createElement('div'),{style:'height:3000px'}))}")
    place = page.evaluate(
        "id=>new Promise(ok=>window.__listener({type:'JUMP',id},{},ok))",
        next(x["id"] for x in policy if x["link"] == "https://example.org/privacy-policy"),
    )
    assert place["ok"] and 0 <= place["box"]["top"] and place["box"]["bottom"] <= 900, place
    expect(page.locator("kruchok-marks").get_by_role("tooltip")).to_contain_text("Где об этом написано")
    expect(page.locator("kruchok-marks").get_by_role("tooltip")).to_contain_text("Уверенность высокая, 90%")
    print("PASS privacy-policy link is found and can be jumped to")
    counts = page.evaluate("()=>new Promise(ok=>window.__listener({type:'SCAN_PAGE',mode:'signals',highlight:false},{},ok))")["counts"]
    assert set(counts) == {"signals", "purchase", "privacy"} and counts["privacy"] == len(r["findings"]), counts
    print("PASS counts for all three sections")
    page.evaluate(
        """()=>{document.body.append(Object.assign(document.createElement('input'),{type:'password'}))}"""
    )
    r = scan("signals")
    assert r["skipped"] and not r["findings"]
    print(
        "PASS built extension content script: text, structure, purchase, privacy, restricted forms"
    )
    # Popup browser with backend/check/storage adapter. Real server for network.
    popup = b.new_page(viewport={"width": 460, "height": 850})
    errors = []
    popup.on("pageerror", lambda e: errors.append(str(e)))
    popup.add_init_script(POPUP_API.replace("window.chrome=", "window.browser=" if ENGINE != "chromium" else "window.chrome="))
    # serve real bundled popup at local origin without modifying product server
    popup.route(
        BASE + "/__extension__/**",
        lambda route: route.fulfill(
            path=str(
                ROOT
                / "extension"
                / EXT_DIST
                / route.request.url.split("/__extension__/", 1)[1].split("?")[0]
            )
        ),
    )
    popup.goto(BASE + "/__extension__/popup.html?panel=1&mode=fact")
    expect(popup.locator("#claim")).to_have_value(
        "Aalto исследовал 193 мобильных интерфейса"
    )
    popup.locator("#read-selection").click()
    expect(popup.locator("#claim")).to_have_value("Public selected phrase")
    popup.locator("#claim").fill("Aalto исследовал 193 мобильных интерфейса")
    popup.locator("#check").click()
    expect(popup.locator("#fact-result h2")).to_have_text("Вот что об этом известно", timeout=10000)
    popup.locator("#claim").fill("Порошок на 50% эффективнее")
    popup.locator("#check-ad").click()
    expect(popup.locator("#fact-result h2")).to_have_text("Что спросить у продавца")
    popup.locator("#claim").fill("Aalto исследовал 193 мобильных интерфейса")
    popup.locator("#check").click()
    expect(popup.locator("#fact-result h2")).to_have_text("Вот что об этом известно")
    popup.locator("#fact-result").get_by_role("button", name="Сохранить").click()
    expect(popup.locator("#fact-result").get_by_role("button", name="Сохранено")).to_be_disabled()
    popup.get_by_role("button", name="История", exact=True).click()
    popup.locator(".entry").filter(has_text="Aalto").click()
    expect(popup.locator("#history-one")).to_contain_text("Вот что об этом известно")
    popup.get_by_role("button", name="Вся история", exact=True).click()
    popup.get_by_role("button", name="Удалить", exact=False).first.click()
    expect(popup.get_by_text("Пока пусто.")).to_be_visible()
    print("PASS popup claim check, saved answer opens again")
    # The page is checked on open: nothing to press.
    popup.goto(BASE + "/__extension__/popup.html")
    expect(popup.locator("#summary")).to_contain_text("1 уловка")
    expect(popup.locator("#findings")).to_contain_text("Торопят")
    expect(popup.locator("#findings .sure")).to_have_text("Уверенность средняя, 70%")
    expect(popup.locator("#modes label").nth(1)).to_have_text(re.compile("Оплата"))
    expect(popup.locator("#modes label").nth(1).locator("b")).to_have_text("2")
    popup.screenshot(path=str(OUT / "06-extension-popup.png"), full_page=True)
    popup.locator("#findings .quote").click()
    popup.wait_for_function("()=>window.__sent.some(m=>m.type==='JUMP'&&m.id==='f1')", polling=100)
    popup.get_by_role("button", name="Сохранить в историю").click()
    popup.get_by_role("button", name="История", exact=True).click()
    popup.locator(".entry").click()
    popup.locator("#history-one .quote").click()
    popup.wait_for_function("()=>window.__opened", polling=100)
    assert popup.evaluate("()=>window.__opened") == BASE + "/demo/shop.html#:~:text=" + quote("Только сегодня"), popup.evaluate("()=>window.__opened")
    print("PASS popup jumps to a phrase, history opens the page at the same phrase")
    popup.get_by_role("button", name="Страница", exact=True).click()
    popup.locator("#skip").click()
    expect(popup.locator("#summary")).to_contain_text("Этот сайт пропускаем")
    popup.get_by_role("button", name="Проверять снова").click()
    expect(popup.locator("#summary")).to_contain_text("1 уловка")
    print("PASS a site can be paused and resumed")
    popup.get_by_role("button", name="Снимок экрана", exact=True).click()
    popup.locator("#capture").click()
    expect(popup.get_by_role("heading", name="4 уловки на снимке")).to_be_visible(timeout=15000)
    assert popup.locator(".frame").count() >= 3
    popup.locator(".frame").first.click()
    expect(popup.locator(".frame").first).to_have_attribute(
        "aria-pressed", "true"
    )
    # Карта внимания: крупная, действительно горячая, ползунок её гасит.
    heat = popup.locator("canvas.eyes")
    assert heat.bounding_box()["width"] >= 500, heat.bounding_box()
    hot = heat.evaluate(
        "c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>190&&d[i+1]<120&&d[i+2]<100)n++;return n/(d.length/4)}"
    )
    assert 0.01 < hot < 0.4, hot
    popup.get_by_role("slider").fill("0")
    expect(heat).to_have_css("opacity", "0")
    popup.get_by_role("slider").fill("100")
    expect(popup.locator("#shot-result")).to_contain_text("внимания. Индекс давления")
    popup.locator("#shot-result").get_by_role("button", name="Сохранить").click()
    expect(popup.locator("#shot-result").get_by_role("button", name="Сохранено")).to_be_disabled()
    popup.get_by_role("button", name="История", exact=True).click()
    popup.locator(".entry").filter(has=popup.locator(".thumb img")).click()
    expect(popup.locator("#history-one canvas.eyes")).to_be_visible()
    assert popup.locator("#history-one .frame").count() == popup.locator("#shot-result .frame").count()
    print("PASS a saved shot opens with its picture, map and frames")
    popup.get_by_role("button", name="Снимок экрана", exact=True).click()
    popup.get_by_role("button", name="Показать на странице").click()
    popup.wait_for_function("()=>window.__closed", polling=100)
    sent = popup.evaluate("()=>({tab:window.__map.tabId,jpeg:window.__map.view.image.startsWith('data:image/jpeg'),hooks:window.__map.view.hooks.length})")
    assert sent == {"tab": 1, "jpeg": True, "hooks": popup.locator("#shot-result .frame").count()}, sent
    print("PASS popup screenshot, numbered frames, large attention map")
    assert not errors, errors
    print(
        "PASS built popup with extension API adapter: prefilled selection, check, history, page summary"
    )
    b.close()


if __name__ == "__main__":
    server = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            *(
                ["browser_fixture_server:app", "--app-dir", "tests"]
                if os.getenv("KRUCHOK_BROWSER_FIXTURES")
                else ["kruchok.api:app"]
            ),
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
            "--no-access-log",
        ],
        cwd=ROOT,
        stdout=open(OUT.parent / "browser-server.log", "w"),
        stderr=subprocess.STDOUT,
    )
    try:
        for _ in range(25):
            try:
                if (
                    httpx.get(BASE + "/health", timeout=1, trust_env=False).status_code
                    == 200
                ):
                    break
            except Exception:
                time.sleep(0.4)
        else:
            raise RuntimeError("Server failed to start")
        with sync_playwright() as p:
            web(p)
            native = (
                extension_native(p)
                if ENGINE == "chromium" and not os.getenv("KRUCHOK_SKIP_NATIVE")
                else "not tested (adapter only)"
            )
            if os.getenv("KRUCHOK_REQUIRE_NATIVE") and native is not True:
                raise RuntimeError(
                    "Required native Chromium extension test did not pass"
                )
            extension_adapter(p)
            print("Native extension verified:", native)
    finally:
        server.terminate()
        server.wait(timeout=10)
