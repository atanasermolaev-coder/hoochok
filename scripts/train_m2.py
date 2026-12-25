"""Experimental M2 model fitted on aggregate maps of public Aalto screens.
No raw participant events, no distribution of screenshots.
"""

from io import BytesIO
from pathlib import Path
import hashlib, json, zipfile
import numpy as np
from PIL import Image
import cv2, onnx
from onnx import helper, TensorProto, numpy_helper
from sklearn.neural_network import MLPRegressor
from sklearn.metrics import roc_auc_score
from kruchok.adapters.saliency import features, density

ROOT = Path(__file__).resolve().parents[1]


def metrics(pred, truth, fix):
    p = density(pred).ravel().astype(float)
    q = density(truth).ravel().astype(float)
    f = fix.ravel() > 0
    eps = 1e-12
    cc = float(np.corrcoef(p, q)[0, 1]) if p.std() > eps and q.std() > eps else 0.0
    nss = float(((p - p.mean()) / max(p.std(), eps))[f].mean()) if f.any() else 0.0
    auc = float(roc_auc_score(f, p)) if f.any() and (~f).any() else 0.5
    return dict(
        CC=cc,
        NSS=nss,
        SIM=float(np.minimum(p, q).sum()),
        KLD=float((q * np.log((q + eps) / (p + eps))).sum()),
        AUC_Judd=auc,
    )


def smooth(raw):
    return cv2.GaussianBlur(
        raw.astype(np.float32), (0, 0), max(1, min(raw.shape) * 0.022)
    )


