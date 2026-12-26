"""Portable release archives from checked-out sources and current built assets."""

import argparse
import hashlib
import re
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ("web/dist", "extension/dist", "extension/dist-safari", "extension/dist-firefox")
EXCLUDE = {
    ".env",
    "node_modules",
    ".venv",
    ".cache",
    ".git",
    "__pycache__",
    "safari-xcode",
}


def archive(out, files, prefix=""):
    with zipfile.ZipFile(
        out, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6
    ) as z:
        for path, relative in sorted(files, key=lambda x: x[1]):
            z.write(path, prefix + relative)
    with zipfile.ZipFile(out) as z:
        if z.testzip() is not None:
            raise ValueError(f"Bad archive: {out.name}")
    return hashlib.sha256(out.read_bytes()).hexdigest()


def main(out):
    version = (ROOT / "VERSION").read_text(encoding="utf-8").splitlines()[0].split()[-1]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Invalid version")
    out.mkdir(parents=True, exist_ok=True)
    tracked = (
        subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
        .decode()
        .split("\0")
    )
    paths = {
        p
        for p in tracked
        if p and not any(p == d or p.startswith(d + "/") for d in DIST)
    }
    for directory in DIST:
        d = ROOT / directory
        if not d.exists():
            raise FileNotFoundError(d)
        paths.update(
            x.relative_to(ROOT).as_posix() for x in d.rglob("*") if x.is_file()
        )
    files = []
    for p in paths:
        path = ROOT / p
        if (
            path.is_file()
            and not path.is_symlink()
            and not (set(path.relative_to(ROOT).parts) & EXCLUDE)
            and path.suffix not in (".pem", ".key")
        ):
            files.append((path, p))
    required = {
        "start_macos.command",
        "start_linux.sh",
        "start_windows.cmd",
        "models/manifest.json",
        "web/dist/index.html",
        "extension/dist/manifest.json",
        "extension/dist-safari/manifest.json",
        "extension/dist-firefox/manifest.json",
    }
    if not required <= set(p for _, p in files):
        raise ValueError("Release omitted required files")
    main = out / f"Kruchok_v{version}.zip"
    checks = {main.name: archive(main, files, prefix=f"Kruchok_v{version}/")}
    for label, folder in [
        ("Chromium", "extension/dist"),
        ("Safari", "extension/dist-safari"),
        ("Firefox", "extension/dist-firefox"),
    ]:
        d = ROOT / folder
        name = f"Kruchok_{label}_{version}.zip"
        checks[name] = archive(
            out / name,
            [(p, p.relative_to(d).as_posix()) for p in d.rglob("*") if p.is_file()],
        )
    (out / "SHA256SUMS.txt").write_text(
        "".join(f"{h}  {n}\n" for n, h in checks.items()), encoding="utf-8"
    )
    print(checks)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--output", type=Path, default=ROOT / "release")
    main(p.parse_args().output.resolve())
