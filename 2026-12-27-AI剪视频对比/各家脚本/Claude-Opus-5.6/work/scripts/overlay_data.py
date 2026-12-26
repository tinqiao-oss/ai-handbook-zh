"""subtitles (out seconds), anchors and presenter track -> comp/overlay/data.js"""
import json, glob, os, sys
sys.path.insert(0,'work/scripts')
import timeline as TL
from edl import NF
SUBS=[
 (0.00,1.12,"英伟达和SpaceX"),(1.12,3.24,"要一起把{AI机房}送上太空"),(3.34,4.50,"两家一起设计了"),(4.50,6.36,"一台能上天的{AI服务器}"),
 (6.50,8.18,"里面装着{72颗GPU}"),(8.22,10.44,"体积只有地面版的{三分之一}"),(10.64,11.46,"为什么要上天？"),(11.50,13.18,"因为AI太{费电}了"),
 (13.34,14.46,"在合适的轨道上"),(14.58,16.46,"太阳{几乎全天}都照得到"),(16.68,18.06,"同样的一块太阳能板"),(18.16,20.56,"发电量最高能到地面的{8倍}"),
 (20.75,21.52,"太空那么冷"),(21.56,23.08,"它最怕的居然是{热}"),(23.26,24.62,"因为太空里面{没有空气}"),(24.72,26.94,"风扇你转得再快 也没有用"),
 (27.04,28.92,"热量只能靠大块的{散热板}"),(29.00,30.62,"一点一点地{辐射}出去"),(30.95,32.16,"它还怕{宇宙射线}"),(32.24,33.76,"一颗高能粒子打进芯片"),
 (33.78,35.84,"就有可能把{0变成1}"),(35.92,37.78,"算出来的结果也就{错}了"),(37.88,40.14,"所以它必须要能{发现}自己的错误"),(40.18,41.48,"然后自己{恢复}"),
 (41.72,42.90,"按照马斯克的说法"),(43.02,45.18,"它最早是{2027年}发射"),(45.34,46.26,"我国当然也在做"),(46.33,48.56,"之江实验室的{三体计算星座}"),
 (48.64,49.60,"2025年5月"),(49.60,52.06,"就已经把{12颗}计算卫星送上了天"),(52.20,52.98,"已经在轨道上"),(52.98,55.32,"跑起了{10个}AI模型和应用"),
 (55.44,56.26,"再过几年"),(56.33,57.36,"你问AI的一句话"),(57.38,58.04,"就有可能是"),(58.04,60.40,"头顶上的{一颗卫星}在回答"),
]
if __name__=='__main__':
    an={os.path.basename(f)[:-5]:json.load(open(f)) for f in glob.glob('work/renders/anchors/*.json')}
    d=dict(nf=NF,subs=SUBS,anch=an,pres=[[round(x,3) for x in TL.presenter(n)] for n in range(NF)])
    ic={os.path.basename(f)[:-4]:open(f,encoding='utf8').read().split('-->')[-1].strip() for f in glob.glob('assets/icons/*.svg')}
    d['icons']=ic
    open('comp/overlay/data.js','w',encoding='utf8').write('window.D='+json.dumps(d,ensure_ascii=False)+';')
    m=max(len(s[2].replace('{','').replace('}','')) for s in SUBS); print('subs',len(SUBS),'longest',m,'icons',len(ic),'anchors',list(an))
    for a,b in zip(SUBS,SUBS[1:]): assert a[1]<=b[0]+1e-6,(a,b)
