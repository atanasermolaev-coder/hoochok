from pathlib import Path
import subprocess, sys, time, json
from concurrent.futures import ThreadPoolExecutor
import httpx

root = Path(__file__).resolve().parents[1]
url = "http://127.0.0.1:8000"
p = subprocess.Popen(
    [
        sys.executable,
        "-m",
        "uvicorn",
        "kruchok.api:app",
        "--host",
        "127.0.0.1",
        "--port",
        "8000",
        "--no-access-log",
    ],
    cwd=root,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
try:
    for _ in range(40):
        try:
            if (
                httpx.get(url + "/health", trust_env=False, timeout=1).status_code
                == 200
            ):
                break
        except Exception:
            time.sleep(0.25)
    else:
        raise RuntimeError("API did not start")

    def call(n):
        name = "pressure" if n % 2 else "neutral"
        body = (root / "demo" / (name + ".png")).read_bytes()
        t = time.perf_counter()
        r = httpx.post(
            url + "/api/v1/analyze",
            content=body,
            headers={"Content-Type": "image/png"},
            trust_env=False,
            timeout=30,
        )
        data = r.json()
        return {
            "scene": name,
            "status": r.status_code,
            "latency_ms": round((time.perf_counter() - t) * 1000, 1),
            "awmi": data.get("awmi"),
        }

    with ThreadPoolExecutor(max_workers=4) as ex:
        res = list(ex.map(call, range(4)))
    assert all(
        a["status"] == 200
        and (a["awmi"] == 0 if a["scene"] == "neutral" else a["awmi"] > 0)
        for a in res
    )
    print(
        json.dumps(
            {
                "scope": "4 concurrent requests on demo screenshots, 2 simultaneous OCR slots; not load test",
                "results": res,
            },
            indent=2,
        )
    )
finally:
    p.terminate()
    p.wait(timeout=10)
