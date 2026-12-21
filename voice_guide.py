"""Optional guide track. Requires the UVR-MDX-NET-Inst_HQ_3 model as instrumental.onnx."""
import sys,subprocess,numpy as np
from scipy.fft import rfft,irfft
import onnxruntime as ort
if len(sys.argv)!=3: raise SystemExit("python voice_guide.py input.mp3 vocal.wav")
pcm=subprocess.check_output(['ffmpeg','-v','error','-i',sys.argv[1],'-vn','-ar','44100','-ac','2','-f','f32le','-'])
options=ort.SessionOptions();options.intra_op_num_threads=5
sess=ort.InferenceSession('instrumental.onnx',options,providers=['CPUExecutionProvider'])
inp=sess.get_inputs()[0]
print(ort.__version__,inp.name,inp.shape,flush=True)
N=6144;hop=1024;L=255*hop;pad=N//2
w=np.hanning(N+1).astype('f')[:-1]
raw=np.frombuffer(pcm,'<f').reshape(-1,2).T.copy()
s=raw.shape[1]
extra=24576;step=L-2*extra
y=np.pad(raw,((0,0),(extra+pad,L+pad)))
voc=np.zeros_like(raw)
for i in range(0,s,step):
 v=y[:,i:i+L+N]
 f=rfft(np.lib.stride_tricks.sliding_window_view(v,N,axis=1)[:,::hop,:]*w,axis=-1)
 z=f[:,:,:3072].transpose(0,2,1)
 a=np.stack([z.real,z.imag],axis=1).reshape(1,4,3072,256).copy()
 a[:,:,:3]=0
 inst=sess.run(None,{'input':a})[0].reshape(2,2,3072,256)
 f[:,:,:3072]-=1.022*(inst[:,0]+1j*inst[:,1]).transpose(0,2,1)
 f[:,:,3072:]=0
 block=irfft(f,n=N,axis=-1)*w
 out=np.zeros_like(v)
 for j in range(256):out[:,j*hop:j*hop+N]+=block[:,j]
 n=min(step,s-i)
 voc[:,i:i+n]=out[:,extra+pad:extra+pad+n]/(N/hop*.375)
 print(i,flush=True)
 
subprocess.run(['ffmpeg','-v','error','-n','-f','f32le','-ar','44100','-ac','1','-i','-','-c:a','pcm_f32le',sys.argv[2]],input=voc.mean(axis=0).astype('<f').tobytes(),check=True)

