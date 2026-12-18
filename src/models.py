"""Generate the harbour's joint meshes and mackerel as a portable glTF 2.0 binary."""
from math import sin,cos,pi,sqrt
import struct,json
from pathlib import Path
out={'asset':{'version':'2.0','generator':'Capitan | Quay workshop'},'scene':0,'scenes':[{'nodes':[]}],
     'meshes':[],'nodes':[],'accessors':[],'bufferViews':[]}
binary=bytearray()
P=[];C=[];I=[]
def acc(data,n):
    i=len(out['accessors']); typ='f' if n==3 else 'H'
    data=list(data)
    nums=[v for row in data for v in row] if n==3 else data
    raw=struct.pack('<'+str(len(nums))+typ,*nums)
    out['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(raw)))
    binary.extend(raw+b'\0'*(-len(raw)%4))
    a=dict(bufferView=i,componentType=5126 if n==3 else 5123,count=len(data),type='VEC3' if n==3 else 'SCALAR')
    if n==3:a.update(min=list(map(min,zip(*data))),max=list(map(max,zip(*data))))
    out['accessors'].append(a);return i
def export(name):
    n=[[0.,0.,0.] for p in P]
    for j in range(0,len(I),3):
        a,b,c=[P[i] for i in I[j:j+3]]
        u=[x-y for x,y in zip(b,a)];v=[x-y for x,y in zip(c,a)]
        for i in I[j:j+3]:
            for k in range(3):n[i][k]+=u[k-2]*v[k-1]-u[k-1]*v[k-2]
    n=[[v/(sqrt(sum(x*x for x in row)) or 1) for v in row] for row in n]
    m=len(out['nodes']);out['scenes'][0]['nodes'].append(m)
    out['nodes'].append(dict(name=name,mesh=m))
    out['meshes'].append(dict(name=name,primitives=[dict(attributes=dict(POSITION=acc(P,3),NORMAL=acc(n,3),COLOR_0=acc(C,3)),indices=acc(I,1))]))
    I.clear();P.clear();C.clear()
def rgb(s):return [(x/255)**2.2 for x in bytes.fromhex(s)]
def shape(rows,color,count=14,tilt=0,axis=False):
    for j,(x,y,z,rx,rz) in enumerate(rows):
        offset=len(P)
        for k in range(count):
            a=2*pi*k/count
            u,v=rx*cos(a),rz*sin(a)
            P.append((y,x+u,z+v) if axis else (x+u,y+tilt*u,z+v))
            C.append(rgb(color(a,j) if callable(color) else color))
            if j:
                p=offset+k;q=offset+(k+1)%count
                ids=[p-count,p,q,p-count,q,q-count]
                I.extend(ids[::-1] if axis else ids)
def oval(x,y,z,w,h,d,col,sl=0,N=12):
    shape([(x,y-h*cos(pi*i/6),z,w*sin(pi*i/6),d*sin(pi*i/6)) for i in range(7)],col,N,sl)
def loft(profile,c,n=18):shape([(0,y,z,w,d) for y,w,d,z in profile],c,n)
def band(y,w,d,h,col,z=0):loft([(y,w*.97,d*.97,z),(y+.004,w,d,z),(y+h,w,d,z),(y+h+.004,w*.98,d*.98,z)],col)
navy='1c3847';ink='182532';brass='db9a45';boot='734332';linen='fcf0d7'
for role,top,skin,hair in [('Skipper','d07c31','c8845c','3c2826'),('Mira','df623a','d69370','512a23'),('Man','497883','b97951','382723'),('Woman','ea956b','e9ae83','734337')]:
    female=role in ('Mira','Woman');hero=role=='Skipper'
    # fitted coat and collar
    loft([(-.08,.12,.08,0),(-.07,.188,.115,0),(.01,.197,.125,0),(.04,.185,.12,0),(.15,.168 if female else .19,.123,0),(.28,.212,.142,-.008),(.38,.233,.136,0),(.44,.193,.108,0),(.476,.115,.08,0),(.478,.06,.045,0)],top,24)
    band(.414,.125,.11,.08,ink if hero else linen)
    oval(0,.485,0,.074,.108,.073,skin)
    band(-.042,.201,.128,.021,'984f2b' if hero else top)
    for i in [-1,1]:
        oval(i*.212,.363,0,.085,.081,.104,top)
        if hero:
            oval(i*.124,.258,.108,.035,.206,.037,boot,-i*.17)
            oval(i*.151,.291,-.101,.027,.154,.031,boot)
            oval(i*.14,.257,-.122,.027,.018,.019,brass)
    if hero:
        # roll-top canvas bag, flap, bedroll, straps and buckle
        loft([(.012,.103,.059,.168),(.032,.15,.091,.168),(.09,.164,.094,.168),(.29,.156,.085,.168),(.355,.142,.074,.165),(.38,.065,.037,.157)],'375554')
        oval(0,.307,.223,.171,.089,.056,'537068')
        oval(0,.367,.169,.207,.047,.061,'aa8056')
        for side in [-1,1]:
            oval(side*.092,.25,.261,.019,.112,.018,boot)
            oval(side*.092,.228,.275,.023,.02,.008,brass)
            oval(side*.112,.374,.169,.014,.049,.063,boot)
            oval(side*.153,.118,.165,.044,.08,.063,navy)
        oval(0,.11,.242,.112,.059,.031,navy)
        oval(0,.124,.273,.026,.026,.006,'cfaa63')
    if role=='Mira':
        loft([(-.15,.202,.125,0),(-.04,.205,.135,0),(.13,.197,.147,-.008),(.31,.236,.163,-.009)],'205458')
        for i in [-1,1]:
            oval(i*.108,.357,-.105,.019,.101,.027,'236269')
            oval(i*.109,.294,-.142,.013,.013,.009,brass)
        band(.05,.21,.15,.017,linen)
    export(role+'Body')
    # head relative to the neck
    loft([(-.11,.02,.04,-.045),(-.1,.052,.066,-.037),(-.064,.084,.093,-.021),(-.026,.111,.109,-.01),(.021,.116,.116,0),(.078,.12,.115,.003),(.14,.099,.098,.006),(.173,.052,.055,.01),(.178,0,0,.01)],skin,28)
    for i in [-1,1]:
        oval(i*.113,0,0,.019,.039,.026,skin)
        oval(i*.12,.008,-.012,.011,.023,.015,'b66a4b')
        if female:oval(i*.124,-.035,-.007,.012,.017,.011,'ffbe52')
        oval(i*.047,.057,-.106,.032,.0065,.007,hair,-i*.14)

    oval(0,.003,-.114,.013,.037,.014,skin)
    oval(0,-.017,-.127,.019,.013,.014,skin)

    oval(0,.11,.012,.13,.099,.131,hair)
    oval(0,.037,.061,.123,.114,.088,hair)
    for i in [-1,1]:
        oval(i*.104,.072,-.033,.021,.063,.056,hair)
    if female:
        oval(0,.127,.129,.095,.102,.084,hair)
        oval(-.043,.121,-.078,.09,.04,.055,hair,.4)
        oval(.082,.109,-.063,.059,.033,.058,hair,-.66)
        for i in [-1,1]:oval(i*.11,.028,-.046,.012,.07,.017,hair)
        if role=='Mira':
            band(.136,.134,.142,.024,'e85833',.012)
            for i in range(10):oval(.132*sin(i*.62),.148,.012+.14*cos(i*.62),.005,.005,.006,linen)
    else:
        if hero:
            oval(0,.156,0,.146,.076,.143,navy)
            band(.106,.14,.139,.043,ink)
            oval(0,.116,-.113,.138,.016,.091,navy)
            band(.145,.141,.143,.009,'cb9348')
            oval(0,.17,-.135,.024,.021,.008,brass)
        for i in [-1,1]:
            oval(i*.079,-.053,-.073,.022,.054,.03,hair,i*.75)
            oval(i*.024,-.042,-.119,.028,.009,.009,hair,-i*.22)
        oval(0,-.091,-.064,.074,.036,.053,hair)
    export(role+'Head')
    for part,c,profile in [('Sleeve',top,[(-1,.055,.057,0),(-.91,.068,.071,0),(-.28,.083,.086,0),(0,.068,.07,0),(.13,.015,.02,0)]),('Wrist',skin,[(-1,.042,.043,0),(-.59,.05,.05,0),(-.28,.059,.06,0),(.04,.054,.056,0),(.14,.035,.03,0)])]:
        loft(profile,c,12)
        if part=='Sleeve':band(-.99,.068,.071,.085,linen if not hero else 'a35624')
        export(role+part)
    oval(0,-.021,0,.039,.047,.049,skin)
    for k in range(4):oval(.003,-.069,-.031+k*.021,.015,.037+.006*sin(k),.011,skin)
    oval(.018,-.028,-.036,.022,.048,.024,skin)
    export(role+'Hand')
for i in [-1,1]:
    oval(i*.046,.022,-.108,.023,.013,.009,linen)
    oval(i*.046,.022,-.115,.011,.012,.006,'2e3934')
    oval(i*.046-.003,.026,-.121,.003,.003,.002,'ffffff')
export('Eyes')
oval(0,0,0,.033,.005,.004,'6b3029')
oval(0,-.007,.001,.024,.004,.004,'bd614f')
export('Mouth')
loft([(-1.06,.062,.07,0),(-.94,.081,.084,0),(-.54,.085,.094,0),(-.15,.106,.114,0),(.07,.1,.112,0),(.16,.05,.061,0)],'2a455b')
export('Jeans')
loft([(-1,.067,.067,0),(-.77,.061,.069,0),(-.44,.075,.088,.012),(-.18,.081,.083,0),(.04,.071,.074,0)],navy)
export('Shin')
loft([(-.105,.065,.126,-.05),(-.093,.082,.141,-.05),(-.069,.082,.139,-.05)],ink)
loft([(-.073,.081,.141,-.05),(-.023,.078,.134,-.047),(.017,.072,.089,-.014),(.065,.073,.079,0)],boot)
band(.036,.076,.081,.021,'a66940')
export('Boot')
def fishcolor(a,j):
    return '334e67' if sin(a)<-.67 else ('55999c' if sin(a)<-.21 else ('ccdace' if sin(a)<.43 else 'faf3d8'))
shape([(0,x,0,r*.58,r) for x,r in [(-.28,.002),(-.233,.043),(-.166,.068),(-.09,.076),(.01,.069),(.129,.043),(.19,.012),(.22,.009)]],fishcolor,18,axis=True)
for i in [-1,1]:
    oval(.237,.001,.031*i,.059,.007,.026,'54768a')
    oval(-.217,.028,i*.02,.014,.005,.014,ink)
    oval(-.219,.032,i*.02,.004,.002,.004,linen)
    oval(-.08,.038,i*.037,.046,.006,.018,'749097')
for j in range(11):oval(-.136+j*.022,.035-j*.0012,-.026,.004,.002,.007,navy)
export('Mackerel')
out['buffers']=[dict(byteLength=len(binary))]
text=json.dumps(out,separators=(',',':')).encode();text+=b' '*(-len(text)%4)
data=struct.pack('<4sII',b'glTF',2,28+len(text)+len(binary))+struct.pack('<I4s',len(text),b'JSON')+text+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(Path(__file__).parent/'assets'/'quay.glb').write_bytes(data)
