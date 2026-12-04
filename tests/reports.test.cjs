const assert=require('node:assert/strict');
const {test}=require('node:test');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,writeFileSync,rmSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {sections,photoSelection,pdf}=require('../modules/reports.js');
const {jsPDF}=require('../modules/jspdf.umd.min.js');
const {config,record,media}=require('./fixture.cjs');

test('Kit Ambiental pode ser extraído da avaliação integral sem mudar os dados',()=>{
  const before=JSON.stringify(record);
  const original=sections(record,config,[]);
  const kit=original.find(group=>group.id==='kit');
  assert.ok(original.some(group=>group.id==='seg:seg-a'));
  assert.deepEqual(kit.items.map(item=>item.id),['kit:abs','kit:bar','kit:lacre']);
  assert.deepEqual(kit.items.slice(0,2).map(item=>item.result),['Conforme','Não conforme']);
  assert.equal(JSON.stringify(record),before);
});

test('Fotos de outros tópicos ficam fora e é possível selecionar uma só',()=>{
  const kit=sections(record,config,[]).find(group=>group.id==='kit');
  assert.deepEqual(photoSelection(record,media,kit.items,false).map(photo=>photo.id),['kit1','kit2']);
  assert.deepEqual(photoSelection(record,media,[kit.items[1]],false).map(photo=>photo.id),['kit2']);
  assert.deepEqual(photoSelection(record,null,kit.items,false),[]);
});

test('Gera PDF real de um requisito e preserva versão, status e abrangência',()=>{
  const kit=sections(record,config,[]).find(group=>group.id==='kit');
  const out=pdf(jsPDF,record,{items:[{...kit.items[1],group:kit.label}],photos:photoSelection(record,media,[kit.items[1]],false),title:'Kit Ambiental',
    portrait:false,photoCount:2,notes:true,captions:true,filters:'Não conforme',total:7},config);
  const scratch=mkdtempSync(join(tmpdir(),'avs-report-'));
  try {
    const path=join(scratch,'kit.pdf');
    writeFileSync(path,Buffer.from(out.output('arraybuffer')));
    const text=execFileSync('pdftotext',[path,'-'],{encoding:'utf-8'});
    for(const required of ['ABRANGÊNCIA PARCIAL','MINUTA','TESTE-REG-01','versão 2','Validado','Barreira de contenção','Reposição solicitada','Foto da barreira']) assert.match(text,new RegExp(required));
    assert.doesNotMatch(text,/Manta absorvente|Travas da sonda|Foto da manta|Foto das travas/);
  } finally { rmSync(scratch,{recursive:true,force:true}); }
});
