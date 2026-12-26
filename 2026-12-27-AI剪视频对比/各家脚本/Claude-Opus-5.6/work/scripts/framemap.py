"""out frame -> source frame (1:1 inside each segment, sync error centred, no duplicated frames)"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from edl import EDL, NF, FPS, SFPS
def build():
    starts=[round(s["out_in"]*FPS) for s in EDL]+[NF]; m=[]
    for s,n0,n1 in zip(EDL,starts,starts[1:]):
        nm=(n0+n1)//2; f_mid=round((s["src_in"]+(nm/FPS-s["out_in"]))*SFPS)
        for n in range(n0,n1): m.append(f_mid+n-nm)
    return m
MAP=build()
if __name__=="__main__":
    print(len(MAP), MAP[:3], MAP[-3:]); starts=[round(s["out_in"]*FPS) for s in EDL]
    for s,n0 in zip(EDL,starts):
        err=[(MAP[n]/SFPS-(s["src_in"]+n/FPS-s["out_in"]))*1000 for n in range(n0,min(NF,n0+ int((s["src_out"]-s["src_in"])*30)))]
        print(s["id"], n0, "sync err ms min/max %.1f %.1f"%(min(err),max(err)))
