/* Modelos documentais do Avaliação SMS (ID-100 e IT_SMS_003 F2). Dados e fotos ficam só no IndexedDB deste aparelho. */
window.AVSMS_MODELOS=(()=>{
'use strict';
const DB='avsms-modelos-v1',STORE='documentos';
const q=s=>document.querySelector(s), e=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const REG=['BA','SE','AL','ES','RN','AM','RJ','Corporativo'];
const CAT=['Acidente','Incidente','Quase acidente','Desvio operacional','Ocorrência ambiental','Situação de risco'];
let root=null,doc=null,records=[],profile={},timer=null,voice=null,filtro={},ed=null,trava=Promise.resolve();
function db(){return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function query(mode,act){const c=await db();return new Promise((ok,no)=>{const tx=c.transaction(STORE,mode),r=act(tx.objectStore(STORE));tx.oncomplete=()=>{c.close();ok(r.result);};tx.onerror=tx.onabort=()=>{c.close();no(tx.error||new Error('Falha ao gravar no aparelho'));};});}
const put=v=>query('readwrite',s=>s.put(v));
const del=id=>query('readwrite',s=>s.delete(id));
const uid=()=>crypto.randomUUID?crypto.randomUUID():'sms-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);};
const item=()=>({id:uid(),photos:[],observacao:'',correcao:'',necessidade:'',responsavelAcao:'',prazo:'',status:'Pendente'});
const photo=()=>({id:uid(),src:'',caption:'',marks:[]});
/* traz rascunhos do piloto para o formato atual sem perder campos */
function migrar(d){
  d.status=d.status||'Rascunho';d.versao=d.versao||1;d.criado=d.criado||d.updated;d.autor=d.autor||profile.nome||d.owner;d.historico=d.historico||[];
  if(d.kind==='id100'){d.titulo=d.titulo||'';d.regional=d.regional||'';d.local=d.local||'';d.numero=d.numero||'';
    d.items.forEach(i=>{i.id=i.id||uid();if(!i.photos)i.photos=i.photo&&i.photo.src?[Object.assign(photo(),i.photo)]:[];delete i.photo;});}
  else d.photos.forEach(p=>{p.id=p.id||uid();p.marks=p.marks||[];});
  return d;
}
function fresh(kind){
  const b={id:uid(),owner:profile.email,autor:profile.nome||profile.email,kind,criado:Date.now(),updated:Date.now(),status:'Rascunho',versao:1,historico:[{em:Date.now(),por:profile.email,acao:'Criado',versao:1}],regional:'',numero:''};
  return kind==='id100'?{...b,date:today(),responsavel:profile.nome||'',base:profile.unidade||'',titulo:'',local:'',items:[item()],assinaturas:''}
  :{...b,empresa:'Braserv Petróleo',local:'',tipo:'Sem Afastamento',outros:'',descricao:'',causaImediata:'',causasBasicas:'',recomendacoes:'',bloqueio:'',regraOuro:'',dataOcorrencia:'',dataEmissao:today(),photos:[photo(),photo(),photo()],
    titulo:'',unidade:profile.unidade||'',categoria:'',perigos:'',consequencias:'',medidas:'',orientacoes:'',elaborador:profile.nome||'',revisor:''};
}
const nomeTipo=d=>d.kind==='id100'?'ID-100 · Registro fotográfico':'IT_SMS_003 F2 · Alerta de SMS';
const unidadeDe=d=>d.kind==='id100'?d.base:(d.unidade||d.local);
const dataDe=d=>d.kind==='id100'?d.date:d.dataEmissao;
const respDe=d=>d.kind==='id100'?d.responsavel:d.elaborador;
const lido=async()=>(await query('readonly',s=>s.getAll())).filter(x=>x.owner===profile.email).map(migrar);
const bloqueado=()=>doc&&['Emitido','Em revisão','Aprovado'].includes(doc.status);
/* gravações em fila: a mais nova nunca é sobrescrita por uma antiga */
function gravar(){clearTimeout(timer);const d=doc;if(!d)return trava;const copia=JSON.parse(JSON.stringify(d));trava=trava.catch(()=>{}).then(()=>put(copia)).then(()=>selo('Salvo neste aparelho'));trava.catch(err=>selo('NÃO SALVO: '+(err&&err.message)));return trava;}
function selo(t){const s=root&&root.querySelector('#smSalvo');if(s)s.textContent=t;}
function changed(){if(!doc||bloqueado())return;doc.updated=Date.now();selo('Salvando…');clearTimeout(timer);timer=setTimeout(gravar,600);progresso();}
const header=t=>`<div class="sm-head"><img src="logo-id100.png" alt="BRASERV"><button data-sm="close">Voltar ao Avaliação SMS</button></div><h1>${t}</h1><p class="sm-note">Rascunhos e fotos ficam neste aparelho. Só saem dele quando você toca em “Enviar para revisão” (precisa de internet).</p>`;
function field(path,label,value,o={}){const p=e(path),id='mf-'+p.replace(/[^a-z0-9]/gi,'-');
  return `<div class="sm-f"><label for="${id}">${e(label)}</label>${o.voz?`<button type="button" class="sm-voice" data-sm="voice" data-target="${id}">Ditar</button>`:''}${o.op?`<select id="${id}" data-mf="${p}">${o.op.map(v=>`<option value="${e(v)}" ${value===v?'selected':''}>${e(v||'Selecione')}</option>`).join('')}</select>`:o.area?`<textarea id="${id}" data-mf="${p}" rows="${o.rows||4}">${e(value)}</textarea>`:`<input id="${id}" data-mf="${p}" type="${o.type||'text'}" value="${e(value)}">`}</div>`;}
const escolher=(alvo,rotulo,camera)=>`<label class="sm-file">${rotulo}<input type="file" accept="image/*" ${camera?'capture="environment"':'multiple'} data-photo="${alvo}"></label>`;
function fotoCartao(alvo,p,i,total,extra=''){return `<figure class="sm-fig">${p.src?`<canvas data-cv="${p.id}"></canvas>`:'<div class="sm-vazio">Sem foto</div>'}${extra}<div class="sm-row">${p.src?`<button data-sm="mark" data-f="${p.id}">Marcar</button>`:''}<label class="sm-file">${p.src?'Substituir':'Escolher'}<input type="file" accept="image/*" data-rep="${p.id}"></label>${i>0?`<button data-sm="fotoMove" data-f="${p.id}" data-d="-1" aria-label="Mover foto para antes">↑</button>`:''}${i<total-1?`<button data-sm="fotoMove" data-f="${p.id}" data-d="1" aria-label="Mover foto para depois">↓</button>`:''}<button data-sm="fotoDel" data-f="${p.id}">Excluir</button></div></figure>`;}
function idForm(){const d=doc;return `<div class="sm-card"><h2>1 · Identificação</h2><div class="sm-grid">${field('date','Data do registro',d.date,{type:'date'})}${field('responsavel','Responsável',d.responsavel)}${field('base','Base/Locação (unidade ou sonda)',d.base)}${field('titulo','Identificação da atividade (linha ITEM)',d.titulo)}</div>
<details><summary>Dados de consulta (não saem no documento)</summary><div class="sm-grid">${field('numero','Número do registro',d.numero)}${field('regional','Regional',d.regional,{op:['',...REG]})}${field('local','Local da avaliação',d.local)}</div></details></div>
<div class="sm-card"><h2>2 · Registro fotográfico</h2>${d.items.map((x,i)=>`<div class="sm-item"><div class="sm-row sm-entre"><h3>ITEM ${String(i+1).padStart(2,'0')}</h3><span class="sm-row">${i>0?`<button data-sm="itemMove" data-i="${i}" data-d="-1">↑ Subir</button>`:''}${i<d.items.length-1?`<button data-sm="itemMove" data-i="${i}" data-d="1">↓ Descer</button>`:''}${d.items.length>1?`<button data-sm="removeItem" data-i="${i}">Excluir item</button>`:''}</span></div>
<div class="sm-fotos">${x.photos.map((p,j)=>fotoCartao(x.id,p,j,x.photos.length)).join('')}</div>${x.photos.length<3?`<div class="sm-row">${escolher(x.id,'Tirar foto',true)}${escolher(x.id,'Da galeria',false)}</div>`:'<p class="sm-muted">Limite de 3 fotos por item.</p>'}
<div class="sm-grid">${field(`items.${i}.observacao`,'OBSERVAÇÃO (legenda e descrição técnica)',x.observacao,{area:true,voz:true})}${field(`items.${i}.correcao`,'CORREÇÃO',x.correcao,{area:true,voz:true})}</div><details><summary>Acompanhamento (não sai no ID-100)</summary>${field(`items.${i}.necessidade`,'Necessidade/ação pendente',x.necessidade,{area:true})}<div class="sm-grid">${field(`items.${i}.responsavelAcao`,'Responsável pela ação',x.responsavelAcao)}${field(`items.${i}.prazo`,'Prazo',x.prazo,{type:'date'})}${field(`items.${i}.status`,'Status da ação',x.status,{op:['Pendente','Em andamento','Concluída']})}</div></details></div>`).join('')}<button data-sm="addItem">+ Acrescentar item</button></div>
<div class="sm-card"><h2>3 · Assinatura dos Envolvidos</h2>${field('assinaturas','Nomes (a assinatura é feita no documento)',d.assinaturas,{area:true})}</div>`;}
function alertForm(){const d=doc,n=d.photos.length;return `<div class="sm-card"><h2>1 · Identificação</h2><div class="sm-grid">${field('numero','Nº Alerta',d.numero)}${field('empresa','Empresa',d.empresa)}${field('local','Local do Incidente',d.local)}${field('tipo','ACIDENTE',d.tipo,{op:['Sem Afastamento','Com Afastamento','Outros']})}${d.tipo==='Outros'?field('outros','Outros (ex.: quase acidente, ambiental, desvio)',d.outros):''}${field('dataOcorrencia','DATA DA OCORRÊNCIA',d.dataOcorrencia,{type:'date'})}${field('dataEmissao','DATA DA EMISSÃO DO ALERTA',d.dataEmissao,{type:'date'})}</div>${field('descricao','DESCRIÇÃO DA OCORRÊNCIA',d.descricao,{area:true,voz:true})}</div>
<div class="sm-card"><h2>2 · Análise</h2><p class="sm-muted">Um tópico por linha. Nada é preenchido automaticamente.</p><div class="sm-grid">${field('causaImediata','CAUSA IMEDIATA',d.causaImediata,{area:true,voz:true})}${field('causasBasicas','CAUSAS BÁSICAS',d.causasBasicas,{area:true,voz:true})}${field('recomendacoes','PRINCIPAIS RECOMENDAÇÕES',d.recomendacoes,{area:true,voz:true})}${field('bloqueio','AÇÃO DE BLOQUEIO',d.bloqueio,{area:true,voz:true})}</div>${field('regraOuro','REGRAS DE OURO',d.regraOuro)}</div>
<div class="sm-card"><h2>3 · Registro fotográfico</h2><div class="sm-fotos">${d.photos.map((p,i)=>fotoCartao('alerta',p,i,n,`<figcaption>Imagem ${String(i+1).padStart(2,'0')}</figcaption><textarea aria-label="Legenda da imagem ${i+1}" data-mf="photos.${i}.caption" rows="2">${e(p.caption)}</textarea>`)).join('')}</div>${n<5?`<div class="sm-row">${escolher('alerta','Tirar foto',true)}${escolher('alerta','Da galeria',false)}</div>`:''}</div>
<div class="sm-card"><details><summary>Dados complementares (ficam no sistema, não saem no alerta)</summary><div class="sm-grid">${field('titulo','Título',d.titulo)}${field('categoria','Tipo de ocorrência',d.categoria,{op:['',...CAT]})}${field('regional','Regional',d.regional,{op:['',...REG]})}${field('unidade','Unidade ou sonda',d.unidade)}${field('elaborador','Elaborador',d.elaborador)}${field('revisor','Revisor',d.revisor)}</div>${field('perigos','Perigos e riscos',d.perigos,{area:true})}${field('consequencias','Consequências reais ou potenciais',d.consequencias,{area:true})}${field('medidas','Medidas imediatas',d.medidas,{area:true})}${field('orientacoes','Orientações às equipes',d.orientacoes,{area:true})}</details></div>`;}
function faltando(d){const f=[];const v=(c,n)=>{if(!String(d[c]||'').trim())f.push(n);};
  if(d.kind==='id100'){v('date','Data');v('responsavel','Responsável');v('base','Base/Locação');v('titulo','Identificação da atividade');d.items.forEach((i,n)=>{if(!i.observacao.trim())f.push('Observação do item '+(n+1));if(!i.photos.some(p=>p.src))f.push('Foto do item '+(n+1));});}
  else{v('numero','Nº Alerta');v('local','Local do Incidente');v('descricao','Descrição da ocorrência');v('dataOcorrencia','Data da ocorrência');v('dataEmissao','Data de emissão');if(d.tipo==='Outros')v('outros','Outros');v('causaImediata','Causa imediata');v('causasBasicas','Causas básicas');v('recomendacoes','Recomendações');v('elaborador','Elaborador');}
  return f;}
function progresso(){const s=root&&root.querySelector('#smProg');if(!s||!doc)return;const f=faltando(doc);s.textContent=f.length?f.length+' campo(s) a preencher para emitir':'Pronto para emitir';}
function form(){const y=root.scrollTop,abertos=[...root.querySelectorAll('details')].map(x=>x.open);
  root.innerHTML=`<div class="sm-wrap">${header(nomeTipo(doc))}<p class="sm-estado"><b>${doc.status}</b> · versão ${doc.versao} · <span id="smProg"></span> · <span id="smSalvo">Salvo neste aparelho</span></p>${notaRev()}<fieldset ${bloqueado()?'disabled':''}>${doc.kind==='id100'?idForm():alertForm()}</fieldset>
<div class="sm-card"><details><summary>Histórico</summary>${doc.historico.slice().reverse().map(h=>`<p>${new Date(h.em).toLocaleString('pt-BR')} · ${e(h.acao)} · versão ${h.versao} · ${e(h.por)}</p>`).join('')}</details></div></div>
<div class="sm-toolbar"><button data-sm="back">Consulta</button><button class="primary" data-sm="preview">Visualizar / PDF</button><button data-sm="docx">Baixar DOCX</button>${doc.status==='Em revisão'?'<button data-sm="sincr">Atualizar situação</button>':bloqueado()?'<button data-sm="novaVersao">Nova versão</button>':'<button class="primary" data-sm="enviarRev">Enviar para revisão</button><button data-sm="emitir">Emitir</button>'}${doc.status==='Aprovado'&&doc.revisao&&doc.revisao.id?'<button data-sm="baixarAprov" data-q="pdf">PDF aprovado</button><button data-sm="baixarAprov" data-q="docx">DOCX aprovado</button>':''}${doc.kind==='id100'?'<button data-sm="pending">Pendências</button>':''}</div>`;
  root.querySelectorAll('details').forEach((x,i)=>x.open=!!abertos[i]);root.scrollTop=y;progresso();miniaturas();}
const todasFotos=d=>d.kind==='id100'?d.items.flatMap(i=>i.photos):d.photos;
const achar=id=>todasFotos(doc).find(p=>p.id===id);
const listaDe=id=>doc.kind==='id100'?doc.items.find(i=>i.photos.some(p=>p.id===id)).photos:doc.photos;
async function pintar(c,p){const img=await window.AVSMS_SAIDA.carregar(p.src);c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);(p.marks||[]).forEach(m=>window.AVSMS_SAIDA.desenhar(g,m,c.width,c.height));return img;}
function miniaturas(){root.querySelectorAll('[data-cv]').forEach(c=>{const p=achar(c.dataset.cv);if(p)pintar(c,p).catch(()=>{});});}
/* ---------- consulta ---------- */
function list(){doc=null;const f=filtro,opc=(k,l,ops)=>`<label>${l}<select data-filtro="${k}"><option value="">Todos</option>${ops.map(([v,t])=>`<option value="${e(v)}" ${f[k]===v?'selected':''}>${e(t)}</option>`).join('')}</select></label>`,txt=(k,l,t='search')=>`<label>${l}<input type="${t}" data-filtro="${k}" value="${e(f[k]||'')}"></label>`;
  root.innerHTML=`<div class="sm-wrap">${header('ID-100 e Alertas de SMS')}<div class="sm-card"><h2>Novo documento</h2><div class="sm-row"><button class="primary" data-sm="new" data-kind="id100">ID-100 · Registro fotográfico</button><button class="primary" data-sm="new" data-kind="alerta">Alerta de SMS</button><button data-sm="pendAll">Relatório de pendências</button></div></div>
<div class="sm-card" id="smRev"><h2>Revisão e aprovação</h2><p class="sm-muted">Consultando…</p></div>
<div class="sm-card"><h2>Consulta neste aparelho</h2><div class="sm-grid">${opc('tipo','Tipo de documento',[['id100','ID-100'],['alerta','Alerta de SMS']])}${opc('regional','Regional',REG.map(r=>[r,r]))}${txt('unidade','Unidade ou sonda')}${txt('resp','Responsável')}${txt('de','Período: de','date')}${txt('ate','até','date')}${opc('status','Situação',[['Rascunho','Rascunho'],['Em revisão','Em revisão'],['Devolvido','Devolvido'],['Aprovado','Aprovado'],['Emitido','Emitido']])}${txt('numero','Número do documento')}</div><div id="smLista"></div></div></div>`;
  linhasLista();carregarRevisoes();}
function linhasLista(){const f=filtro,tem=(a,b)=>!b||String(a||'').toLowerCase().includes(b.toLowerCase());
  const r=records.filter(d=>(!f.tipo||d.kind===f.tipo)&&(!f.regional||d.regional===f.regional)&&tem(unidadeDe(d),f.unidade)&&tem(respDe(d),f.resp)&&tem(d.numero,f.numero)&&(!f.status||d.status===f.status)&&(!f.de||dataDe(d)>=f.de)&&(!f.ate||dataDe(d)<=f.ate)).sort((a,b)=>b.updated-a.updated);
  root.querySelector('#smLista').innerHTML=`<p class="sm-muted">${r.length} documento(s)</p>`+r.map(d=>`<div class="sm-row sm-linha"><button class="sm-listbutton" data-sm="open" data-id="${e(d.id)}"><span><b>${nomeTipo(d)}${d.numero?' · nº '+e(d.numero):''}</b><br>${e(unidadeDe(d))||'Local não informado'} · ${br(dataDe(d))}</span><span>${d.status} · v${d.versao}</span></button>${d.status==='Rascunho'&&d.versao===1?`<button data-sm="delete" data-id="${e(d.id)}">Excluir</button>`:''}</div>`).join('');}
/* ---------- fotos ---------- */
async function photoData(file){const url=URL.createObjectURL(file);try{const img=await window.AVSMS_SAIDA.carregar(url),k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82);}finally{URL.revokeObjectURL(url);}}
/* ---------- marcações ---------- */
function editor(p){ed={p,marks:JSON.parse(JSON.stringify(p.marks||[])),tool:'seta'};const o=document.createElement('div');o.className='sm-over';o.id='smEd';
  o.innerHTML=`<div class="sm-barra">${[['seta','Seta'],['cir','Círculo'],['ret','Retângulo'],['txt','Texto']].map(([v,t])=>`<button data-sm="tool" data-t="${v}" aria-pressed="${v==='seta'}">${t}</button>`).join('')}<button data-sm="undo">Desfazer</button><button data-sm="clear">Limpar</button><button data-sm="edCancel">Cancelar</button><button class="primary" data-sm="edOk">Aplicar</button></div><input id="smTexto" placeholder="Texto da marcação (depois toque na foto)" hidden><div class="sm-tela"><canvas></canvas></div>`;
  root.appendChild(o);const c=o.querySelector('canvas');let ini=null,img=null;
  const redesenha=extra=>{const g=c.getContext('2d');g.drawImage(img,0,0);[...ed.marks,...(extra?[extra]:[])].forEach(m=>window.AVSMS_SAIDA.desenhar(g,m,c.width,c.height));};
  ed.redesenha=redesenha;window.AVSMS_SAIDA.carregar(p.src).then(i=>{img=i;c.width=i.width;c.height=i.height;redesenha();});
  const pos=ev=>{const r=c.getBoundingClientRect();return[Math.min(1,Math.max(0,(ev.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(ev.clientY-r.top)/r.height))];};
  const marca=ev=>{const[x,y]=pos(ev);return{t:ed.tool,x1:ini[0],y1:ini[1],x2:x,y2:y};};
  c.onpointerdown=ev=>{if(!img)return;ev.preventDefault();c.setPointerCapture(ev.pointerId);if(ed.tool==='txt'){const t=o.querySelector('#smTexto').value.trim();if(!t){o.querySelector('#smTexto').focus();return;}const[x,y]=pos(ev);ed.marks.push({t:'txt',x1:x,y1:y,x2:x,y2:y,texto:t});redesenha();return;}ini=pos(ev);};
  c.onpointermove=ev=>{if(ini)redesenha(marca(ev));};
  c.onpointerup=ev=>{if(!ini)return;const m=marca(ev);ini=null;if(Math.hypot(m.x2-m.x1,m.y2-m.y1)>.015)ed.marks.push(m);redesenha();};
  c.onpointercancel=()=>{ini=null;redesenha();};}
/* ---------- visualização e saídas ---------- */
function sobre(){const o=document.createElement('div');o.className='sm-over';o.id='smPrev';o.innerHTML='<div class="sm-barra"><button data-sm="prevClose">Voltar</button><button class="primary" data-sm="imprimir">Imprimir / Salvar PDF</button></div><p class="sm-aviso" role="status">Montando as páginas…</p><div class="sm-tela"><iframe title="Prévia do documento"></iframe></div>';root.appendChild(o);return o;}
function escala(o){const f=o.querySelector('iframe'),t=o.querySelector('.sm-tela'),k=Math.min(1,t.clientWidth/810);f.style.width='810px';f.style.height=(t.clientHeight/k)+'px';f.style.transform=`scale(${k})`;f.style.marginLeft=Math.max(0,(t.clientWidth-810*k)/2)+'px';}
async function preview(){await gravar();const o=sobre();escala(o);const r=await window.AVSMS_SAIDA.paginas(o.querySelector('iframe'),doc);o.querySelector('.sm-aviso').textContent=r.avisos.join(' ')||r.total+' página(s). Na impressão escolha "Salvar como PDF", margens "Nenhuma".';return r;}
function baixar(blob,nome){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);}
async function emitir(){const f=faltando(doc);if(f.length){alert('Preencha antes de emitir:\n• '+f.join('\n• '));return;}
  const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-9999px;width:810px;height:1200px';document.body.appendChild(fr);let r;try{r=await window.AVSMS_SAIDA.paginas(fr,doc);}finally{fr.remove();}
  if(r.avisos.length){alert(r.avisos.join('\n'));return;}
  if(!confirm('Emitir este documento? Depois disso, alterações só em uma nova versão.'))return;
  doc.status='Emitido';doc.updated=Date.now();doc.historico.push({em:Date.now(),por:profile.email,acao:'Emitido',versao:doc.versao});await gravar();records=await lido();form();}
async function novaVersao(){const antigo=doc;doc=JSON.parse(JSON.stringify(antigo));doc.id=uid();doc.origem=antigo.origem||antigo.id;doc.versao=antigo.versao+1;doc.status='Rascunho';doc.updated=Date.now();doc.historico.push({em:Date.now(),por:profile.email,acao:'Nova versão a partir da '+antigo.versao,versao:doc.versao});await gravar();records=await lido();form();}
function pendencias(docs){const rows=docs.flatMap(d=>d.items.map((x,i)=>({d,x,i}))).filter(({x})=>x.status!=='Concluída'&&(x.observacao||x.necessidade||x.correcao));
  const o=sobre();escala(o);const f=o.querySelector('iframe'),w=f.contentDocument;w.open();w.write(`<!doctype html><meta charset="utf-8"><title>Pendências ID-100</title><style>@page{size:A4 landscape;margin:10mm}body{font:10pt Arial;background:#fff;padding:12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:4px;text-align:left;vertical-align:top;white-space:pre-wrap}</style><h2>Relatório de pendências · ID-100</h2><p>${new Date().toLocaleDateString('pt-BR')} · ${rows.length} pendência(s)</p><table><tr><th>Local / data</th><th>Item</th><th>Observação / necessidade</th><th>Correção / ação</th><th>Responsável / prazo</th><th>Status</th></tr>${rows.map(({d,x,i})=>`<tr><td>${e(d.base)}\n${br(d.date)}</td><td>${i+1}</td><td>${e([x.observacao,x.necessidade].filter(Boolean).join('\n'))}</td><td>${e(x.correcao)}</td><td>${e(x.responsavelAcao)}\n${br(x.prazo)}</td><td>${e(x.status)}</td></tr>`).join('')}</table>`);w.close();o.querySelector('.sm-aviso').textContent=rows.length+' pendência(s). Este relatório é separado do ID-100.';}
/* ---------- Fase 2: revisão e aprovação no servidor (só com internet e só quando a pessoa pede) ---------- */
const api=(fn,...a)=>{if(typeof window.run!=='function')throw new Error('Abra pelo Avaliação SMS.');return window.run(fn,...a);};
const quando=t=>t?' em '+new Date(t).toLocaleString('pt-BR'):'';
function notaRev(){const r=doc&&doc.revisao;if(!r)return '';
  if(doc.status==='Em revisão')return `<p class="sm-note">Enviado para revisão${quando(r.enviadoEm)}. Enquanto estiver em revisão, o documento não pode ser alterado.</p>`;
  if(doc.status==='Devolvido')return `<p class="sm-note"><b>Devolvido por ${e(r.revisor)}</b>${quando(r.revisadoEm)}: ${e(r.parecer)}. Corrija e envie de novo.</p>`;
  if(doc.status==='Aprovado')return `<p class="sm-note"><b>Aprovado por ${e(r.revisor)}</b>${quando(r.revisadoEm)}${r.parecer?': '+e(r.parecer):''}. Alterações só em uma nova versão.</p>`;
  return '';}
async function enviarRevisao(){const f=faltando(doc);if(f.length){alert('Preencha antes de enviar:\n• '+f.join('\n• '));return;}
  if(!doc.regional){alert('Informe a regional antes de enviar.');return;}
  if(!navigator.onLine){alert('Sem internet: o envio para revisão precisa de conexão. O documento continua salvo neste aparelho.');return;}
  if(!confirm('Enviar este documento para revisão? Enquanto estiver em revisão ele não poderá ser alterado.'))return;
  await gravar();selo('Enviando para revisão…');
  const r=await api('appModeloEnviarRevisao',doc);
  doc.status='Em revisão';doc.revisao={id:r.id,enviadoEm:r.enviadoEm};doc.updated=Date.now();
  doc.historico.push({em:Date.now(),por:profile.email,acao:'Enviado para revisão',versao:doc.versao});await gravar();records=await lido();form();}
async function sincronizar(avisar){const ab=records.filter(d=>d.status==='Em revisão');
  if(!ab.length||!navigator.onLine){if(avisar)alert(navigator.onLine?'Nenhum documento em revisão.':'Sem internet.');return 0;}
  const res=await api('appModeloStatus',ab.map(d=>d.id));let n=0;
  for(const d of ab){const s=res.filter(x=>x.docId===d.id&&x.versao===d.versao).pop();if(!s||s.estado==='EM_REVISAO')continue;
    d.status=s.estado==='APROVADO'?'Aprovado':'Devolvido';d.revisao=Object.assign({},d.revisao,{id:s.id,revisor:s.revisor,revisadoEm:s.revisadoEm,parecer:s.parecer});d.updated=Date.now();
    d.historico.push({em:Date.now(),por:s.revisor,acao:d.status==='Aprovado'?'Aprovado no servidor':'Devolvido com parecer',versao:d.versao});await put(d);n++;}
  records=await lido();if(avisar)alert(n?n+' documento(s) atualizado(s).':'Ainda em revisão.');return n;}
async function carregarRevisoes(){const box=root&&root.querySelector('#smRev');if(!box)return;
  if(!navigator.onLine){box.innerHTML='<h2>Revisão e aprovação</h2><p class="sm-muted">Sem internet: a fila de revisão aparece quando houver conexão.</p>';return;}
  try{const l=await api('appModelosRevisaoListar');if(!root||!root.querySelector('#smRev'))return;const para=l.filter(x=>x.podeDecidir);
    const est={EM_REVISAO:'Em revisão',APROVADO:'Aprovado',DEVOLVIDO:'Devolvido'};
    const linha=x=>`<div class="sm-row sm-linha"><span><b>${e(x.tipoNome)}${x.numero?' · nº '+e(x.numero):''} · v${x.versao}</b><br>${e(x.unidade||x.titulo||'')} · ${e(x.regional)} · ${e(x.autor)} · ${est[x.estado]||e(x.estado)}</span>${x.podeDecidir?`<button class="primary" data-sm="revAbrir" data-id="${e(x.id)}">Revisar</button>`:''}${x.estado==='APROVADO'&&x.temArquivos?`${x.temPdf?`<button data-sm="baixarAprov" data-q="pdf" data-id="${e(x.id)}">PDF</button>`:''}<button data-sm="baixarAprov" data-q="docx" data-id="${e(x.id)}">DOCX</button>`:''}</div>`;
    box.innerHTML=`<h2>Revisão e aprovação</h2><p class="sm-muted">${para.length} documento(s) aguardando sua decisão.</p>${para.map(linha).join('')}<details><summary>Enviados e decididos no servidor (${l.length})</summary>${l.map(linha).join('')||'<p class="sm-muted">Nada enviado ainda.</p>'}</details>`;
  }catch(err){box.innerHTML='<h2>Revisão e aprovação</h2><p class="sm-muted">Não foi possível consultar a fila: '+e(err&&err.message)+'</p>';}}
let revAtual=null;
async function revAbrir(id){const r=await api('appModeloRevisaoAbrir',id);revAtual=r;const o=sobre();
  o.querySelector('.sm-barra').innerHTML='<button data-sm="prevClose">Voltar</button><textarea id="smParecer" rows="2" placeholder="Parecer (obrigatório para devolver)" style="flex:1;min-width:180px"></textarea><button data-sm="revDevolver">Devolver</button><button class="primary" data-sm="revAprovar">Aprovar</button>';
  escala(o);const p=await window.AVSMS_SAIDA.paginas(o.querySelector('iframe'),r.doc);
  o.querySelector('.sm-aviso').textContent=r.resumo.tipoNome+' · versão '+r.resumo.versao+' · autor '+r.resumo.autor+' · '+p.total+' página(s)'+(p.avisos.length?' · '+p.avisos.join(' '):'');}
async function revDecidir(dec){if(!revAtual)return;const par=((q('#smParecer')||{}).value||'').trim();
  if(dec==='DEVOLVIDO'&&par.length<5){alert('Escreva o parecer da devolução.');return;}
  if(!confirm(dec==='APROVADO'?'Aprovar este documento? A versão aprovada fica guardada e não pode ser alterada.':'Devolver ao autor com este parecer?'))return;
  let b64='';if(dec==='APROVADO'){const blob=await window.AVSMS_SAIDA.docx(revAtual.doc);b64=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]);fr.onerror=()=>no(fr.error);fr.readAsDataURL(blob);});}
  const r=await api('appModeloDecidir',revAtual.resumo.id,dec,par,b64);revAtual=null;const pv=q('#smPrev');if(pv)pv.remove();
  alert(dec==='APROVADO'?'Aprovado. DOCX'+(r.pdf?' e PDF guardados':' guardado')+' na pasta de aprovados.':'Devolvido ao autor com o parecer.');if(!doc)list();}
