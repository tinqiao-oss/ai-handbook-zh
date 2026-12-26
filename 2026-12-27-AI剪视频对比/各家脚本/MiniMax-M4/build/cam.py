import json, os, subprocess, math
TL = json.load(open("build/timeline.json", encoding="utf-8"))
FPS = TL["fps"]; SF = TL["src_fps"]
os.makedirs("build/cam/wide", exist_ok=True); os.makedirs("build/cam/tall", exist_ok=True)
mapping = []
for p in TL["pieces"]:
    pid = p["id"]
    k0 = int(round(p["src_in"] * SF))          # desired first source frame
    start = k0 - 2
    ss = start / SF
    n = p["n"] + 4
    for kind, vf in [("wide", "scale=1920:1080:flags=lanczos"), ("tall", "crop=1215:2160:1427:0,scale=1080:1920:flags=lanczos")]:
        d = f"build/cam/{kind}/{pid}"
        os.makedirs(d, exist_ok=True)
        cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{ss:.6f}", "-i", "raw.mp4", "-an", "-frames:v", str(n), "-vf", vf, "-q:v", "2", "-start_number", "0", f"{d}/%05d.jpg"]
        subprocess.run(cmd, check=True)
        cnt = len([f for f in os.listdir(d) if f.endswith(".jpg")])
        print(pid, kind, "frames", cnt, flush=True)
    for i in range(p["n"]):
        src_frame = int(round((p["src_in"] + i / FPS) * SF))
        j = src_frame - start
        mapping.append({"f": p["f0"] + i, "p": pid, "j": j})
last = mapping[-1]
for i in range(TL["total_frames"] - len(mapping)):
    mapping.append({"f": last["f"] + 1 + i, "p": last["p"], "j": last["j"]})
json.dump(mapping, open("build/cam/map.json", "w"))
print("map entries", len(mapping), "max j", max(m["j"] for m in mapping))
