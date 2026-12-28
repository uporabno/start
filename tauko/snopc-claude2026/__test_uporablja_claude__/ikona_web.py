from PIL import Image,ImageDraw
W='E:/GitHub/uporabno/start/tauko/snopc-claude2026/'
R='E:/GitHub/uporabno/razvoj/android/kotlin/Snopc-claude2026/app/src/main/res/'
print(open(R+'mipmap-anydpi-v26/ic_launcher.xml').read()); print(Image.open(W+'images/icon/snopc.png').size)
fg=Image.open(R+'drawable-nodpi/ikona_spredaj.png').convert('RGBA'); print(fg.size)
N=1024
st=[(0xF2,0xF3,0xF5),(0xCD,0xCF,0xD2),(0x9E,0xA4,0xAD)]
g=Image.new('RGBA',(256,256))
for x in range(256):
    for y in range(256):
        t=(x+y)/510*2; i=min(int(t),1); f=t-i
        g.putpixel((x,y),tuple(round(st[i][k]*(1-f)+st[i+1][k]*f) for k in range(3))+(255,))
g=g.resize((N,N),Image.BICUBIC)
f=round(N*108/72); s=fg.resize((f,f),Image.LANCZOS); o=(f-N)//2
g.alpha_composite(s.crop((o,o,o+N,o+N)))
m=Image.new('L',(N,N),0); ImageDraw.Draw(m).rounded_rectangle((0,0,N-1,N-1),round(N*.22),fill=255)
g.putalpha(m)
p=g.resize((256,256),Image.LANCZOS); p.save(W+'images/icon/snopc-2026.png',optimize=True)
p.save(W+'images/icon/snopc-2026.ico',sizes=[(16,16),(32,32),(48,48),(64,64)])
def uredi(f,z):
    s=open(W+f,encoding='utf-8',newline='').read().replace('\r\n','\n')
    for a,b in z:
        assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
    open(W+f,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
uredi('index.html',[
('href="images/icon/snopc.ico"','href="images/icon/snopc-2026.ico"'),
('<img src="images/icon/snopc.png" alt="Šnop\'c" class="header-icon">','<img src="images/icon/snopc.png" alt="Šnop\'c" class="header-icon ikona-retro"><img src="images/icon/snopc-2026.png" alt="Šnop\'c" class="header-icon ikona-nova" width="32" height="32">'),
('<img src="images/icon/snopc.png" alt="Logo" class="help-logo">','<img src="images/icon/snopc.png" alt="Logo" class="help-logo ikona-retro"><img src="images/icon/snopc-2026.png" alt="Logo" class="help-logo ikona-nova">')])
uredi('les.css',[
('.btn-sort .ikona-nova,body:not(.retro) .btn-sort .ikona-retro{display:none}\nbody:not(.retro) .btn-sort .ikona-nova{display:block}\n',
 '\n/* stare ikone ostanejo v pogledu Retro, nove (iz Android različice) so v novem */\nbody.retro .ikona-nova,body:not(.retro) .ikona-retro{display:none}\nbody:not(.retro) .header-icon.ikona-nova{width:32px;height:32px}\n')])
uredi('fx.css',[('  transform:translateX(-50%) perspective(900px) rotateX(24deg);','  /* 16px višje, ker nagib in debel spodnji rob mizo na videz spustita */\n  transform:translate(-50%,-16px) perspective(900px) rotateX(24deg);')])
