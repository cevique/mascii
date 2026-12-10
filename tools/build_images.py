import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMG_DIR = ROOT / "img"
OUT = ROOT / "images.json"
EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".avif"}

def main():
    if not IMG_DIR.exists():
        raise SystemExit(f"Missing image folder: {IMG_DIR}")
    names = [
        p.name for p in IMG_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in EXTS
    ]
    names.sort(key=str.lower)
    OUT.write_text(json.dumps(names, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(names)} images -> {OUT}")

if __name__ == "__main__":
    main()
