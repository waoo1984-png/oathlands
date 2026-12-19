#!/usr/bin/env python3
"""把 web/ 发布到 GitHub Pages（分支 gh-pages）→ https://waoo1984-png.github.io/oathlands/

用法：
    python deploy_gh_pages.py

发布源是 `web/`（web/index.html + web/assets/，图片已压缩，约 13.5MB）。
`web/` 不入库（见 .gitignore）——要更新线上版，先把新的构建产物与素材放进 web/ 再跑本脚本。
凭据取自本机 git credential（GitHub Desktop / GCM），脚本不会把 token 写进任何文件。
"""
import json
import os
import shutil
import stat
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, "web")
STAGE = os.path.join(ROOT, "dist", "gh-pages")
REPO = "waoo1984-png/oathlands"
BRANCH = "gh-pages"
URL = "https://waoo1984-png.github.io/oathlands/"


def run(args, cwd=ROOT, stdin=None, check=True):
    r = subprocess.run(args, cwd=cwd, input=stdin, capture_output=True,
                       text=True, encoding="utf-8", errors="replace")
    if check and r.returncode != 0:
        sys.exit("[fail] %s\n%s%s" % (" ".join(args), r.stdout, r.stderr))
    return r


def github_token():
    r = run(["git", "credential", "fill"], stdin="protocol=https\nhost=github.com\n\n", check=False)
    for line in r.stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1].strip()
    sys.exit("[fail] 拿不到 GitHub 凭据：git credential fill 返回空")


def rmtree_force(path):
    def onerr(fn, p, exc):
        try:
            os.chmod(p, stat.S_IWRITE)
            fn(p)
        except Exception:
            pass
    try:
        shutil.rmtree(path, onexc=onerr)          # Python 3.12+
    except TypeError:
        shutil.rmtree(path, onerror=onerr)        # Python 3.11


def clean_stage():
    """清空发布目录但留下 .git（Windows 上删 .git 容易踩只读文件的坑）"""
    os.makedirs(STAGE, exist_ok=True)
    for name in os.listdir(STAGE):
        if name == ".git":
            continue
        p = os.path.join(STAGE, name)
        if os.path.isdir(p) and not os.path.islink(p):
            rmtree_force(p)
        else:
            os.chmod(p, stat.S_IWRITE)
            os.remove(p)
    if not os.path.isdir(os.path.join(STAGE, ".git")):
        run(["git", "init", "-q", "-b", BRANCH], cwd=STAGE)


def main():
    if not (os.path.isfile(os.path.join(WEB, "index.html")) and os.path.isdir(os.path.join(WEB, "assets"))):
        sys.exit("[fail] 缺少发布源 web/index.html 或 web/assets/")

    # 浏览器标签页图标：拿 UI 纹章当 favicon（没有就补一份）
    fav = os.path.join(WEB, "favicon.ico")
    crest = os.path.join(WEB, "assets", "ui", "ui_crest.png")
    if not os.path.exists(fav) and os.path.exists(crest):
        shutil.copyfile(crest, fav)

    token = github_token()
    clean_stage()

    for name in os.listdir(WEB):
        src = os.path.join(WEB, name)
        dst = os.path.join(STAGE, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst)
        else:
            shutil.copyfile(src, dst)
    open(os.path.join(STAGE, ".nojekyll"), "w").close()   # 跳过 Jekyll，原样发布
    with open(os.path.join(STAGE, "README.md"), "w", encoding="utf-8") as f:
        f.write("# 铁誓 · 挂机编年史 — 在线版\n\n"
                "本分支是 `web/` 自动发布的静态站点（由 main 分支的 deploy_gh_pages.py 推送），游戏源码见 main 分支。\n\n"
                "在线试玩：%s\n" % URL)

    run(["git", "add", "-A"], cwd=STAGE)
    msg = "deploy: 铁誓·挂机编年史 在线版 %s" % time.strftime("%Y-%m-%d %H:%M")
    r = run(["git", "-c", "user.name=waoo1984-png",
             "-c", "user.email=waoo1984-png@users.noreply.github.com",
             "commit", "-q", "--allow-empty", "-m", msg], cwd=STAGE, check=False)
    if r.returncode != 0 and "nothing to commit" not in (r.stdout + r.stderr):
        sys.exit("[fail] git commit 失败\n" + r.stdout + r.stderr)

    run(["git", "push", "-q", "--force",
         "https://x-access-token:%s@github.com/%s.git" % (token, REPO), "%s:%s" % (BRANCH, BRANCH)], cwd=STAGE)
    print("[ok] 已推送 gh-pages：", run(["git", "log", "--oneline", "-1"], cwd=STAGE).stdout.strip())

    # 等 Pages 把这一笔提交构建完（builds/latest 的 commit == 本地 HEAD），再从本机网络验证首页
    head = run(["git", "rev-parse", "HEAD"], cwd=STAGE).stdout.strip()
    api = "https://api.github.com/repos/%s/pages/builds/latest" % REPO
    built = False
    for i in range(40):
        time.sleep(5)
        try:
            req = urllib.request.Request(api, headers={
                "Authorization": "token " + token,
                "Accept": "application/vnd.github+json",
                "User-Agent": "deploy-gh-pages",
            })
            with urllib.request.urlopen(req, timeout=15) as resp:
                info = json.loads(resp.read().decode("utf-8"))
            if info.get("commit") == head and info.get("status") == "built":
                built = True
                break
        except Exception as e:  # noqa: BLE001
            last = e
    if not built:
        sys.exit("[warn] 已推送 %s，但 4 分钟内没等到 Pages 构建完成（稍后自己打开 %s 看）" % (head[:7], URL))

    for i in range(10):
        try:
            req = urllib.request.Request(URL + "?t=%d" % int(time.time()), headers={"Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                html = resp.read().decode("utf-8", "replace")
            if resp.status == 200 and "铁誓" in html:
                print("[ok] 线上可访问：", URL)
                return
        except Exception as e:  # noqa: BLE001
            last = e
        time.sleep(5)
    sys.exit("[warn] Pages 显示已构建，但首页暂时取不到 200（稍后重试打开 %s）" % URL)


if __name__ == "__main__":
    main()
