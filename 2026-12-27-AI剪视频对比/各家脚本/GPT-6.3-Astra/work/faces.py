import subprocess,os
os.makedirs('work/speaker',exist_ok=True)
for start,end in [(1,5),(31.9,35.4),(42,45.6),(64.55,66.7),(75.25,77.65),(78.8,81.2),(88.85,94.6)]:
 a=int(start*30000/1001)
 subprocess.run(['ffmpeg','-y','-v','error','-ss',str((a-.2)*1001/30000),'-i','raw.mp4','-vf','crop=1800:2160:1070:0,scale=1500:1800:in_color_matrix=bt709:out_color_matrix=bt601:flags=lanczos,format=yuvj444p','-frames:v',str(int((end-start)*30)+2),'-q:v','2','-start_number',str(a),'work/speaker/%04d.jpg'],check=True)
