"""Actual browser engine tests; optional Chromium native extension or adapter fallback."""

import os, sys, json, subprocess, time, tempfile, shutil
from pathlib import Path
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


def web(p):
    b = launch(p)
    page = b.new_page(viewport={"width": 1440, "height": 1000})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE)
    expect(
        page.get_by_role("heading", name="Что притягивает внимание?")
    ).to_be_visible()
    page.get_by_role("button", name="Пример с давлением").click()
    page.get_by_role("button", name="Анализировать скриншот").click()
    expect(page.get_by_text("Карта и рамки")).to_be_visible(timeout=30000)
    expect(page.locator(".score").first).not_to_contain_text("—")
    assert page.locator("canvas").evaluate("(el)=>el.width") > 0
    page.get_by_role("checkbox", name="Карта").uncheck()
    page.get_by_role("checkbox", name="Карта").check()
    expect(page.get_by_text("Три ведущих сигнала")).to_be_visible()
    page.screenshot(path=str(OUT / "01-screenshot-analysis.png"), full_page=True)
    print("PASS web OCR, heatmap toggles, blocks, index")
    page.get_by_role("button", name="Сохранить текст и итог").click()
    expect(page.get_by_role("status")).to_contain_text("Сохранено")
    page.reload()
    page.get_by_role("button", name="История").click()
    expect(page.get_by_role("button", name="pressure.png Открыть")).to_be_visible()
    page.get_by_role("button", name="pressure.png Открыть").click()
    expect(page.locator(".historydetail")).to_be_visible()
    assert not page.locator(".historydetail").inner_text().find("heatmap") >= 0
    page.get_by_role("button", name="Удалить", exact=True).click()
    expect(page.get_by_text("Пока нет сохранённых результатов.")).to_be_visible()
    print("PASS local history save, open, delete; no screenshot persistence")
    page.get_by_role("button", name="Скриншот").click()
    page.get_by_role("button", name="Нейтральный пример").click()
    page.get_by_role("button", name="Анализировать скриншот").click()
    expect(page.locator(".score").first).to_contain_text("0.000", timeout=30000)
    print("PASS neutral screen")
    page.get_by_role("button", name="Текст", exact=True).click()
    page.get_by_role("button", name="Учебный пример").click()
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.locator(".tech").filter(has_text="Кликбейт").first).to_be_visible(
        timeout=10000
    )
    page.get_by_role("textbox", name="Текст", exact=True).fill(
        "Only 2 items left in stock!"
    )
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.get_by_text("Кандидат на манипулятивный интерфейс")).to_be_visible(
        timeout=10000
    )
    print("PASS selected-text analysis and new real-data UI risk")
    page.get_by_role("button", name="Источники", exact=True).click()
    page.get_by_role("textbox", name="Утверждение").fill(
        "Aalto исследовал 193 мобильных интерфейса"
    )
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.get_by_role("heading", name="Недостаточно данных")).to_be_visible()
    page.get_by_label("Название").fill("Учебный материал B")
    page.get_by_label("Ссылка", exact=True).fill("https://example.org/study")
    page.get_by_label("Выдержка").fill(
        "В исследовании оценено 194 мобильных интерфейса при участии 30 человек."
    )
    page.get_by_role("button", name="Добавить (0/8)").click()
    page.get_by_label("Название").fill("Учебный материал A")
    page.get_by_label("Ссылка", exact=True).fill("https://example.net/study")
    page.get_by_label("Выдержка").fill(
        "В исследовании оценено 193 мобильных интерфейса при участии 30 человек."
    )
    page.get_by_role("button", name="Добавить (1/8)").click()
    page.get_by_role("combobox", name="Режим").select_option("compare")
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.get_by_role("table")).to_be_visible()
    expect(
        page.get_by_text("Смысловая близость (cos):", exact=False).first
    ).to_be_visible()
    page.screenshot(path=str(OUT / "02-compare.png"), full_page=True)
    assert not page.get_by_role("checkbox", name="Разрешаю внешний поиск").is_checked()
    print("PASS fact evidence, comparison, consent default off")
    page.get_by_role("textbox", name="Утверждение").fill(
        "Наш продукт на 50% эффективнее и гарантированно работает"
    )
    page.get_by_role("combobox", name="Режим").select_option("advertising")
    page.get_by_role("button", name="Проверить", exact=True).click()
    expect(page.get_by_text("Что нужно проверить в обещании")).to_be_visible()
    expect(page.get_by_text("Числовое обещание", exact=True)).to_be_visible()
    print("PASS advertising evidence requirements")
    page.get_by_role("button", name="Условия", exact=True).click()
    page.get_by_role("button", name="Учебный пример").click()
    page.get_by_role("button", name="Найти условия").click()
    expect(page.get_by_role("heading", name="Категории (6)")).to_be_visible()
    page.get_by_role("combobox", name="Тип проверки").select_option("privacy")
    page.get_by_role("button", name="Учебный пример").click()
    page.get_by_role("button", name="Найти условия").click()
    expect(page.get_by_role("heading", name="Категории (6)")).to_be_visible()
    page.screenshot(path=str(OUT / "03-privacy.png"), full_page=True)
    print("PASS purchase and privacy categories")
    page.get_by_role("button", name="О методике").click()
    expect(page.get_by_text("Таксономия")).to_be_visible()
    assert not errors, errors
    m = b.new_page(
        viewport={"width": 390, "height": 844},
        is_mobile=ENGINE != "firefox",
        has_touch=True,
    )
    m.goto(BASE)
    expect(m.get_by_role("heading", name="Что притягивает внимание?")).to_be_visible()
    assert m.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")
    m.screenshot(path=str(OUT / "04-mobile.png"), full_page=True)
    print("PASS mobile layout, no page JS errors")
    b.close()


