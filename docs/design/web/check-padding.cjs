const { chromium } = require('E:/crichere-mvp/web-viewer/node_modules/playwright');
const fs=require('fs'),path=require('path');
const root=process.argv[2], only=process.argv[3];
(async()=>{
 const b=await chromium.launch();
 const out=[];
 for(const w of fs.readdirSync(root).filter(d=>/^W\d$/.test(d)&&(!only||d===only))){
  const p=path.join(root,w,'project');
  const cj=JSON.parse(fs.readFileSync(path.join(p,'canvas.json'),'utf8'));
  for(const f of fs.readdirSync(p).filter(f=>f.endsWith('.dc.html'))){
   const bd=(cj.boards||cj.artboards||{})[f]||{}; 
   const pg=await b.newPage({viewport:{width:bd.w||1280,height:bd.h||900}});
   await pg.goto(require('url').pathToFileURL(path.join(p,f)).href);
   await pg.waitForTimeout(400);
   const r=await pg.evaluate(()=>{
    const res=[];
    const vis=c=>c&&c!=='transparent'&&!/rgba\(\d+, \d+, \d+, 0\)/.test(c);
    for(const el of document.querySelectorAll('body *')){
     const cs=getComputedStyle(el);
     const hasBg=vis(cs.backgroundColor), hasBd=parseFloat(cs.borderLeftWidth)>0&&vis(cs.borderLeftColor)&&parseFloat(cs.borderRightWidth)>0;
     if(!hasBg&&!hasBd) continue;
     if(el.closest('.ic')||el.classList.contains('ic')) continue;
     const er=el.getBoundingClientRect(); if(er.width<2||er.height<2) continue;
     // text nodes not in icons, not inside a descendant that itself has bg/border
     const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
     let L=1e9,R=-1e9,T=1e9,B=-1e9,txt='';
     while(walker.nextNode()){const n=walker.currentNode; if(!n.textContent.trim())continue;
      let a=n.parentElement, skip=false;
      while(a&&a!==el){ if(a.classList.contains('ic')){skip=true;break;} const s=getComputedStyle(a); if(vis(s.backgroundColor)||(parseFloat(s.borderLeftWidth)>0&&vis(s.borderLeftColor))){skip=true;break;} a=a.parentElement;}
      if(skip)continue;
      const rg=document.createRange(); rg.selectNodeContents(n);
      for(const q of rg.getClientRects()){ if(q.width<1)continue; L=Math.min(L,q.left);R=Math.max(R,q.right);T=Math.min(T,q.top);B=Math.max(B,q.bottom);} txt+=n.textContent.trim()+' ';}
     if(R<0) continue;
     const l=L-er.left, r=er.right-R, t=T-er.top, bo=er.bottom-B;
     const minH=Math.min(l,r), minV=Math.min(t,bo);
     // flag: text touching/overflowing horizontally, or vertically
     if(minH<6 || minV< -1){
      const id=el.tagName.toLowerCase()+(el.className&&typeof el.className==='string'?'.'+el.className.trim().split(/\s+/).join('.'):'');
      res.push({id,txt:txt.trim().slice(0,40),l:Math.round(l),r:Math.round(r),t:Math.round(t),b:Math.round(bo),w:Math.round(er.width),h:Math.round(er.height)});
     }
    }
    return res;});
   for(const x of r) out.push({w,f,...x});
   await pg.close();
  }
 }
 await b.close();
 fs.writeFileSync('pad.json',JSON.stringify(out,null,1));
 const g={}; for(const x of out){const k=x.w+' '+x.id; (g[k]=g[k]||[]).push(x);}
 for(const k of Object.keys(g)){const x=g[k][0]; console.log(k,'x'+g[k].length,'|',JSON.stringify(x.txt),'l',x.l,'r',x.r,'t',x.t,'b',x.b,'w',x.w,'h',x.h,'|',[...new Set(g[k].map(y=>y.f))].join(','));}
})();
