import ctypes,struct,sys,os,numpy as np,zstandard as Z,time
L=ctypes.CDLL('/tmp/luna/work/rdo/libopt.so'); L.optimiza.argtypes=[ctypes.c_void_p,ctypes.c_int,ctypes.c_int,ctypes.c_float,ctypes.c_int]; L.decodifica.argtypes=[ctypes.c_void_p,ctypes.c_int,ctypes.c_int,ctypes.c_void_p]
def lee(f):
    b=open(f,'rb').read(); h=struct.unpack('<6I',b[:24]); return h,np.frombuffer(bytearray(Z.ZstdDecompressor().decompress(b[24:],max_output_size=h[5])),np.uint8)
def comp(d):
    p=Z.ZstdCompressionParameters.from_level(22,window_log=27 if len(d)>1<<23 else 0,write_content_size=1,enable_ldm=len(d)>1<<23); return Z.ZstdCompressor(compression_params=p).compress(d.tobytes())
def rdo(d,fm,lam,W=768):
    d=d.copy(); al=fm==31; L.optimiza(d.ctypes.data,len(d)//(16 if al else 8),int(al),lam,W); return d
def deco(d,fm,w,h):
    al=fm==31; bw=(w+3)//4; bh=(h+3)//4; n=bw*bh; o=np.zeros((n,64),np.uint8); L.decodifica(d.ctypes.data,n,int(al),o.ctypes.data); o=o.reshape(bh,bw,4,4,4).transpose(0,3,1,2,4).reshape(bh*4,bw*4,4); return o[:h,:w]
