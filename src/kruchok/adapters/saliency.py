"""M2: explicit, reproducible CPU visual-attention baseline."""

import base64, json
from io import BytesIO
import cv2
import numpy as np
from PIL import Image
from kruchok.config import MODELS
from kruchok.adapters.model_registry import integrity_status
from kruchok.domain.ports import ModelUnavailable
from functools import lru_cache


def density(a):
    a = np.nan_to_num(a, nan=0, posinf=0, neginf=0).astype(np.float32)
    a = np.maximum(a, 0)
    s = float(a.sum(dtype=np.float64))
    return a / s if s > 1e-12 else np.full(a.shape, 1 / a.size, np.float32)


def squash(a):
    a = np.maximum(a, 0)
    p = np.percentile(a, 98)
    return np.clip(a / max(float(p), 1e-6), 0, 1)


def features(image, size=384):
    w, h = image.size
    scale = min(1, size / max(w, h))
    sw, sh = max(8, round(w * scale)), max(8, round(h * scale))
    rgb = np.array(image.resize((sw, sh), Image.Resampling.BILINEAR), np.float32) / 255
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    yy, xx = np.mgrid[0:sh, 0:sw].astype(np.float32)
    x = xx / max(sw - 1, 1)
    y = yy / max(sh - 1, 1)
    center = np.exp(-((x - 0.5) ** 2 / 0.15 + (y - 0.5) ** 2 / 0.20))
    reading = np.exp(-((x - 0.43) ** 2 / 0.25 + (y - 0.33) ** 2 / 0.18))
    # Spectral residual (Hou & Zhang 2007).
    spec = np.fft.fft2(gray)
    amp = np.log(np.abs(spec) + 1e-8)
    residual = amp - cv2.blur(amp.astype(np.float32), (3, 3))
    spectral = cv2.GaussianBlur(
        np.abs(np.fft.ifft2(np.exp(residual + 1j * np.angle(spec)))) ** 2, (0, 0), 2
    )
    contrast = np.abs(gray - cv2.GaussianBlur(gray, (0, 0), 5))
    edge = cv2.GaussianBlur(np.abs(cv2.Laplacian(gray, cv2.CV_32F)), (0, 0), 3)
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    color = np.abs(sat - cv2.GaussianBlur(sat, (0, 0), 8))
    return np.stack(
        [
            center,
            reading,
            squash(spectral),
            squash(contrast),
            squash(edge),
            squash(color),
            x,
            y,
        ],
        axis=-1,
    ).astype(np.float32)


@lru_cache(maxsize=1)
def onnx_model():
    p = MODELS / "m2.onnx"
    if not p.exists():
        return None
    try:
        import onnxruntime as ort

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        opts.inter_op_num_threads = 1
        return ort.InferenceSession(
            str(p), sess_options=opts, providers=["CPUExecutionProvider"]
        )
    except Exception:
        return None


def attention(image, method="hybrid", *, strict=False):
    fs = features(image)
    if method == "center":
        raw = fs[:, :, 0]
    elif method == "spectral":
        raw = fs[:, :, 2]
    else:
        c, r, s, l, e, k, _, _ = np.moveaxis(fs, -1, 0)
        sigma = max(1, min(fs.shape[:2]) * 0.022)
        base = (0.07 + 0.22 * s + 0.23 * l + 0.31 * e + 0.10 * k) * (
            0.35 + 0.45 * c + 0.20 * r
        )
        base = density(cv2.GaussianBlur(base, (0, 0), sigma))
        session = onnx_model()
        if session is not None:
            try:
                learned = session.run(None, {"features": fs.reshape(-1, 8)})[0].reshape(
                    fs.shape[:2]
                )
                learned = density(cv2.GaussianBlur(learned, (0, 0), sigma))
                blend = float(json.loads((MODELS / "m2.json").read_text(encoding="utf-8"))["blend"])
                raw = blend * learned + (1 - blend) * base
            except Exception as exc:
                if strict:
                    raise ModelUnavailable(
                        "Модель M2 не построила карту внимания."
                    ) from exc
                raw = base
        else:
            if strict:
                raise ModelUnavailable("Модель M2 недоступна.")
            raw = base
    return density(raw)


def heatmap_png(a):
    # Transparent additive overlay: blue/cyan low, yellow/red high.
    upper = max(float(np.percentile(a, 99.5)), 1e-12)
    z = np.clip(a / upper, 0, 1)
    colored = cv2.applyColorMap(np.uint8(z * 255), cv2.COLORMAP_TURBO)
    rgba = np.concatenate(
        [colored[:, :, ::-1], np.uint8((z**0.65) * 175)[:, :, None]], axis=-1
    )
    image = Image.fromarray(rgba, "RGBA")
    b = BytesIO()
    image.save(b, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode("ascii")


class AttentionModel:
    def ready(self) -> bool:
        return onnx_model() is not None and integrity_status()["ok"]

    def attention_map(self, image):
        return attention(image, strict=True)

    def render(self, attention_map):
        return heatmap_png(attention_map)
