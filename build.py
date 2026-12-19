"""build.py — 把 src/ 的四个文件拼成一个自包含的 oathlands.html

同时把 assets/index.json（美术成品索引）内联成 window.OATH_ASSETS，
这样双击本地文件也能显示图片（file:// 下不能 fetch）。出完图后重新跑一次本脚本即可。
"""
import json
import pathlib

here = pathlib.Path(__file__).parent
src = here / "src"

shell = (src / "shell.html").read_text(encoding="utf-8")
css = (src / "style.css").read_text(encoding="utf-8")
core = (src / "core.js").read_text(encoding="utf-8")
ui = (src / "ui.js").read_text(encoding="utf-8")

idx_path = here / "assets" / "index.json"
if idx_path.exists():
    try:
        idx = json.loads(idx_path.read_text(encoding="utf-8"))
    except Exception:
        idx = {}
else:
    idx = {}

assets_js = "window.OATH_ASSETS = " + json.dumps(idx, ensure_ascii=False) + ";"
shell = shell.replace("/*{{ASSETS}}*/", assets_js)
out = (shell
       .replace("/*{{CSS}}*/", css)
       .replace("/*{{CORE}}*/", core)
       .replace("/*{{UI}}*/", ui))

target = here / "oathlands.html"
target.write_text(out, encoding="utf-8")
print("built", target, len(out), "chars,", out.count("\n"), "lines, assets indexed:", len(idx))
