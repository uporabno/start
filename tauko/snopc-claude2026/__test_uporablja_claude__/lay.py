import sys
s=open('s_adutn.html',encoding='utf-8').read()
i=s.rindex("<script>\ndocument.addEventListener('DOMContentLoaded',()=>setTimeout(async"); s=s[:i]
if sys.argv[1]=='rez':
    s+='''<script>setTimeout(()=>{const m=()=>[...document.querySelectorAll('.container *')].filter(e=>!e.closest('.btn-sort')).map(e=>{const r=e.getBoundingClientRect();return [(e.id||e.className||e.tagName),r.x,r.y,r.width,r.height]});
const z=document.body.classList.contains('retro'),a=m();btnRetro.click();const b=m(),n=getComputedStyle(document.querySelector('.player-top')).backgroundImage.length;btnRetro.click();const c=m();
const d=(p,q)=>p.filter((x,i)=>x.slice(1).some((v,j)=>Math.abs(v-q[i][j+1])>.01)).map(x=>x[0]);
document.body.innerHTML='<pre>REZ '+JSON.stringify({zacetekRetro:z,elementov:a.length,razlika:d(a,b),nazaj:d(a,c),n,retro:document.body.classList.contains('retro')})+'</pre>'},500)</script></body></html>'''
else: s+="<script>setTimeout(()=>{btnRetro.click();%s},500)</script></body></html>"%sys.argv[1]
open(sys.argv[2],'w',encoding='utf-8').write(s)
