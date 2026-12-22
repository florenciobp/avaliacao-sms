/* Saída dos modelos: páginas para PDF (impressão) e DOCX editável. Sem bibliotecas externas. */
window.AVSMS_SAIDA=(()=>{
'use strict';
const e=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const x=s=>e(String(s==null?'':s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,''));
const br=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const nl=s=>e(s).replace(/\r?\n/g,'<br>');
const linhas=s=>String(s||'').split(/\r?\n/).map(t=>t.replace(/^\s*[•\-–*]\s*/,'').trim()).filter(Boolean);
const url=p=>new URL(p,document.baseURI).href;
const carregar=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Imagem inválida'));i.src=src;});

/* ---------- marcações: desenhadas sobre uma cópia; o original nunca muda ---------- */
function desenhar(g,m,W,H){
  const lw=Math.max(3,Math.round(Math.max(W,H)*.006));g.lineWidth=lw;g.strokeStyle=g.fillStyle='#E30613';g.lineCap=g.lineJoin='round';
  const a=m.x1*W,b=m.y1*H,c=m.x2*W,d=m.y2*H;
  if(m.t==='ret')g.strokeRect(Math.min(a,c),Math.min(b,d),Math.abs(c-a),Math.abs(d-b));
  else if(m.t==='cir'){g.beginPath();g.ellipse((a+c)/2,(b+d)/2,Math.abs(c-a)/2,Math.abs(d-b)/2,0,0,7);g.stroke();}
  else if(m.t==='seta'){const h=lw*4.5,an=Math.atan2(d-b,c-a);g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.moveTo(c-h*Math.cos(an-.5),d-h*Math.sin(an-.5));g.lineTo(c,d);g.lineTo(c-h*Math.cos(an+.5),d-h*Math.sin(an+.5));g.stroke();}
  else if(m.t==='txt'){const t=Math.max(16,Math.round(Math.max(W,H)*.04));g.font='bold '+t+'px Arial';g.textBaseline='top';const w=g.measureText(m.texto).width,px=Math.min(a,W-w-8),py=Math.min(b,H-t-8);g.fillStyle='#fff';g.fillRect(px,py,w+8,t+8);g.fillStyle='#E30613';g.fillText(m.texto,px+4,py+4);}
}
async function achatar(p){
  const img=await carregar(p.src),c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const g=c.getContext('2d');g.drawImage(img,0,0);(p.marks||[]).forEach(m=>desenhar(g,m,c.width,c.height));
  return{src:(p.marks||[]).length?c.toDataURL('image/jpeg',.88):p.src,w:img.width,h:img.height};
}
async function preparar(doc){
  const d=JSON.parse(JSON.stringify(doc));
  const lista=d.kind==='id100'?d.items.flatMap(i=>i.photos):d.photos;
  for(const p of lista)if(p.src)Object.assign(p,await achatar(p));
  if(d.kind==='id100')d.items.forEach(i=>i.photos=i.photos.filter(p=>p.src));
  return d;
}
/* caixa (mm) sem distorcer nem cortar */
const caber=(p,mw,mh)=>{const k=Math.min(mw/p.w,mh/p.h);return[p.w*k,p.h*k];};

/* ---------- PDF (páginas HTML em milímetros) ---------- */
const CSS=`@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}html,body{background:#777}body{font-family:Arial,Helvetica,'Liberation Sans',sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:210mm;height:296.8mm;background:#fff;position:relative;overflow:hidden;margin:0 auto 6mm;page-break-after:always}.pg:last-child{page-break-after:auto}@media print{html,body{background:#fff}.pg{margin:0}}
table{border-collapse:collapse;table-layout:fixed;font-size:inherit;line-height:inherit}td{vertical-align:top;overflow-wrap:anywhere}
.cab{position:absolute;left:20mm;width:175mm}.cab td{border:.3mm solid #000;vertical-align:middle;padding:0 1.5mm}.cab .c{text-align:center;font-size:12pt}.cab .t{font-weight:bold}.cab .m{font-size:10pt}.cab .lg{text-align:center;padding:1mm}
.rod{position:absolute;left:20mm;width:175mm;border-bottom:.4mm solid #9DB2D9;border-right:1.2mm solid #9DB2D9;text-align:right;padding:0 2mm 1mm;font:italic 12pt 'Times New Roman','Liberation Serif',serif;color:#a6a6a6}.id .rod{font-family:Arial,Helvetica,'Liberation Sans',sans-serif}
.id{font-size:9pt}.id .corpo{position:absolute;left:9.7mm;top:54mm;width:191mm}.id .corpo table{width:191mm}.id .corpo td{border:.2mm solid #000;padding:.3mm 1.9mm}.az{background:#DEEAF6;font-weight:bold}.cen{text-align:center}.meio td,td.meio{vertical-align:middle}
.id tr.it{height:56mm}.id .n{vertical-align:middle;text-align:center;font-weight:bold}.id .fotos{display:flex;gap:1.5mm;justify-content:center;margin-top:1mm}
.al{font-size:9pt;line-height:1.15}.al .cab tr{height:7.5mm}.al .corpo{position:absolute;left:20mm;top:45.6mm;width:175mm}
.al .meta{display:grid;grid-template-columns:40mm 70mm 65mm;border:.2mm solid #000}.al .meta div{border-right:.2mm solid #000;padding:.2mm 1.5mm}.al .meta div:last-child{border:0}
.verde{background:#70AD47;padding:1.4mm;display:flex;flex-direction:column;gap:1.4mm}.ln{display:grid;grid-template-columns:89mm 1fr;gap:1.4mm}.cx{background:#fff;padding:.4mm 1.2mm;min-width:0;overflow-wrap:anywhere}
.tipo{display:grid;grid-template-columns:23mm 46mm 41mm 1fr;gap:1.4mm}.sal{background:#F4CBAD}.al ul{padding-left:13mm}.al li{padding-left:1.5mm;margin-bottom:.4mm}.al .just li{text-align:justify}
.img{text-align:center;margin:0 0 1mm}.img img{display:block;margin:0 auto}`;
const ROD={id100:'Sistema de Gestão Integrada - SGI',alerta:'Sistema de Gestão Integrado - SGI'};
function cab(kind,logo){
  const id=kind==='id100';
  return `<table class="cab" style="top:${id?12.5:10}mm;height:${id?37:30}mm"><colgroup><col style="width:${id?43:34}mm"><col style="width:${id?87:91}mm"><col></colgroup>
<tr><td class="lg" rowspan="4" style="${id?'vertical-align:top;padding-top:2mm':''}"><img src="${logo}" alt="BRASERV" style="width:28mm"></td><td class="c t" style="${id?'font-size:12pt':''}">${id?'SISTEMA DE GESTÃO':'SISTEMA DE GESTÃO INTEGRADO'}</td><td class="m"><b>Código:</b> ${id?'<b style="font-size:8pt">ID-100</b>':'IT_SMS_003 F2'}</td></tr>
<tr><td class="c" rowspan="3" style="${id?'font-size:12pt;line-height:2':''}"><b>Processo:</b><br>${id?'Formulário para relatório fotográfico':'Alerta de SMS'}</td><td class="m"><b>Data:</b> ${id?'20/10/2026':'21/07/2021'}</td></tr>
<tr><td class="m"><b>Revisão:</b> ${id?'03':'06'}</td></tr><tr><td class="m"><b>Página:</b> <span class="pag"></span></td></tr></table>
<div class="rod" style="top:${id?274:280}mm">${ROD[kind]}</div>`;
}
const fotosHtml=(fs,mw,mh)=>{const n=fs.length;if(!n)return'';const w=Math.min(mw/n-1.5,n>1?mw/n-1.5:mw);return `<div class="fotos">${fs.map(p=>{const[a,b]=caber(p,w,mh);return `<img src="${p.src}" style="width:${a}mm;height:${b}mm">`;}).join('')}</div>`;};
/* blocos do ID-100: cada bloco é uma linha que não se divide entre páginas */
function blocosId(d){
  const col='<colgroup><col style="width:12.5mm"><col style="width:87.7mm"><col></colgroup>';
  const t=h=>`<table>${col}${h}</table>`;
  const topo=t(`<tr class="az"><td class="meio" colspan="3" style="padding:0;border:0"><table style="width:100%"><colgroup><col style="width:55mm"><col style="width:56.6mm"><col></colgroup><tr class="meio" style="font-weight:bold"><td><b>Data do registro:</b> ${br(d.date)}</td><td><b>Responsável:</b> ${e(d.responsavel)}</td><td><b>Base/Locação:</b> ${e(d.base)}</td></tr></table></td></tr>
<tr class="az cen"><td colspan="3" style="font-size:10pt;height:5mm">REGISTRO FOTOGRÁFICO</td></tr><tr class="az meio" style="height:6mm"><td class="cen">ITEM</td><td colspan="2">${e(d.titulo)}</td></tr><tr><td colspan="3" style="height:2mm"></td></tr>
<tr class="az cen" style="background:#fff;font-size:10pt"><td colspan="3" style="height:6mm">REGISTRO FOTOGRÁFICO</td></tr><tr class="cen" style="font-weight:bold;font-size:10pt"><td></td><td>OBSERVAÇÃO</td><td>CORREÇÃO</td></tr>`);
  const itens=d.items.map((i,n)=>t(`<tr class="it"><td class="n">${String(n+1).padStart(2,'0')}</td><td class="cen">${nl(i.observacao)}${fotosHtml(i.photos,83,41.5)}</td><td>${nl(i.correcao)}</td></tr>`));
  const ass=t(`<tr class="az meio" style="height:8mm"><td colspan="3" style="font-size:10pt"><i>Assinatura dos Envolvidos:</i></td></tr><tr style="height:38mm"><td class="meio" colspan="3">${nl(d.assinaturas)}</td></tr>`);
  return[topo,...itens,ass];
}
/* numera só as fotos com legenda: foto de detalhe sem legenda não consome número, como no original */
const numerar=F=>{const c=F.filter(p=>p.caption);return p=>c.indexOf(p)+1;};
function corpoAlerta(d){
  const ul=(s,c='')=>linhas(s).length?`<ul class="${c}">${linhas(s).map(t=>`<li>${e(t)}</li>`).join('')}</ul>`:'';
  const fig=(p,i,mw,mh)=>{if(!p)return'';const[a,b]=p.src?caber(p,mw,mh):[0,0];return `<div class="img">${p.src?`<img src="${p.src}" style="width:${a}mm;height:${b}mm">`:''}${p.caption?`<div>Imagem ${String(num(p)).padStart(2,'0')}: ${e(p.caption)}</div>`:''}</div>`;};
  const F=d.photos.filter(p=>p.src||p.caption),num=numerar(F),resto=F.slice(2),mh=resto.length>2?Math.max(22,96/resto.length-5):43;
  const mk=(n)=>`( ${d.tipo===n?'X':'&nbsp;'} ) ${n}`;
  return `<div class="meta"><div>Nº Alerta: ${e(d.numero)}</div><div>Empresa: ${e(d.empresa)}</div><div>Local do Incidente: ${e(d.local)}</div></div><div class="verde">
<div class="tipo"><div class="cx">ACIDENTE</div><div class="cx">${mk('Sem Afastamento')}</div><div class="cx">${mk('Com Afastamento')}</div><div class="cx">${mk('Outros')}: ${d.tipo==='Outros'?e(d.outros):''}</div></div>
<div class="cx">DESCRIÇÃO DA OCORRÊNCIA:<br>${nl(d.descricao)}</div>
<div class="ln"><div class="cx sal">DESCRIÇÕES:</div><div class="cx sal">REGISTRO FOTOGRÁFICO</div></div>
<div class="ln"><div class="cx" style="min-height:39mm">CAUSA IMEDIATA:${ul(d.causaImediata)}</div><div class="cx">${fig(F[0],0,84,31)}</div></div>
<div class="ln"><div class="cx" style="min-height:39mm">CAUSAS BÁSICAS:${ul(d.causasBasicas)}</div><div class="cx">${fig(F[1],1,84,32)}</div></div>
<div class="ln"><div class="cx" style="min-height:94mm"><b>PRINCIPAIS RECOMENDAÇÕES:</b>${ul(d.recomendacoes,'just')}<div style="margin-top:2mm"><b>AÇÃO DE BLOQUEIO:</b>${ul(d.bloqueio,'just')}</div></div><div class="cx">${resto.map((p,i)=>fig(p,i+2,84,mh)).join('')}</div></div>
<div class="cx"><b>REGRAS DE OURO:</b> ${e(d.regraOuro)}</div>
<div class="ln"><div class="cx" style="min-height:6mm">DATA DA OCORRÊNCIA: ${br(d.dataOcorrencia)}</div><div class="cx">DATA DA EMISSÃO DO ALERTA: ${br(d.dataEmissao)}</div></div></div>`;
}
/* monta as páginas no documento de um iframe; devolve avisos */
async function paginas(frame,doc){
  const d=await preparar(doc),id=d.kind==='id100',logo=url('logo-id100.png'),w=frame.contentDocument,avisos=[];
  w.open();w.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${e(nomeArquivo(d))}</title><style>${CSS}</style></head><body></body></html>`);w.close();
  const nova=()=>{const p=w.createElement('section');p.className='pg '+(id?'id':'al');p.innerHTML=cab(d.kind,logo)+'<div class="corpo"></div>';w.body.appendChild(p);return p.querySelector('.corpo');};
  const prontas=()=>Promise.all([...w.images].map(i=>i.decode().catch(()=>{})));
  const mm=(()=>{const t=w.createElement('div');t.style.width='100mm';w.body.appendChild(t);const v=t.getBoundingClientRect().width/100;t.remove();return v;})();
  if(id){let corpo=nova();for(const h of blocosId(d)){corpo.insertAdjacentHTML('beforeend',h);await prontas();if(corpo.getBoundingClientRect().height>217*mm&&corpo.children.length>1){const u=corpo.lastElementChild;corpo=nova();corpo.appendChild(u);}
      if(corpo.getBoundingClientRect().height>217*mm)avisos.push('Há um item com texto maior que uma página. Reduza o texto.');}}
  else{const corpo=nova();corpo.innerHTML=corpoAlerta(d);await prontas();if(corpo.getBoundingClientRect().height>232*mm)avisos.push('O conteúdo passa de uma página, limite do IT_SMS_003 F2. Reduza os textos ou o número de fotos.');}
  const pgs=[...w.querySelectorAll('.pg')];pgs.forEach((p,i)=>p.querySelector('.pag').textContent=(i+1)+' de '+pgs.length);
  await prontas();return{avisos,total:pgs.length};
}

/* ---------- DOCX ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc=b=>{let c=~0;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(~c)>>>0;};
const enc=new TextEncoder(),dec=new TextDecoder();
function zip(arqs){const partes=[],central=[];let pos=0;const u=(n,v)=>{const b=new Uint8Array(n);for(let i=0;i<n;i++)b[i]=(v>>>(8*i))&255;return b;};
  for(const[nome,dado]of arqs){const n=enc.encode(nome),c=crc(dado),comum=[u(2,20),u(2,0x800),u(2,0),u(4,0x00210000),u(4,c),u(4,dado.length),u(4,dado.length),u(2,n.length),u(2,0)];
    const loc=[u(4,0x04034b50),...comum,n,dado];central.push([u(4,0x02014b50),u(2,20),...comum,u(2,0),u(2,0),u(2,0),u(4,0),u(4,pos),n]);partes.push(...loc);pos+=loc.reduce((s,a)=>s+a.length,0);}
  const cd=central.flat(),tam=cd.reduce((s,a)=>s+a.length,0);
  return new Blob([...partes,...cd,u(4,0x06054b50),u(4,0),u(2,arqs.length),u(2,arqs.length),u(4,tam),u(4,pos),u(2,0)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});}
/* lê zip sem compressão (o modelo base é gravado assim) */
function lerZip(buf){const v=new DataView(buf),out=[];let p=0;while(v.getUint32(p,true)===0x04034b50){const t=v.getUint32(p+18,true),n=v.getUint16(p+26,true),ex=v.getUint16(p+28,true),ini=p+30+n+ex;out.push([dec.decode(new Uint8Array(buf,p+30,n)),new Uint8Array(buf.slice(ini,ini+t))]);p=ini+t;}return out;}
const bytes=src=>Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));
const tw=mm=>Math.round(mm*56.6929),emu=mm=>Math.round(mm*36000);
const run=(t,o={})=>`<w:r><w:rPr><w:rFonts w:ascii="${o.f||'Arial'}" w:hAnsi="${o.f||'Arial'}" w:cs="${o.f||'Arial'}"/>${o.b?'<w:b/>':''}${o.i?'<w:i/>':''}${o.cor?`<w:color w:val="${o.cor}"/>`:''}<w:sz w:val="${(o.s||9)*2}"/><w:szCs w:val="${(o.s||9)*2}"/></w:rPr>${String(t==null?'':t).split(/\r?\n/).map((l,i)=>(i?'<w:br/>':'')+`<w:t xml:space="preserve">${x(l)}</w:t>`).join('')}</w:r>`;
const par=(c,o={})=>`<w:p><w:pPr>${o.num?'<w:numPr><w:ilvl w:val="0"/><w:numId w:val="'+o.num+'"/></w:numPr>':''}<w:spacing w:before="0" w:after="${o.depois||0}" w:line="240" w:lineRule="auto"/>${o.jc?`<w:jc w:val="${o.jc}"/>`:''}</w:pPr>${c}</w:p>`;
const cel=(w,c,o={})=>`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span?`<w:gridSpan w:val="${o.span}"/>`:''}${o.vm?`<w:vMerge${o.vm===1?' w:val="restart"':''}/>`:''}${o.fill?`<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>`:''}${o.va?`<w:vAlign w:val="${o.va}"/>`:''}</w:tcPr>${c||par('')}</w:tc>`;
const linha=(cs,h,o='')=>`<w:tr><w:trPr><w:cantSplit/>${h?`<w:trHeight w:val="${h}"/>`:''}${o}</w:trPr>${cs}</w:tr>`;
const tabela=(grid,rows,o={})=>{const b=t=>`<w:${t} w:val="single" w:sz="${o.sz||4}" w:space="0" w:color="${o.cor||'000000'}"/>`;return `<w:tbl><w:tblPr><w:tblW w:w="${grid.reduce((a,c)=>a+c,0)}" w:type="dxa"/><w:tblInd w:w="${o.ind||0}" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(b).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="85" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map(g=>`<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>${rows}</w:tbl>`;};
function desenho(rid,n,w,h){return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:docPr id="${n}" name="Imagem ${n}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="f${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;}
function midia(){const arqs=[],rels=[];let n=0;return{arqs,rels,add(p,mw,mh){n++;const rid='rIdF'+n,ext=p.src.startsWith('data:image/png')?'png':'jpg';arqs.push([`word/media/foto${n}.${ext}`,bytes(p.src)]);rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/foto${n}.${ext}"/>`);const[w,h]=caber(p,mw,mh);return desenho(rid,n+10,w,h);}};}
async function docxId(d){
  const r=await fetch(url('id100-base.docx'));if(!r.ok)throw new Error('Modelo base do ID-100 não encontrado');
  const base=lerZip(await r.arrayBuffer()),m=midia(),G=[710,4970,5154],T=10834,az='DEEAF6';
  const titulo=(t,o={})=>linha(cel(T,par(run(t,{b:1,s:10,i:o.i}),{jc:o.jc||'center'}),{span:3,fill:o.fill,va:'center'}),o.h);
  let rows=linha(cel(3120,par(run('Data do registro: ',{b:1})+run(br(d.date),{b:1})),{span:2,fill:az,va:'center'}).replace('<w:gridSpan w:val="2"/>','<w:gridSpan w:val="2"/>')+cel(7714,par(run('Responsável: '+d.responsavel+'     Base/Locação: '+d.base,{b:1})),{fill:az,va:'center'}),358);
  /* linha de identificação em tabela própria, com as três larguras do modelo */
  const meta=tabela([3120,3212,4502],linha(['Data do registro: '+br(d.date),'Responsável: '+d.responsavel,'Base/Locação: '+d.base].map((t,i)=>cel([3120,3212,4502][i],par(run(t,{b:1})),{fill:az,va:'center'})).join(''),358),{ind:-582});
  rows=titulo('REGISTRO FOTOGRÁFICO',{fill:az,h:426})+linha(cel(710,par(run('ITEM',{b:1}),{jc:'center'}),{fill:az,va:'center'})+cel(10124,par(run(d.titulo,{b:1})),{span:2,fill:az,va:'center'}),333)+linha(cel(T,par(run('',{s:4})),{span:3}),113)+titulo('REGISTRO FOTOGRÁFICO',{h:333})
    +linha(cel(710,'')+cel(4970,par(run('OBSERVAÇÃO',{b:1,s:10}),{jc:'center'}))+cel(5154,par(run('CORREÇÃO',{b:1,s:10}),{jc:'center'})),333);
  d.items.forEach((it,n)=>{const fs=it.photos,mw=83/Math.max(1,fs.length)-1;
    rows+=linha(cel(710,par(run(String(n+1).padStart(2,'0'),{b:1}),{jc:'center'}),{va:'center'})+cel(4970,par(run(it.observacao),{jc:'center',depois:40})+(fs.length?par(fs.map(p=>m.add(p,mw,41)).join(run(' ')),{jc:'center'}):''))+cel(5154,par(run(it.correcao))),3175);});
  rows+=linha(cel(T,par(run('Assinatura dos Envolvidos:',{b:1,i:1,s:10})),{span:3,fill:az,va:'center'}),473)+linha(cel(T,par(run(d.assinaturas)),{span:3,va:'center'}),2150);
  const corpo=meta.replace('</w:tbl>','</w:tbl>')+tabela(G,rows,{ind:-582})+par(run('',{s:2}));
  const arqs=base.map(([n,b])=>{if(n==='word/document.xml')return[n,enc.encode(dec.decode(b).replace('<!--CORPO-->',()=>corpo))];if(n==='word/_rels/document.xml.rels')return[n,enc.encode(dec.decode(b).replace('</Relationships>',()=>m.rels.join('')+'</Relationships>'))];return[n,b];});
  return zip([...arqs,...m.arqs]);
}
async function docxAlerta(d){
  const m=midia(),V='70AD47',T=tw(175),L=tw(90),R=T-L;
  const lg=await(await fetch(url('logo-id100.png'))).arrayBuffer();
  const b64='data:image/png;base64,'+btoa(String.fromCharCode(...new Uint8Array(lg)));
  const img=await carregar(b64),mh=midia();const logo=mh.add({src:b64,w:img.width,h:img.height},30,27);
  const A=tw(34),B=tw(91),C=T-A-B;
  const pg=`<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run('1',{s:10})}<w:r><w:fldChar w:fldCharType="end"/></w:r>${run(' de ',{s:10})}<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run('1',{s:10})}<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const rot=(a,b)=>par(run(a,{b:1,s:10})+run(b,{s:10}));
  const cabT=tabela([A,B,C],linha(cel(A,par(logo,{jc:'center'}),{vm:1,va:'center'})+cel(B,par(run('SISTEMA DE GESTÃO INTEGRADO',{b:1,s:12}),{jc:'center'}),{va:'center'})+cel(C,rot('Código: ','IT_SMS_003 F2'),{va:'center'}),425)
    +linha(cel(A,'',{vm:2})+cel(B,par(run('Processo:',{b:1,s:12}),{jc:'center'})+par(run('Alerta de SMS',{s:12}),{jc:'center'}),{vm:1,va:'center'})+cel(C,rot('Data: ','21/07/2021'),{va:'center'}),425)
    +linha(cel(A,'',{vm:2})+cel(B,'',{vm:2})+cel(C,rot('Revisão: ','06'),{va:'center'}),425)+linha(cel(A,'',{vm:2})+cel(B,'',{vm:2})+cel(C,par(run('Página: ',{b:1,s:10})+pg),{va:'center'}),425),{sz:6});
  const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const hdr=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${cabT}${par('')}</w:hdr>`;
  const ftr=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${par(run(ROD.alerta,{f:'Times New Roman',i:1,s:12,cor:'A6A6A6'}),{jc:'right'})}</w:ftr>`;
  const tx=(t,o)=>par(run(t),o);
  const lista=(s,j)=>linhas(s).map(t=>par(run(t),{num:1,jc:j,depois:20})).join('');
  const F=d.photos.filter(p=>p.src||p.caption),num=numerar(F),resto=F.slice(2),alt=resto.length>2?Math.max(22,96/resto.length-5):43;
  const fig=(p,i,h)=>p?(p.src?par(m.add(p,82,h),{jc:'center'}):'')+(p.caption?tx(`Imagem ${String(num(p)).padStart(2,'0')}: ${p.caption}`,{jc:'center'}):''):par('');
  const G={cor:V,sz:18},marca=n=>`(${d.tipo===n?' X ':'   '}) ${n}`;
  const um=(c,o={},h)=>linha(cel(T,c,{span:o.span,fill:o.fill}),h);
  const meta=tabela([tw(40),tw(70),T-tw(110)],linha(cel(tw(40),tx('Nº Alerta: '+d.numero))+cel(tw(70),tx('Empresa: '+d.empresa))+cel(T-tw(110),tx('Local do Incidente: '+d.local))));
  const tipo=tabela([tw(23),tw(46),tw(41),T-tw(110)],linha(['ACIDENTE',marca('Sem Afastamento'),marca('Com Afastamento'),marca('Outros')+': '+(d.tipo==='Outros'?d.outros:'')].map((t,i)=>cel([tw(23),tw(46),tw(41),T-tw(110)][i],tx(t))).join('')),G);
  const dois=(a,b,o={},h)=>linha(cel(L,a,o)+cel(R,b,o),h);
  const grade=tabela([L,R],linha(cel(T,tx('DESCRIÇÃO DA OCORRÊNCIA:')+tx(d.descricao),{span:2}))+dois(tx('DESCRIÇÕES:'),tx('REGISTRO FOTOGRÁFICO'),{fill:'F4CBAD'})
    +dois(tx('CAUSA IMEDIATA:')+lista(d.causaImediata),fig(F[0],0,31),{},2150)+dois(tx('CAUSAS BÁSICAS:')+lista(d.causasBasicas),fig(F[1],1,32),{},2150)
    +dois(par(run('PRINCIPAIS RECOMENDAÇÕES:',{b:1}))+lista(d.recomendacoes,'both')+par(run('AÇÃO DE BLOQUEIO:',{b:1}))+lista(d.bloqueio,'both'),resto.map((p,i)=>fig(p,i+2,alt)).join('')||par(''),{},5000)
    +linha(cel(T,par(run('REGRAS DE OURO: ',{b:1})+run(d.regraOuro)),{span:2}))+dois(tx('DATA DA OCORRÊNCIA: '+br(d.dataOcorrencia)),tx('DATA DA EMISSÃO DO ALERTA: '+br(d.dataEmissao))),G);
  const gap=`<w:p><w:pPr><w:spacing w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`;
  const sect=`<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/><w:footerReference w:type="default" r:id="rIdR"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(45.6)}" w:right="${tw(15)}" w:bottom="${tw(17)}" w:left="${tw(20)}" w:header="${tw(10)}" w:footer="${tw(8)}" w:gutter="0"/></w:sectPr>`;
  const docx=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${meta}${gap}${tipo}${gap}${grade}${gap}${sect}</w:body></w:document>`;
  const rel=(id,t,a)=>`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${t}" Target="${a}"/>`;
  const RELS=c=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${c}</Relationships>`;
  const lista_xml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:pPr><w:ind w:left="720" w:hanging="283"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
  const ct='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>'+[['document','document.main'],['header1','header'],['footer1','footer'],['numbering','numbering']].map(([a,b])=>`<Override PartName="/word/${a}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${b}+xml"/>`).join('')+'</Types>';
  const logoArq=[['word/media/logo.png',mh.arqs[0][1]]],t=s=>enc.encode(s);
  return zip([['[Content_Types].xml',t(ct)],['_rels/.rels',t(RELS(rel('rId1','officeDocument','word/document.xml')))],['word/document.xml',t(docx)],['word/header1.xml',t(hdr)],['word/footer1.xml',t(ftr)],['word/numbering.xml',t(lista_xml)],
    ['word/_rels/document.xml.rels',t(RELS(rel('rIdH','header','header1.xml')+rel('rIdR','footer','footer1.xml')+rel('rIdN','numbering','numbering.xml')+m.rels.join('')))],['word/_rels/header1.xml.rels',t(RELS(rel('rIdF1','image','media/logo.png')))],...logoArq,...m.arqs]);
}
const nomeArquivo=d=>(d.kind==='id100'?`ID-100_${d.base||'sem-base'}_${d.date}`:`IT_SMS_003_Alerta_${d.numero||'sem-numero'}`).replace(/[^\p{L}\p{N}_.-]+/gu,'_')+(d.versao>1?'_v'+d.versao:'');
async function docx(doc){const d=await preparar(doc);return d.kind==='id100'?docxId(d):docxAlerta(d);}
return{paginas,docx,nomeArquivo,desenhar,carregar};
})();
