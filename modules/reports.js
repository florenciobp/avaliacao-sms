(function (root) {
  'use strict';
  const RESULT = { S:'Conforme', C:'Conforme', I:'Não conforme', NC:'Não conforme',
    N:'Não conforme', AP:'Atendimento parcial', NA:'Não aplicável', P:'Pendente' };
  const STATE = { VALIDADO:'Validado', EM_REVISAO:'Em revisão', PENDENTE:'Devolvido', RASCUNHO:'Rascunho' };
  const status = code => RESULT[code] || 'Não avaliado';
  const string = value => value == null ? '' : String(value);
  const normalize = value => string(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

  function sections(record, cfg, rows) {
    const d = record.dados || {}, groups = [];
    const segCode = string(d.formulario).split(' · ')[0];
    const seg = record.modulo === 'seguranca' && (cfg.seg || {})[segCode];
    const inspection = cfg.insp?.[record.modulo];
    const add = (id, label, items) => { if (items.length) groups.push({id,label,items}); };
    const req = (id, label, value, aliases=[]) => ({
      id, label, result:status(value?.v || value),
      details:string(value?.obs), aliases
    });
    if (seg) {
      for (const part of [{name:'',sections:seg.secoes || []}, {name:'Meio Ambiente · ',sections:seg.extra?.secoes || []}]) {
        for (const group of part.sections) {
          let title = part.name + group.t;
          if (!part.name && segCode === 'MA') title = 'Meio Ambiente · ' + title;
          add('seg:' + group.id, title, group.itens.map(([key,label]) => {
            const number = string(label).match(/^\d+/)?.[0];
            return req('seg:' + key,label,d.itens?.[key],number ? ['[Item ' + number + '] '] : []);
          }));
        }
      }
    }
    if (inspection?.itens?.length) add('insp', inspection.itensTitulo || 'Requisitos', inspection.itens.map(([id,title]) => req('insp:'+id,title,d.itens?.[id])));
    if (record.modulo === 'preop') {
      for (const area of cfg.id209 || []) for (const comp of area.comps) {
        add('preop:' + comp.n, comp.n, comp.itens.map(([id,label]) => req('preop:' + id,label,{v:d.itens?.[id],obs:d.obsItens?.[id]})));
      }
    }
    const kitTrigger = cfg.segKit?.[segCode];
    const hasKit = record.modulo === 'kitamb' || (seg && (d.kit || d.kitOutros ||
      (kitTrigger && d.itens?.[kitTrigger]?.v === 'S') || (segCode === 'F1' && d.itens?.ma12?.v === 'S')));
    if (hasKit && cfg.kit?.itens) {
      const items = cfg.kit.itens.map(([id,label]) => {
        const value = d.kit?.[id] || {};
        return { ...req('kit:' + id,label,value,['[Kit Ambiental ' + id + '] ']),
          details: [value.qtd != null && value.qtd !== '' ? 'Encontrado: '+value.qtd : '',
            value.min != null && value.min !== '' ? 'Mínimo: '+value.min : '', value.uso, value.obs].filter(Boolean).join(' · ') };
      });
      for (const [index,value] of (d.kitOutros || []).entries()) items.push(req('kit:outro:' + index, value.nome || 'Outro item',value));
      if (d.lacre) items.push({id:'kit:lacre',label:'Lacre do kit',result:'Informação',
        details:[d.lacre, d.lacreNum, d.lacreNovo].filter(Boolean).join(' · '),aliases:[]});
      if (d.reposicao) items.push({id:'kit:reposicao',label:'Reposição',result:'Informação',
        details:[d.reposicao,d.prazoReposicao].filter(Boolean).join(' · '),aliases:[]});
      add('kit','Meio Ambiente · Kit Ambiental',items);
    }
    const structured = Boolean(seg || inspection?.itens?.length || record.modulo === 'preop' || hasKit);
    const values = structured ? (cfg.campos?.[record.modulo] || []).filter(([key]) =>
      key !== 'fotos' && d[key] != null && d[key] !== '' && typeof d[key] !== 'object')
      .map(([key,label]) => [label,d[key],key]) : rows;
    add('registro','Dados do registro',values.map(([label,value,key],index) =>
      ({id:'campo:'+(key||index),label,result:'Informação',details:typeof value === 'boolean' ? value ? 'Sim' : 'Não' : string(value),aliases:[]})));
    return groups;
  }

  function photoSelection(record, media, selected, completeSelection) {
    const references = new Map((record.dados?.app?.fotos || []).map(photo => [String(photo.id),photo.item || '']));
    const aliases = selected.flatMap(item => item.aliases || []);
    return (media?.fotos || []).filter(photo => {
      if (!/^data:image\/(?:jpeg|png);base64,[a-z0-9+/=]+$/i.test(photo.src || '')) return false;
      const caption = references.get(String(photo.id)) || photo.item || '';
      return completeSelection || aliases.some(alias => caption.startsWith(alias));
    }).map(photo => ({id:String(photo.id),src:photo.src,label:references.get(String(photo.id)) || photo.item || 'Evidência fotográfica'}));
  }

  function element(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    node.textContent = text;
    for (const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
    return node;
  }

  function pdf(jsPDF, record, selection, cfg) {
    const {items, photos, title, portrait, photoCount, notes, captions, filters} = selection;
    const doc = new jsPDF({orientation:portrait?'p':'l',unit:'mm',format:'a4',compress:true});
    const width = doc.internal.pageSize.getWidth(), height = doc.internal.pageSize.getHeight();
    const margin = 16, usable = width - 2 * margin;
    let y;
    const heading = () => {
      doc.setFillColor(41,54,132);
      doc.rect(0,0,width,22,'F');
      if (cfg.logo) try { doc.addImage(cfg.logo,'PNG',margin,6,46,5.4); } catch {}
      doc.setTextColor(255); doc.setFontSize(9);
      doc.text('BRASERV | GERÊNCIA DE SMS',margin,17);
      doc.setTextColor(24,37,74); y=31;
    };
    const ensure = amount => { if (y + amount > height-17) { doc.addPage(); heading(); } };
    const text = (value,size=10,bold=false) => {
      doc.setFont('helvetica',bold?'bold':'normal'); doc.setFontSize(size);
      for (const line of doc.splitTextToSize(string(value),usable)) {
        ensure(5); doc.text(line,margin,y); y+=5;
      }
    };
    heading();
    text(title,15,true);
    text('RELATÓRIO DE ABRANGÊNCIA PARCIAL · MINUTA',11,true);
    text('Documento extraído da avaliação original. Consulte a emissão institucional para o documento integral.');
    text('Avaliação ' + record.id + ' · versão ' + (record.versao ?? '—'));
    text('Unidade: ' + string(record.unidade) + ' · Regional: ' + string(record.regional));
    text('Avaliador: ' + string(record.dados?.app?.nome || record.criadoPor));
    text('Data da avaliação: ' + string(record.data) + ' · Emissão: ' + new Date().toLocaleString('pt-BR'));
    text('Status da avaliação de origem: ' + (STATE[record.status] || 'Não informado'));
    text('Configuração do documento: AVSMS 2.0 HML.1 · ' + filters);
    text('Abrangência: ' + items.length + ' itens selecionados de ' + selection.total + '. Sem cálculo de conformidade global.');
    y+=3;
    let current;
    for (const item of items) {
      if (item.group !== current) { current=item.group; ensure(14); y+=2; text(current,12,true); }
      text(item.label + ' · ' + item.result,10,true);
      if (notes && item.details) text(item.details);
    }
    if (photos.length) {
      let index=0;
      for (const photo of photos) {
        if (index % photoCount === 0) { doc.addPage(); heading(); text('Evidências selecionadas · ID-100',12,true); }
        const slot=(height-55)/photoCount;
        const props=doc.getImageProperties(photo.src);
        const scale=Math.min(usable/props.width,(slot-12)/props.height);
        const w=props.width*scale,h=props.height*scale;
        doc.addImage(photo.src,photo.src.startsWith('data:image/png')?'PNG':'JPEG',margin+(usable-w)/2,y,w,h);
        y+=h+4;
        if (captions) text(string(photo.label).slice(0,160),9);
        y=36+((index%photoCount)+1)*slot;
        index++;
      }
    }
    for (let page=1;page<=doc.getNumberOfPages();page++) {
      doc.setPage(page); doc.setFontSize(8); doc.setTextColor(70);
      doc.text('Minuta · ' + string(record.id).slice(0,28) + ' · ' + page + '/' + doc.getNumberOfPages(),margin,height-8);
    }
    return doc;
  }

  function open(record, cfg, media, rows) {
    const groups = sections(record,cfg,rows);
    if (!groups.length) return false;
    document.getElementById('avReport')?.remove();
    const dialog = element('dialog','',{id:'avReport','aria-labelledby':'avReportTitle'});
    dialog.append(element('h2','PDF personalizado',{id:'avReportTitle'}));
    dialog.append(element('p','Escolha o recorte da avaliação. PDF emitido neste teste é uma minuta.'));
    const search=element('input','',{type:'search',placeholder:'Pesquisar tópico ou requisito','aria-label':'Pesquisar'});
    const filter=element('select','',{'aria-label':'Filtrar por resultado'});
    ['Todos os resultados',...Object.values(RESULT),'Não avaliado'].filter((value,index,all)=>all.indexOf(value)===index)
      .forEach((value,index)=>filter.append(element('option',value,{value:index?value:''})));
    const title=element('input','',{value:'Avaliação SMS · ' + string(record.titulo).slice(0,100),maxlength:'130','aria-label':'Título do relatório'});
    const orientation=element('select','',{'aria-label':'Orientação'});
    orientation.append(element('option','Retrato',{value:'p'}),element('option','Paisagem',{value:'l'}));
    const count=element('select','',{'aria-label':'Fotografias por página'});
    ['1','2','4'].forEach(v=>count.append(element('option',v+' foto(s) por página',{value:v})));
    const notes=element('input','',{type:'checkbox',checked:''}), captions=element('input','',{type:'checkbox',checked:''});
    const label = (control,text) => { const field=element('label','');field.append(control,document.createTextNode(' '+text));return field; };
    const list=element('div',''), imgs=element('fieldset',''), summary=element('p','',{role:'status'});
    imgs.append(element('legend','Evidências disponíveis para o recorte'));
    const preview=element('section','',{hidden:''});
    const generate=element('button','Baixar PDF',{type:'button',disabled:''});
    const check=element('button','Pré-visualizar',{type:'button'});
    const close=element('button','Voltar ao registro',{type:'button'});
    const selection=new Set(), chosenMedia=new Set();
    let visible=[], snapshot=null;
    const total=groups.reduce((n,g)=>n+g.items.length,0);
    const all=groups.flatMap(g=>g.items.map(item=>({...item,group:g.label,groupId:g.id})));
    const selectedItems=()=>visible.filter(item=>selection.has(item.id));
    const available=()=>photoSelection(record,media,selectedItems(),selectedItems().length===total);
    const invalidate=()=>{
      snapshot=null; generate.disabled=true; preview.hidden=true;
      summary.textContent=selectedItems().length+' requisito(s) selecionado(s) de '+total+'.';
      imgs.replaceChildren(element('legend','Evidências disponíveis para o recorte'));
      const choices=available();
      if (!choices.length) imgs.append(element('p','Sem fotografias vinculadas e disponíveis para esta seleção.'));
      for(const photo of choices){
        const b=element('input','',{type:'checkbox'});
        b.checked=chosenMedia.has(photo.id);
        b.onchange=()=>{if(b.checked)chosenMedia.add(photo.id);else chosenMedia.delete(photo.id);invalidate();};
        imgs.append(label(b,photo.label));
      }
    };
    function renderList(){
      const term=normalize(search.value);
      visible = all.filter(i=>(!filter.value||i.result===filter.value)&&(!term||normalize(i.group+' '+i.label).includes(term)));
      list.replaceChildren();
      for(const group of groups){
        const items=visible.filter(i=>i.groupId===group.id);
        if(!items.length)continue;
        const details=element('details','',{open:''});
        details.append(element('summary',group.label));
        const selectGroup=element('button','Selecionar tópico',{type:'button'});
        selectGroup.onclick=()=>{for(const i of items)selection.add(i.id);renderList();};
        details.append(selectGroup);
        for(const item of items){
          const field=element('input','',{type:'checkbox'});
          field.checked=selection.has(item.id);
          field.onchange=()=>{if(field.checked)selection.add(item.id);else selection.delete(item.id);invalidate();};
          details.append(label(field,item.label+' · '+item.result));
        }
        list.append(details);
      }
      invalidate();
    }
    const allBtn=element('button','Selecionar resultados exibidos',{type:'button'});
    allBtn.onclick=()=>{for(const i of visible)selection.add(i.id);renderList();};
    const none=element('button','Desmarcar todos',{type:'button'});
    none.onclick=()=>{selection.clear();chosenMedia.clear();renderList();};
    close.onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    check.onclick=()=>{
      const items=selectedItems();
      if (!items.length || !title.value.trim()) { summary.textContent='Selecione pelo menos um requisito e informe o título.';return; }
      snapshot={items,photos:available().filter(photo=>chosenMedia.has(photo.id)),total,title:title.value.trim(),portrait:orientation.value==='p',
        photoCount:Number(count.value),notes:notes.checked,captions:captions.checked,
        filters:[filter.value||'Todos os resultados',search.value?'Busca: '+search.value:''].filter(Boolean).join(' · ')};
      preview.replaceChildren(element('h3',snapshot.title),element('p','RELATÓRIO DE ABRANGÊNCIA PARCIAL · MINUTA'),
        element('p',items.length+' item(ns) · '+snapshot.photos.length+' foto(s) · '+snapshot.filters),
        ...items.map(x=>element('p',x.group+' › '+x.label+' · '+x.result)));
      preview.hidden=false;generate.disabled=false;
    };
    generate.onclick=()=>{
      try {
        if (!snapshot || typeof root.jspdf?.jsPDF !== 'function') throw new Error();
        pdf(root.jspdf.jsPDF,record,snapshot,cfg).save('AVSMS_Parcial_'+string(record.id).replace(/[^a-z0-9-]/gi,'').slice(0,50)+'.pdf');
      } catch { summary.textContent='Não foi possível compor este PDF. Tente reduzir o volume de fotos ou abrir o aplicativo online.'; }
    };
    search.oninput=renderList; filter.onchange=renderList;
    for(const control of [title,orientation,count,notes,captions]) control.oninput=invalidate;
    dialog.append(title, search, filter, allBtn, none,list,imgs,orientation,count,
      label(notes,'Incluir observações e dados complementares'),label(captions,'Incluir legendas'),
      summary,check,preview,generate,close);
    document.body.append(dialog);renderList();dialog.showModal();
    return true;
  }

  const api={sections,photoSelection,pdf,open};
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.AVSMS_REPORTS=api;
})(typeof window === 'undefined' ? globalThis : window);
