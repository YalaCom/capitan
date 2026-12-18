import os,re,ctypes as C
from pathlib import Path
os.environ['EGL_PLATFORM']='surfaceless'
E=C.CDLL('libEGL.so.1');G=C.CDLL('libGLESv2.so.2')
I=C.c_int;P=C.c_void_p;U=C.c_uint;S=C.c_char_p
def use(d,n,r,*a):f=getattr(d,n);f.argtypes=a;f.restype=r;return f
display=use(E,'eglGetDisplay',P,P)(None)
a,b=I(),I()
assert use(E,'eglInitialize',I,P,C.POINTER(I),C.POINTER(I))(display,C.byref(a),C.byref(b))
assert use(E,'eglBindAPI',I,U)(0x30a0)
config=P();n=I()
attrs=(I*13)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
assert use(E,'eglChooseConfig',I,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(display,attrs,C.byref(config),1,C.byref(n)) and n.value
ctx=use(E,'eglCreateContext',P,P,P,P,C.POINTER(I))(display,config,None,(I*3)(0x3098,2,0x3038))
assert ctx and use(E,'eglMakeCurrent',I,P,P,P,P)(display,None,None,ctx)
def check_status(obj, name, prop):
 out=I()
 use(G,'glGet'+name+'iv',None,U,U,C.POINTER(I))(obj,prop,C.byref(out))
 if not out.value:
  log=C.create_string_buffer(4096)
  use(G,'glGet'+name+'InfoLog',None,U,I,C.POINTER(I),C.c_char_p)(obj,4096,None,log)
  raise RuntimeError(log.value.decode())
def compile(kind,src):
 sh=use(G,'glCreateShader',U,U)(kind)
 texts=(S*1)(src.encode())
 use(G,'glShaderSource',None,U,I,C.POINTER(S),C.POINTER(I))(sh,1,texts,None)
 use(G,'glCompileShader',None,U)(sh)
 check_status(sh,'Shader',0x8b81)
 return sh
script=(Path(__file__).parent/'world.js').read_text()
def snippet(n):return re.search(r'const '+n+r"=([`'])(.*?)\1;",script,re.S)[2]
for vert,frag in [('vs','fs'),('skyVs','skyFs')]:
 prog=use(G,'glCreateProgram',U)()
 for k,n in [(0x8b31,vert),(0x8b30,frag)]:
  use(G,'glAttachShader',None,U,U)(prog,compile(k,snippet(n)))
 use(G,'glLinkProgram',None,U)(prog)
 check_status(prog,'Program',0x8b82)
 print('PASS: linked',vert,frag)
