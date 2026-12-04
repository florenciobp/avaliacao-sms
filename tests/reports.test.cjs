const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../modules/pdf-selection.gs'), 'utf8');
const registro = { id:'TESTE-REG-01', modulo:'seguranca', versao:2, status:'VALIDADO', dados:{} };
const dados = {
  seg: {
    secoes:[{ t:'Segurança operacional', itens:[{t:'1 · Travas da sonda'}] }],
    f3:{ secoes:[{ t:'Controle ambiental', itens:[{t:'8 · Resíduos'}] }] },
    nc:['Anotação global'], conclusao:'Conclusão global'
  },
  kit:{ status:'Kit incompleto', faltas:['Barreira · Falta'], itens:[{t:'Manta',n:1},{t:'Barreira',n:2}] },
  fotos:[
    { n:'01', item:'[Kit Ambiental k01] Manta', src:'manta' },
    { n:'02', item:'[Item 1] Travas', src:'travas' }
  ],
  linhas:[], desvios:[], assinaturas:[{ nome:'Assinatura de teste' }],
  calculo:'Indicador original', status:'Validado', geradoEm:'hoje'
};
const context = {
  appEntrar_: token=>token, avsmsEncontrar_:()=>registro,
  avsmsPodeVer_: u=>u==='permitido',
  avsmsKitLinhas_:()=>[{k:'k01'},{k:'k02'}],
  appDocDados_:()=>dados,
  avsmsPdfBlob_: (dados, nome)=>({ getBytes: () => ({dados,nome}) }),
  Utilities: { base64Encode: x=>x }
};
vm.createContext(context);
vm.runInContext(source,context);

function selecionar(itens,fotos,versao=2) {
  return {modo:'parcial',versao,itens,fotos};
}

test('Kit Ambiental reutiliza o objeto do renderizador com a ordem, a assinatura e o status originais',()=>{
  const original=JSON.stringify(dados);
  const catalogo=context.appOpcoesPdf('permitido','TESTE-REG-01');
  assert.deepEqual(Array.from(catalogo.grupos,g=>g.id),['seg:0','f3:0','kit']);
  assert.equal(catalogo.fotos[0].requisito,'kit:0');
  const pdf=context.appGerarPdfParcial('permitido','TESTE-REG-01',selecionar(['kit:1','kit:0'],['foto:0']));
  const p=pdf.base64.dados;
  assert.equal(p.seg,null);
  assert.equal(p.checklist,undefined);
  assert.deepEqual(p.kit.itens.map(x=>x.t),['Manta','Barreira']);
  assert.deepEqual(p.fotos.map(x=>x.src),['manta']);
  assert.strictEqual(p.assinaturas,dados.assinaturas);
  assert.equal(p.status,dados.status);
  assert.equal(p.kit.status,dados.kit.status);
  assert.match(p.geradoEm,/ABRANGÊNCIA PARCIAL/);
  assert.equal(pdf.nome,'AVSMS_seguranca_TESTE-REG-01_v2_PARCIAL.pdf');
  assert.equal(JSON.stringify(dados),original);
});

test('Rejeita versões antigas, evidência alheia e acesso sem autorização',()=>{
  assert.throws(()=>context.appGerarPdfParcial('permitido','id',selecionar(['kit:0'],[],1)),/avaliação mudou/);
  assert.throws(()=>context.appGerarPdfParcial('permitido','id',selecionar(['kit:0'],['foto:1'])),/requisito associado/);
  assert.throws(()=>context.appGerarPdfParcial('permitido','id',selecionar(['kit:0'],['foto:2'])),/indisponíveis/);
  assert.throws(()=>context.appOpcoesPdf('outra','id'),/Registro não disponível/);
  assert.throws(()=>context.appGerarPdfParcial('permitido','id',selecionar([],[])),/Selecione algum/);
});

test('A projeção retém grupos aninhados, equipamentos, desvios e evidências conforme a modalidade',()=>{
  const filtrar=(d,p)=>context.avsmsPdfSelecao_({...dados,seg:null,kit:null,fotos:[],...d},registro,p);
  const ch={grupos:[{ sistema:'Sistema', comps:[{nome:'Motor', itens:[{t:'A'},{t:'B'}]}] }],assin:['Op']};
  assert.deepEqual(filtrar({checklist:ch},selecionar(['pre:0:0:1'],[])).checklist.grupos[0].comps[0].itens,[{t:'B'}]);
  const insp={itens:[{t:'Checklist'}],linhas:[{chave:'ID 1'},{chave:'ID 2'}]};
  assert.deepEqual(filtrar({insp},selecionar(['insp:equipamentos:1'],[])).insp.linhas,[{chave:'ID 2'}]);
  const des=[{cod:'A',descricao:'Sim'},{cod:'B',descricao:'Não'}];
  assert.deepEqual(filtrar({desvios:des},selecionar(['desvios:1'],[])).desvios,[des[1]]);
  assert.throws(()=>filtrar({rf:{},fotos:dados.fotos},selecionar(['rf:0'],[])),/fotografia liberada/);
});
