const placeholder = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','icon-192.png'));
const pixel='data:image/png;base64,'+placeholder.toString('base64');
const config={
  email:'autora@example.test', nome:'Autora de teste', matricula:'1234', papel:'AUTOR', regionais:['BA'],
  temPin:true, revisores:{}, modulos:{seguranca:{nome:'Inspeção de segurança',fonte:'IT_SMS_007'}},
  campos:{seguranca:[['inspetor','Inspetor','text',true],['fotos','Fotos','photos',false]],kitamb:[]},
  seg:{F1:{codigo:'IT_SMS_007 F1',revisao:'03',secoes:[{id:'seg-a',t:'Segurança operacional',itens:[['s1','1 · Travas da sonda']]}],
    extra:{secoes:[{id:'ma-b',t:'Condições ambientais',itens:[['ma12','12 · Kit disponível'],['ma13','13 · Lacre do kit']]}]}}},
  segKit:{F1:'ma12'}, kit:{itens:[['abs','Manta absorvente'],['bar','Barreira de contenção']]}
};
const record={id:'TESTE-REG-01', versao:2, modulo:'seguranca', regional:'BA', unidade:'Sonda fictícia', data:'2026-12-04',
  status:'VALIDADO', titulo:'Inspeção completa fictícia', criadoPor:config.email,
  dados:{formulario:'F1 · Sonda (SPT)', inspetor:config.nome,
    itens:{s1:{v:'S',obs:'Fora do recorte'},ma12:{v:'S'},ma13:{v:'I',obs:'Lacre danificado'}},
    kit:{abs:{v:'S',min:'3',qtd:'4'},bar:{v:'I',min:'2',qtd:'0',obs:'Reposição solicitada'}}, lacre:'Rompido',
    app:{nome:config.nome, fotos:[{id:'kit1',item:'[Kit Ambiental abs] Foto da manta'}, {id:'kit2',item:'[Kit Ambiental bar] Foto da barreira'}, {id:'other',item:'[Item 1] Foto das travas'}]}}};
const media={assinaturas:{},fotos:record.dados.app.fotos.map(photo=>({...photo,src:pixel}))};
module.exports={config,record,media,pixel};
