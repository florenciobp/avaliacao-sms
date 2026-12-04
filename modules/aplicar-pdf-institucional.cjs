'use strict';

const fs = require('node:fs');
const path = require('node:path');

function substituir(texto, original, novo) {
  const posicao = texto.indexOf(original);
  if (posicao === -1 || texto.indexOf(original, posicao + original.length) !== -1)
    throw new Error('Trecho de origem ausente ou ambíguo: ' + original.slice(0, 120));
  return texto.slice(0, posicao) + novo + texto.slice(posicao + original.length);
}

function naFuncao(codigo, nome, aplicar) {
  const inicio = codigo.indexOf('function ' + nome + '(');
  if (inicio < 0) throw new Error('Função original ausente: ' + nome);
  const resto = codigo.slice(inicio + 1);
  const posicaoSeguinte = resto.search(/^function \w+\(/m);
  const fim = posicaoSeguinte < 0 ? codigo.length : inicio + 1 + posicaoSeguinte;
  return codigo.slice(0, inicio) + aplicar(codigo.slice(inicio, fim)) + codigo.slice(fim);
}

function adaptar(codigo, documento, modulo) {
  codigo = substituir(codigo, "  'appGerarPdf', 'appInspUltima',",
    "  'appGerarPdf', 'appOpcoesPdf', 'appGerarPdfParcial', 'appInspUltima',");
  codigo = naFuncao(codigo, 'appPdf_', js => {
    const avaliacao = "  const t = HtmlService.createTemplateFromFile('Documento');\n  t.d = appDocDados_(r);\n" +
      "  const blob = Utilities.newBlob(t.evaluate().getContent(), 'text/html', nome.replace('.pdf', '.html')).getAs('application/pdf').setName(nome);";
    return substituir(js, avaliacao, '  const blob = avsmsPdfBlob_(appDocDados_(r), nome);');
  });
  codigo = naFuncao(codigo, 'sgiForms_', js => substituir(js,
    '    if (/F3|F4/.test(d.seg.codigo)) F.push(sgiLV_(d, d.seg, true)); else F.push(sgiF1_(d));',
    '    if (!d.seg.somenteF3) {\n      if (/F3|F4/.test(d.seg.codigo)) F.push(sgiLV_(d, d.seg, true)); else F.push(sgiF1_(d));\n    }'));
  for (const nome of ['sgiF1_', 'sgiLV_']) {
    codigo = naFuncao(codigo, nome, js => {
      for (const trecho of [
        "bl.push(sgiLista_('NÃO CONFORMIDADES ENCONTRADAS', g.nc",
        "bl.push(sgiTxt_('AÇÕES E RECOMENDAÇÕES', g.acoes, W));",
        "bl.push(sgiTxt_('CONCLUSÃO', g.conclusao, W));"
      ]) js = substituir(js, trecho, 'if (!d.parcial) ' + trecho);
      if (nome === 'sgiLV_') {
        js = substituir(js, '  bl.push({ tab:', '  if (linhas.length) bl.push({ tab:');
      }
      return js;
    });
  }
  codigo = naFuncao(codigo, 'sgiP008_', js => {
    js = substituir(js, "  /* Extintores:", "  if (!d.parcial || q.linhas.length) {\n  /* Extintores:");
    return substituir(js, "  const obs = q.linhas", "  }\n  const obs = q.linhas");
  });
  codigo = naFuncao(codigo, 'appDocDados_', js => {
    js = substituir(js, 'function appDocDados_(r)', 'function appDocDados_(r, descreverFotos)');
    return substituir(js,
      "src: appB64_(r.modulo === 'fotografico' && L.length <= 12 ? f.id : f.mini) || appB64_(f.mini), url: f.url",
      "src: descreverFotos ? '' : (appB64_(r.modulo === 'fotografico' && L.length <= 12 ? f.id : f.mini) || appB64_(f.mini)), url: f.url");
  });
  // A tabela genérica só precisa existir se houver linhas no recorte.
  const marcador = '<? d.linhas.forEach(function(r){ ?>';
  const linha = documento.indexOf(marcador);
  if (linha < 0) throw new Error('Tabela original de informações ausente.');
  const tabela = documento.lastIndexOf('<table', linha);
  const fim = documento.indexOf('</table>', linha);
  if (tabela < 0 || fim < 0) throw new Error('Limites da tabela original não encontrados.');
  documento = documento.slice(0, tabela) + '<? if (!d.parcial || d.linhas.length) { ?>' +
    documento.slice(tabela, fim + 8) + '<? } ?>' + documento.slice(fim + 8);

  return {
    codigo: codigo + '\n' + modulo + `
function avsmsPdfBlob_(dados, nome) {
  const t = HtmlService.createTemplateFromFile('Documento');
  t.d = dados;
  return Utilities.newBlob(t.evaluate().getContent(), 'text/html', nome.replace('.pdf', '.html')).getAs('application/pdf').setName(nome);
}
`,
    documento
  };
}

if (require.main === module) {
  const [pastaFonte, pastaSaida] = process.argv.slice(2);
  if (!pastaFonte || !pastaSaida || path.resolve(pastaFonte) === path.resolve(pastaSaida))
    throw new Error('Informe uma pasta da fonte institucional e outra para a saída de homologação.');
  const ler = nome => fs.readFileSync(path.join(pastaFonte, nome), 'utf8');
  const modulo = fs.readFileSync(path.join(__dirname, 'pdf-selection.gs'), 'utf8');
  const resultado = adaptar(ler('Código.gs'), ler('Documento.html'), modulo);
  fs.mkdirSync(pastaSaida, { recursive: true });
  fs.writeFileSync(path.join(pastaSaida, 'Código.gs'), resultado.codigo);
  fs.writeFileSync(path.join(pastaSaida, 'Documento.html'), resultado.documento);
}

module.exports = { adaptar };
