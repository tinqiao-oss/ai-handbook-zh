from film import *
import subprocess,time
args=['ffmpeg','-v','warning','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-framerate','30','-i','-','-i','work/program.wav','-map','0:v','-map','1:a','-vf','scale=1080:1920:flags=lanczos+accurate_rnd:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1','-c:v','h264_nvenc','-preset','p7','-profile:v','high','-level:v','4.2','-tune','hq','-rc','vbr','-b:v','13M','-maxrate','22M','-bufsize','32M','-cq','16','-g','60','-bf','3','-rc-lookahead','28','-spatial_aq','1','-aq-strength','7','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-fps_mode','cfr','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','-metadata','title=AI 机房上太空','final.mp4']
p=subprocess.Popen(args,stdin=subprocess.PIPE)
start=time.perf_counter()
try:
 for f in range(length):
  shot(f)
  p.stdin.write(swap())
  if f%120==0:print(f,'/',length,'%.1fs'%(time.perf_counter()-start),flush=True)
finally:
 p.stdin.close();res=p.wait()
 assert res==0,res
print('completed',time.perf_counter()-start,flush=True)
