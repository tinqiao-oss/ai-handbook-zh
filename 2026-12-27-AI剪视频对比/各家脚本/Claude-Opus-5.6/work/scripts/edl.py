"""Edit decision list. All other scripts import this."""
FPS=30.0; SFPS=30000/1001
# (name, voice_in, voice_out) in source seconds; out start is computed from gaps
# voice in/out are the audible limits, pads are taken from the surrounding silence.
SEGS=[
 # id, src_in, src_out (src seconds incl. pad), out_in (seconds in final)
 ("A", 9.10, 15.46),     # 英伟达和SpaceX…AI服务器  (第3遍)
 ("S", 112.94, 116.96),  # 里面装着72颗GPU…三分之一   (片尾补录,第3遍)
 ("B", 32.18, 42.20),    # 为什么要上天…8倍 (第6遍起)
 ("C", 42.44, 44.86),    # 太空那么冷…热
 ("D", 45.08, 52.50),    # 因为太空里面没有空气…辐射出去
 ("E", 64.76, 95.40),    # 它还怕宇宙射线…在回答 + 收尾微笑
]
# desired silence between audible voice end of the previous and audible start of next
VOICE={"A":(9.20,15.39),"S":(113.04,116.86),"B":(32.28,42.09),"C":(42.54,44.78),"D":(45.16,52.39),"E":(64.86,94.01)}
START=0.10
GAP={"S":0.22,"B":0.34,"C":0.30,"D":0.27,"E":0.44}
TOTAL=61.44; NF=round(TOTAL*FPS)
def build():
    out=[]; prev_end=None
    for n,si,so in SEGS:
        vi,vo=VOICE[n]
        o_v = START if prev_end is None else prev_end+GAP[n]
        # snap so that out segment start is on a frame
        f0=round((o_v-(vi-si))*FPS); o_in=f0/FPS
        o_v=o_in+(vi-si)
        out.append(dict(id=n,src_in=si,src_out=so,out_in=o_in,voice_in=o_v,voice_out=o_v+(vo-vi)))
        prev_end=out[-1]["voice_out"]
    return out
EDL=build()
def src2out(t):
    for s in EDL:
        if s["src_in"]<=t<=s["src_out"]: return s["out_in"]+t-s["src_in"]
if __name__=="__main__":
    for s in EDL: print({k:(round(v,3) if isinstance(v,float) else v) for k,v in s.items()})
    for lab,t in [("为什么",32.28),("在合适",34.97),("同样",38.30),("太空那么冷",42.54),("因为太空",45.16),("热量",48.94),("它还怕",64.86),("一颗高能",66.16),("算出来",69.82),("所以",71.78),("按照马斯克",75.63),("我国",79.25),("2025",82.55),("已经在轨",86.12),("再过几年",89.36),("你问AI",90.24),("end",94.01)]:
        print(lab, round(src2out(t),3), 'beat', round(src2out(t)/0.48,2), 'bar', round(src2out(t)/1.92,2))
    print('frames',NF)