async function baixarAprov(id,qual){if(!id)return;const r=await api('appModeloBaixar',id,qual);const bin=atob(r.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);baixar(new Blob([u],{type:r.mime}),r.nome);}
function setPath(o,path,v){const p=path.split('.');let x=o;for(let i=0;i<p.length-1;i++)x=x[p[i]];x[p.at(-1)]=v;}
const mover=(a,i,d)=>{const j=i+d;if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];};
async function act(a,b){try{
  if(a==='close'){await gravar();root.remove();root=null;doc=null;q('#app').style.display='';return;}
  if(a==='back'){await gravar();records=await lido();list();return;}
  if(a==='new'){doc=fresh(b.dataset.kind);await gravar();records=await lido();root.scrollTop=0;form();return;}
  if(a==='open'){doc=records.find(x=>x.id===b.dataset.id);root.scrollTop=0;form();return;}
  if(a==='delete'){if(!confirm('Excluir este rascunho deste aparelho?'))return;await del(b.dataset.id);records=await lido();linhasLista();return;}
  if(a==='prevClose'){q('#smPrev').remove();return;}
  if(a==='imprimir'){const w=q('#smPrev iframe').contentWindow;w.focus();w.print();return;}
  if(a==='preview'){await preview();return;}
  if(a==='docx'){await gravar();baixar(await window.AVSMS_SAIDA.docx(doc),window.AVSMS_SAIDA.nomeArquivo(doc)+'.docx');return;}
  if(a==='pending'){await gravar();pendencias([doc]);return;}
  if(a==='pendAll'){pendencias(records.filter(x=>x.kind==='id100'));return;}
  if(a==='voice'){const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){alert('Ditado indisponível neste navegador.');return;}voice?.stop();voice=new R();voice.lang='pt-BR';const t=q('#'+b.dataset.target);voice.onresult=ev=>{t.value=[t.value,ev.results[0][0].transcript].filter(Boolean).join(' ');t.dispatchEvent(new Event('input',{bubbles:true}));};voice.onerror=()=>alert('Não foi possível usar o microfone.');voice.start();return;}
  if(a==='tool'){ed.tool=b.dataset.t;root.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x===b));q('#smTexto').hidden=ed.tool!=='txt';return;}
  if(a==='undo'){ed.marks.pop();ed.redesenha();return;}
  if(a==='clear'){ed.marks=[];ed.redesenha();return;}
  if(a==='edCancel'){q('#smEd').remove();ed=null;return;}
  if(a==='edOk'){ed.p.marks=ed.marks;q('#smEd').remove();ed=null;changed();miniaturas();return;}
  if(a==='novaVersao'){await novaVersao();return;}
  if(a==='enviarRev'){if(doc&&!bloqueado())await enviarRevisao();return;}
  if(a==='sincr'){const id=doc&&doc.id;await sincronizar(true);if(id){doc=records.find(x=>x.id===id)||doc;form();}return;}
  if(a==='revAbrir'){await revAbrir(b.dataset.id);return;}
  if(a==='revAprovar'){await revDecidir('APROVADO');return;}
  if(a==='revDevolver'){await revDecidir('DEVOLVIDO');return;}
  if(a==='baixarAprov'){await baixarAprov(b.dataset.id||(doc&&doc.revisao&&doc.revisao.id),b.dataset.q);return;}
  if(!doc||bloqueado())return;
  if(a==='emitir'){await emitir();return;}
  if(a==='addItem')doc.items.push(item());
  if(a==='removeItem'){if(!confirm('Excluir este item e suas fotos?'))return;doc.items.splice(+b.dataset.i,1);}
  if(a==='itemMove')mover(doc.items,+b.dataset.i,+b.dataset.d);
  if(a==='mark'){editor(achar(b.dataset.f));return;}
  if(a==='fotoMove'){const l=listaDe(b.dataset.f);mover(l,l.findIndex(p=>p.id===b.dataset.f),+b.dataset.d);}
  if(a==='fotoDel'){if(!confirm('Excluir esta foto?'))return;const l=listaDe(b.dataset.f);l.splice(l.findIndex(p=>p.id===b.dataset.f),1);}
  changed();form();
}catch(err){alert('Operação não concluída: '+(err&&err.message));}}
async function incluir(input){const files=[...input.files];if(!files.length||!doc||bloqueado())return;const d=doc;
  if(input.dataset.rep){const p=achar(input.dataset.rep),src=await photoData(files[0]);p.src=src;p.marks=[];}
  else{const alvo=input.dataset.photo,l=alvo==='alerta'?d.photos:d.items.find(i=>i.id===alvo).photos,max=alvo==='alerta'?5:3;
    for(const f of files){let p=alvo==='alerta'?l.find(x=>!x.src):null;if(!p){if(l.length>=max){alert('Limite de '+max+' fotos. As demais não foram incluídas.');break;}p=photo();l.push(p);}p.src=await photoData(f);}}
  d.updated=Date.now();await gravar();if(doc===d)form();}