def run(path):
    z = zipfile.ZipFile(path)
    names = sorted(
        [
            p
            for p in z.namelist()
            if p.startswith("ui_screenshots/")
            and p.lower().endswith((".png", ".jpg", ".jpeg"))
        ],
        key=lambda p: hashlib.sha256(("kruchok-m2-2026:" + p).encode()).hexdigest(),
    )
    # Freeze split before fitting.
    tr = names[:122]
    va = names[122:152]
    te = names[152:]
    assert len(names) == 193, len(names)
    # Display has black surround. Crop to device viewport inferred from train screenshots only.
    groups = {}
    for n in tr:
        img = np.asarray(Image.open(BytesIO(z.read(n))).convert("RGB"))
        yy, xx = np.where(np.max(img, axis=2) > 4)
        if not len(xx):
            continue
        k = Path(n).stem.rsplit("_", 1)[0]
        b = (int(xx.min()), int(yy.min()), int(xx.max() + 1), int(yy.max() + 1))
        if k in groups:
            a = groups[k]
            b = (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))
        groups[k] = b
    cache = {}
    for n in names:
        stem = Path(n).stem
        crop = groups[stem.rsplit("_", 1)[0]]
        x = features(Image.open(BytesIO(z.read(n))).convert("RGB").crop(crop), size=384)
        h, w = x.shape[:2]
        q = np.array(
            Image.open(BytesIO(z.read("density_maps/" + stem + ".png")))
            .convert("L")
            .crop(crop)
            .resize((w, h), Image.Resampling.BILINEAR),
            np.float32,
        )
        fix0 = np.array(
            Image.open(BytesIO(z.read("fixation_maps/" + stem + ".png")))
            .convert("L")
            .crop(crop)
        )
        # Preserve positive fixation coordinates when reducing resolution.
        fix = np.zeros((h, w), np.uint8)
        ys, xs = np.where(fix0 > 0)
        fix[
            np.minimum(h - 1, (ys * h / fix0.shape[0]).astype(int)),
            np.minimum(w - 1, (xs * w / fix0.shape[1]).astype(int)),
        ] = 1
        cache[n] = (x, density(q), fix)
    rng = np.random.default_rng(42)
    X = []
    Y = []
    for n in tr:
        x, q, _ = cache[n]
        f = x.reshape(-1, 8)
        y = np.log1p(q.ravel() * q.size)
        ix = rng.choice(len(f), min(2200, len(f)), replace=False)
        X.append(f[ix])
        Y.append(y[ix])
    X = np.concatenate(X)
    Y = np.concatenate(Y)
    # modest MLP trained for spatial density; each image contributes equally.
    model = MLPRegressor(
        hidden_layer_sizes=(24, 12),
        activation="relu",
        learning_rate_init=0.002,
        batch_size=1024,
        max_iter=70,
        early_stopping=True,
        random_state=42,
    )
    model.fit(X, Y)

    def predict(x):
        return (
            np.maximum(
                np.expm1(np.clip(model.predict(x.reshape(-1, 8)), 0, 5)).reshape(
                    x.shape[:2]
                ),
                0,
            )
            + 0.001
        )

    def baseline(x):
        return (
            0.07
            + 0.22 * x[:, :, 2]
            + 0.23 * x[:, :, 3]
            + 0.31 * x[:, :, 4]
            + 0.10 * x[:, :, 5]
        ) * (0.35 + 0.45 * x[:, :, 0] + 0.20 * x[:, :, 1])

    def eval_(ids, predictor):
        out = [metrics(predictor(x), q, fix) for x, q, fix in (cache[n] for n in ids)]
        return {k: float(np.mean([m[k] for m in out])) for k in out[0]}

    # Choose blend only on validation.
    options = [0, 0.25, 0.5, 0.75, 1]
    val = {}
    for blend in options:
        val[str(blend)] = eval_(
            va,
            lambda x: (
                density(smooth(predict(x))) * blend
                + density(smooth(baseline(x))) * (1 - blend)
            ),
        )
    blend = max(options, key=lambda b: val[str(b)]["CC"])
    # Model output represents learned component only. Runtime applies chosen blend after normalization.
    nodes = []
    inits = []
    last = "features"
    for i, (w, b) in enumerate(zip(model.coefs_, model.intercepts_)):
        wname = f"W{i}"
        bname = f"B{i}"
        h = f"H{i}"
        l = f"L{i}"
        inits.extend(
            [
                numpy_helper.from_array(w.astype(np.float32), wname),
                numpy_helper.from_array(b.astype(np.float32), bname),
            ]
        )
        nodes.extend(
            [
                helper.make_node("MatMul", [last, wname], [h]),
                helper.make_node("Add", [h, bname], [l]),
            ]
        )
        if i < len(model.coefs_) - 1:
            last = f"R{i}"
            nodes.append(helper.make_node("Relu", [l], [last]))
        else:
            last = l
    for name, value in [("min", 0), ("max", 5), ("one", 1), ("offset", 0.001)]:
        inits.append(numpy_helper.from_array(np.array(value, np.float32), name))
    nodes += [
        helper.make_node("Clip", [last, "min", "max"], ["clipped"]),
        helper.make_node("Exp", ["clipped"], ["exp"]),
        helper.make_node("Sub", ["exp", "one"], ["raw"]),
        helper.make_node("Add", ["raw", "offset"], ["density"]),
    ]
    graph = helper.make_graph(
        nodes,
        "M2",
        [helper.make_tensor_value_info("features", TensorProto.FLOAT, [None, 8])],
        [helper.make_tensor_value_info("density", TensorProto.FLOAT, [None, 1])],
        inits,
    )
    m = helper.make_model(
        graph, producer_name="Kruchok", opset_imports=[helper.make_opsetid("", 17)]
    )
    m.ir_version = 8
    onnx.checker.check_model(m)
    onnx.save(m, ROOT / "models" / "m2.onnx")
    result = {
        "source": "Leiva et al., MobileHCI 2020, https://userinterfaces.aalto.fi/mobile-saliency/",
        "count": len(names),
        "train": len(tr),
        "validation": len(va),
        "test": len(te),
        "split": {"train": tr, "validation": va, "test": te},
        "dataset_sha256": hashlib.sha256(Path(path).read_bytes()).hexdigest(),
        "blend": blend,
        "crop_by_device_from_train": groups,
        "validation": val,
        "heldout": {
            "center": eval_(te, lambda x: x[:, :, 0]),
            "spectral": eval_(te, lambda x: x[:, :, 2]),
            "heuristic": eval_(te, lambda x: smooth(baseline(x))),
            "learned_hybrid": eval_(
                te,
                lambda x: (
                    density(smooth(predict(x))) * blend
                    + density(smooth(baseline(x))) * (1 - blend)
                ),
            ),
        },
        "scope": "mobile UI saliency only; not human manipulation ratings",
    }
    (ROOT / "models" / "m2.json").write_text(
        json.dumps(
            {"version": "m2-aalto-mlp-1", "blend": blend, "metrics": result["heldout"]},
            indent=2,
        ),
        encoding="utf-8",
    )
    (ROOT / "docs" / "m2_metrics.json").write_text(
        json.dumps(result, indent=2), encoding="utf-8"
    )
    print("blend", blend, "heldout", json.dumps(result["heldout"], indent=2))


if __name__ == "__main__":
    import sys

    run(
        sys.argv[1] if len(sys.argv) > 1 else ROOT / ".cache" / "mobile-ui-saliency.zip"
    )
