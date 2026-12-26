import json, os, re, glob
print(open("build/cam.log", encoding="utf-8-sig").read())
m = json.load(open("build/cam/map.json"))
open("build/page/map.js", "w", encoding="utf-8").write("window.CAMMAP = " + json.dumps(m) + ";\n")
print("map", len(m))
# icons -> icons.js
out = {}
for fn in sorted(glob.glob("assets/icons/*.svg")):
    name = os.path.basename(fn)[:-4]
    s = open(fn, encoding="utf-8").read()
    inner = re.sub(r"^.*?<svg[^>]*>", "", s, flags=re.S)
    inner = re.sub(r"</svg>\s*$", "", inner, flags=re.S)
    inner = re.sub(r"<!--.*?-->", "", inner, flags=re.S)
    out[name] = inner.strip()
open("build/page/icons.js", "w", encoding="utf-8").write("window.ICONS = " + json.dumps(out, ensure_ascii=False) + ";\n")
print("icons", len(out), sorted(out.keys()))
