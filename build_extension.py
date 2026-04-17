#!/usr/bin/env python3
"""
Build an EspoCRM installation package ZIP from a source repository.

Expected repository layout:

repo/
├── manifest.json
├── files/
├── README.md
├── AGENTS.md
└── build_extension.py

The generated ZIP will contain ONLY:
- manifest.json
- files/**

That is the structure EspoCRM expects for an installable extension package.
"""

from __future__ import annotations

import argparse
import json
import sys
import zipfile
from pathlib import Path


def fail(message: str, code: int = 1) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(code)


def is_junk(path: Path) -> bool:
    junk_names = {
        ".DS_Store",
    }
    junk_parts = {
        "__MACOSX",
        ".git",
        ".idea",
        ".vscode",
        ".venv",
        "node_modules",
        "__pycache__",
    }
    if path.name in junk_names:
        return True
    return any(part in junk_parts for part in path.parts)


def add_tree_to_zip(zf: zipfile.ZipFile, source_root: Path, archive_root: Path) -> None:
    for item in sorted(source_root.rglob("*")):
        if item.is_dir():
            continue
        if is_junk(item):
            continue

        relative_path = item.relative_to(source_root)
        archive_path = archive_root / relative_path
        zf.write(item, archive_path.as_posix())


def main() -> None:
    parser = argparse.ArgumentParser(description="Build EspoCRM extension ZIP.")
    parser.add_argument(
        "repo",
        nargs="?",
        default=".",
        help="Path to repository root containing manifest.json and files/",
    )
    parser.add_argument(
        "--out",
        default=None,
        help="Optional output ZIP path. Defaults to dist/<name>-<version>.zip",
    )
    args = parser.parse_args()

    repo_root = Path(args.repo).resolve()
    manifest_path = repo_root / "manifest.json"
    files_dir = repo_root / "files"

    if not repo_root.exists():
        fail(f"Repository path does not exist: {repo_root}")

    if not manifest_path.is_file():
        fail(f"manifest.json not found in repo root: {manifest_path}")

    if not files_dir.is_dir():
        fail(f"files/ directory not found in repo root: {files_dir}")

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        fail(f"manifest.json is not valid JSON: {exc}")

    package_name = manifest.get("name", "espocrm-extension")
    package_version = manifest.get("version", "0.0.0")

    if args.out:
        out_path = Path(args.out).resolve()
    else:
        dist_dir = repo_root / "dist"
        dist_dir.mkdir(parents=True, exist_ok=True)
        safe_name = str(package_name).strip().replace(" ", "-")
        out_path = dist_dir / f"{safe_name}-{package_version}.zip"

    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        # Root files expected by EspoCRM.
        zf.write(manifest_path, "manifest.json")
        add_tree_to_zip(zf, files_dir, Path("files"))

    print(f"Created: {out_path}")
    print("ZIP contents are limited to manifest.json and files/**")


if __name__ == "__main__":
    main()
