"""Regenerate the embedded texture set used when index.html is opened as a file."""
from pathlib import Path
import base64
import json

root = Path(__file__).resolve().parent.parent
files = sorted((root / "media").glob("*.webp"))
files.append(root / "assets/portraits/cinematic/joseph-nathan-neutral-clean.webp")
textures = {
    file.relative_to(root).as_posix(): "data:image/webp;base64," + base64.b64encode(file.read_bytes()).decode("ascii")
    for file in files
}
(root / "room-file-assets.js").write_text(
    "window.BOLDEX_FILE_ASSETS = " + json.dumps(textures, separators=(",", ":")) + ";\n",
    encoding="utf-8",
)
