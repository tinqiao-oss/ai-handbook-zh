import os, re, glob, json
import numpy as np
from PIL import Image
import tarfile
want = ["house","radiation","thermometer-sun","thermometer-snowflake","circle-alert","square-check","arrow-right","corner-down-right","satellite-dish","eclipse","siren","circle-dot","dot","minus","plus","equal","percent","hash","code","terminal","braces","zap-off","battery-charging","battery","building-2","factory","plug","sun-dim","sun-moon","cloud-moon","wind","air-vent","rotate-cw","repeat","shield-half","scan-line","search","locate-fixed","target","crosshair","focus","arrow-down","arrow-up-right","chevron-up","chevrons-up","truck","package","container","archive","blocks","component","cpu","microchip","memory-stick","hard-drive","server","database","network","waypoints","share-2","git-branch","git-merge","link","unlink","cable","plug-zap","power","gauge","activity","chart-column","chart-bar","chart-line","trending-up"]
with tarfile.open("work/icons/lucide-static-1.96.0.tgz") as tf:
    names = {os.path.basename(n)[:-4]: n for n in tf.getnames() if n.endswith(".svg")}
    got = []
    for w in want:
        if w in names and not os.path.exists(f"assets/icons/{w}.svg"):
            open(f"assets/icons/{w}.svg", "wb").write(tf.extractfile(names[w]).read()); got.append(w)
    print("new", len(got), "missing", [w for w in want if w not in names])
out = {}
for fn in sorted(glob.glob("assets/icons/*.svg")):
    name = os.path.basename(fn)[:-4]
    s = open(fn, encoding="utf-8").read()
    inner = re.sub(r"^.*?<svg[^>]*>", "", s, flags=re.S)
    inner = re.sub(r"</svg>\s*$", "", inner, flags=re.S)
    inner = re.sub(r"<!--.*?-->", "", inner, flags=re.S)
    out[name] = inner.strip()
open("build/page/icons.js", "w", encoding="utf-8").write("window.ICONS = " + json.dumps(out, ensure_ascii=False) + ";\n")
print("icons total", len(out))
# grain texture
rng = np.random.default_rng(7)
n = rng.normal(128, 38, (256, 256)).clip(0, 255).astype(np.uint8)
g = np.dstack([n, n, n, np.full_like(n, 255)])
Image.fromarray(g, "RGBA").save("build/page/img/grain.png")
print("grain ok")