def extension_native(p):
    ext = str(ROOT / "extension" / "dist")
    ctx = None
    try:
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
        expect(popup.get_by_text("Проверка страницы")).to_be_visible()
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


def extension_adapter(p):
    # Real built JS in a browser engine, with only extension APIs adapted.
    b = launch(p)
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
    assert (
        r["policyLinks"]
        and r["policyLinks"][0]["url"] == "https://example.org/privacy-policy"
    )
    print("PASS separate privacy-policy discovery")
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
    popup.add_init_script(
        """window.__hist={};window.chrome={runtime:{sendMessage:async m=>{if(m.type==='START_SCAN')return {url:'http://127.0.0.1:8000/demo/shop.html',findings:[{id:'f1',code:'K6',title:'Давящая срочность',quote:'Только сегодня',reason:'Проверьте срок',level:'rule'}],mode:m.mode};if(m.type==='CHECK'){const r=await fetch('http://127.0.0.1:8000/api/v1/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m.data)});return r.json()}if(m.type==='CAPTURE'){const blob=await (await fetch('http://127.0.0.1:8000/demo/pressure.png')).blob();const scan=await (await fetch('http://127.0.0.1:8000/api/v1/analyze',{method:'POST',headers:{'Content-Type':'image/png'},body:blob})).json();const image=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(blob)});return {scan,image}}if(m.type==='READ_SELECTED_TEXT')return {text:'Public selected phrase',origin:{title:'Public page'}};if(m.type==='GET_SELECTION')return {text:'Aalto исследовал 193 мобильных интерфейса',tabId:1};if(m.type==='GET_LAST')return null;return {ok:true}}},tabs:{query:async()=>[{id:1}]},storage:{local:{get:async k=>({[k]:window.__hist[k]}),set:async x=>Object.assign(window.__hist,x),remove:async k=>delete window.__hist[k]}},permissions:{request:async()=>true,remove:async()=>true}};""".replace(
            "window.chrome=",
            "window.browser=" if ENGINE != "chromium" else "window.chrome=",
        )
    )
    # serve real bundled popup at local origin without modifying product server
    popup.route(
        BASE + "/__extension__/**",
        lambda route: route.fulfill(
            path=str(
                ROOT
                / "extension"
                / EXT_DIST
                / route.request.url.rsplit("/", 1)[1].split("?")[0]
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
    expect(popup.get_by_text("Недостаточно данных")).to_be_visible(timeout=10000)
    expect(popup.locator("#save-fact")).to_be_hidden()
    popup.locator("#fact-mode").select_option("search")
    popup.locator("#check").click()
    expect(popup.locator("#save-fact")).to_be_visible(timeout=10000)
    popup.locator("#save-fact").click()
    popup.get_by_role("button", name="История", exact=True).click()
    expect(popup.locator("#history-list")).to_contain_text("Aalto")
    popup.get_by_role("button", name="Удалить", exact=True).click()
    expect(popup.get_by_text("История пуста.")).to_be_visible()
    popup.get_by_role("button", name="Страница", exact=True).click()
    popup.locator("#scan").click()
    expect(popup.locator("#findings")).to_contain_text("Давящая срочность")
    popup.screenshot(path=str(OUT / "06-extension-popup.png"), full_page=True)
    popup.get_by_role("button", name="Снимок", exact=True).click()
    popup.locator("#capture").click()
    expect(popup.get_by_text("Три ведущих сигнала")).to_be_visible(timeout=15000)
    assert popup.locator(".scan-marker").count() >= 3
    popup.locator(".scan-marker").first.click()
    expect(popup.locator(".scan-marker").first).to_have_attribute(
        "aria-pressed", "true"
    )
    print("PASS popup screenshot top-3 and clickable blocks")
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
        import httpx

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
