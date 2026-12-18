"""Browser regression using Linux WebKitGTK 4.1 and a temporary profile.
Run from a graphical Linux session or under Xvfb. No third-party Python modules.
"""
from ctypes import *
import sys,time,os,tempfile,json
# The browser profile is disposable. Never write fixtures to a player profile.
profile=tempfile.TemporaryDirectory()
for k in ['DATA','CACHE','CONFIG']:os.environ['XDG_'+k+'_HOME']=profile.name+'/'+k
from pathlib import Path
gtk=CDLL('libgtk-3.so.0')
web=CDLL('libwebkit2gtk-4.1.so.0')
P=c_void_p;S=c_char_p;I=c_int;U=c_uint
def call(lib,n,t,*params):
 f=getattr(lib,n);f.argtypes=params;f.restype=t;return f
call(gtk,'gtk_init',None,P,P)(None,None)
win=call(gtk,'gtk_window_new',P,I)(0)
view=call(web,'webkit_web_view_new',P)()
call(gtk,'gtk_window_set_default_size',None,P,I,I)(win,1140,716)
call(gtk,'gtk_container_add',None,P,P)(win,view)
call(gtk,'gtk_widget_show_all',None,P)(win)
call(gtk,'gtk_widget_grab_focus',None,P)(view)
def load(url):
 call(web,'webkit_web_view_load_uri',None,P,S)(view,url.encode())
def advance(t):
 end=time.time()+t
 while time.time()<end:
  gtk.gtk_main_iteration_do(0)
  time.sleep(.002)
def js(code):
 done=[]
 @CFUNCTYPE(None,P,P,P)
 def cb(o,r,_):
  err=c_void_p()
  val=call(web,'webkit_web_view_evaluate_javascript_finish',P,P,P,P)(o,r,byref(err))
  if not val:
   done.append('ERR '+cast(err,POINTER(S))[1].decode());return
  done.append(call(web,'jsc_value_to_string',S,P)(val).decode())
 call(web,'webkit_web_view_evaluate_javascript',None,P,S,c_long,S,S,P,P,P)(view,code.encode(),-1,None,None,None,cb,None)
 started=time.time()
 while not done:
  advance(.01)
  if time.time()-started>120:raise TimeoutError(code[:60])
 return done[0]
def state():
 print(js("JSON.stringify(document.querySelector('#world')?.dataset)+' '+document.body.innerText.slice(0,395)"),flush=True)
def ready():
 advance(.35)
 for i in range(70):
  if js("document.querySelector('#world')?.dataset.frame")== "ready":break
  advance(.12)
 advance(.65)
 state()
if 'NO_WEBGL' in os.environ:
 settings=call(web,'webkit_web_view_get_settings',P,P)(view)
 call(web,'webkit_settings_set_enable_webgl',None,P,I)(settings,0)

src=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?diagnostics=1'
if '--low' in sys.argv:src+='&graphics=low'
load(src)
ready()
def run(s):
 v=js(s)
 if v.startswith('ERR'):raise AssertionError(v)
 return v
def pose():return [float(v) for v in run('document.querySelector("#world").dataset.position').split(',')]
def key(k,down):
 run("document.body.dispatchEvent(new KeyboardEvent('key"+('down' if down else 'up')+"',{key:'"+k+"',code:'Key"+k.upper()+"',bubbles:true}))")
def press(k):key(k,True);key(k,False)
def wait(cond,limit=145):
 start=time.time()
 while not cond():
  advance(.035)
  if time.time()-start>limit:
   state();print(pose());raise AssertionError('timeout')
def turn(yaw):
 dx=round((yaw-pose()[2])/.0049)
 # Synthetic backup mouse drag on the live canvas.
 run("""(()=>{const c=document.querySelector('#world'); for(const [type,clientX] of [['pointerdown',460],['pointermove',460+%d],['pointerup',460+%d]])c.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerType:'mouse',altKey:true,clientX,clientY:280,pointerId:1}));})()"""%(dx,dx))
 wait(lambda:abs(pose()[2]-yaw)<.01)
