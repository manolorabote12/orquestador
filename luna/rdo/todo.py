import sys; sys.path.insert(0,'/tmp/luna/work/rdo'); from rdo import *; from multiprocessing import Pool; import glob
# uso: todo.py [carpeta o archivos]; marca: cuarto entero de la cabecera con el bit 0x100 no se toca; lista de hechos aparte
H='/tmp/luna/work/rdo/hechos.txt'
def uno(f):
    try:
        z0=os.path.getsize(f); h,d=lee(f)
        if h[3] not in (30,31): return f,z0,z0,0
        e=rdo(d,h[3],240 if '/anim/' in f else 110); c=comp(e)
        if len(c)+24>=z0: return f,z0,z0,0
        b=struct.pack('<6I',*h)+c; open(f+'.t','wb').write(b); os.replace(f+'.t',f); return f,z0,len(b),0
    except Exception as x: return f,0,0,str(x)
if __name__=='__main__':
    he=set(tuple(l.split()) for l in open(H)) if os.path.exists(H) else set()
    fs=sys.argv[1:] or sorted(glob.glob('/tmp/luna/src/assets/**/*.etx',recursive=True)); fs=[f for f in fs if (f,str(os.path.getsize(f))) not in he]; a=b=0
    with Pool(2) as p, open(H,'a') as o:
        for f,x,y,m in p.imap_unordered(uno,fs):
            a+=x;b+=y
            if m: print('MAL',f,m)
            else: o.write(f'{f} {os.path.getsize(f)}\n'); o.flush()
    print('antes %.1f MB ahora %.1f MB (%d)'%(a/1048576,b/1048576,len(fs)))