async function open(user={}){
  if(root)return;profile=user;if(!profile.email){alert('Entre no Avaliação SMS para usar os modelos.');return;}
  try{records=await lido();}catch(err){alert('Não foi possível abrir os rascunhos locais: '+err.message);return;}
  root=document.createElement('section');root.id='smsModelos';root.setAttribute('aria-label','Modelos documentais de SMS');document.body.appendChild(root);q('#app').style.display='none';list();
  sincronizar(false).then(n=>{if(n&&root&&!doc)list();}).catch(()=>{});
  root.addEventListener('click',ev=>{const b=ev.target.closest('[data-sm]');if(b){ev.preventDefault();act(b.dataset.sm,b);}});
  root.addEventListener('input',ev=>{const t=ev.target;if(t.dataset.filtro){filtro[t.dataset.filtro]=t.value;linhasLista();return;}if(!doc||!t.dataset.mf)return;setPath(doc,t.dataset.mf,t.value);changed();});
  root.addEventListener('change',async ev=>{const t=ev.target;try{if(t.type==='file')await incluir(t);else if(t.dataset.mf==='tipo')form();}catch(err){alert('Foto não incluída: '+err.message);}});
  window.addEventListener('pagehide',()=>{if(doc&&!bloqueado())gravar();});
}
async function openKind(kind,user){await open(user);if(root&&['id100','alerta'].includes(kind))await act('new',{dataset:{kind}});}
return{open,openKind};
})();