def walk(k,index,dest):
 q=pose();direction=1 if dest>q[index] else -1
 key(k,True)
 try:wait(lambda:(pose()[index]-dest)*direction>=-.16)
 finally:key(k,False)
 advance(.24);print(k,dest,pose())
def click(sel):run('document.querySelector(\''+sel+'\').click()')
def interior():return run('document.querySelector("#world").dataset.interior||"out"')
def near():return run('document.querySelector("#world").dataset.near')
def check():return run('document.body.innerText')
def enter():
 print(pose(),near());press('e');wait(lambda:interior()!='out');advance(.38);state()
def mira():
 turn(-.29);walk('w',1,3.0);assert near()=='mira';enter()

def slot():return run('localStorage.getItem("capitan-harbor-save-v1")')
def qty(n):
 run('''(()=>{let s=document.querySelector('[data-qty]');s.value='%d';s.dispatchEvent(new Event('change',{bubbles:true}))})()'''%n)
def tab():press('Tab')
def exitMenu():
 press('Escape');press('Escape')
def leave():
 walk('s',1,3.8);assert near()=='leave';press('e');wait(lambda:interior()=='out')
# Existing v1 state with a business and daily delivery.
run("""(()=>{const v=Game.fresh(2187);v.money=567;v.skills.bargain=true;v.owned.hotel=1;v.contracts.mira=true;v.level=3;
localStorage.setItem('capitan-harbor-save-v1',JSON.stringify(v))})()""")
old=slot();load(src);ready()
assert slot()==old and '567' in check()

assert json.loads(slot())['day']==1
turn(.32);turn(-.29);press('m');advance(.26);press('m')
mira()
walk('w',1,-1.23)
key('w',True);advance(.85);key('w',False)
assert pose()[1]>-2 and near()=='mira'
press('e');wait(lambda:'Попрощаться' in check());advance(.64);press('2');assert 'партию' in check()
press('1');qty(5);advance(.55);state();assert 'опт 4%' in check() and 'маржа' in check()
click('[data-action=buy]');assert json.loads(slot())['stats']['buy']==5
exitMenu();leave()
turn(0);walk('s',1,3.54);walk('d',0,1.96);walk('w',1,-5.62);walk('d',0,5.83)
assert near()=='market'
enter();walk('w',1,-1.67);assert near()=='market'
press('e');press('1');qty(5);state();click('[data-action=sell]')
assert json.loads(slot())['stats']['sell']==5
click('[data-action=day]')
saved=slot()
assert json.loads(saved)['money']==654 and json.loads(saved)['lastDay']['deliver']==6
assert json.loads(saved)['day']==2
print('after day:',saved[:100]);load(src);ready()
assert saved==slot() and 'День 2' in check()
load(src+'&preview');ready();tab();click('[data-action=day]')
assert saved==slot();print('PASS: E2E, old save unchanged after reload and preview')

load(src+'&preview');ready()
turn(0)
walk('w',1,5.63)
walk('a',0,-9.12)
print(near())
assert near()=='aboard'
turn(-1.57);advance(.8)
press('e')
wait(lambda:pose()[0]<-13.45 and abs(pose()[2])<.01)
advance(.97);state()
walk('w',1,3.54)
assert run("document.getElementById('world').dataset.view")=='first'
advance(.47)
walk('s',1,5.55)
assert near()=='ashore'
press('e')
wait(lambda:pose()[0]>-9.29)
state();print('PASS: pier, gangway, cabin and return')

if js("document.getElementById('world').dataset.renderer")== 'three':
 run("""(()=>{const c=document.getElementById('world'),g=c.getContext('webgl2')||c.getContext('webgl');
 g.getExtension('WEBGL_lose_context').loseContext()})()""")
 wait(lambda:'software' in js('World.diagnostics()'))
 assert slot()==saved
 print('PASS: context lost, software active, save protected')
