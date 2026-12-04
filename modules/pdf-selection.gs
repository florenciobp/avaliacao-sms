/**
 * Projetar exclusivamente o conteúdo do objeto de emissão. O registro e seus
 * cálculos são lidos pelo pipeline existente e nunca são gravados por este módulo.
 */
function avsmsPdfSelecao_(d, registro, pedido) {
  const grupos = [];
  const dados = registro.dados;
  const temSgi = !!(d.seg || d.kit || d.checklist || d.insp || d.rf || d.fotos.length);
  function grupo(id, titulo, linhas, rotulo, vinculo) {
    if (!linhas.length) return;
    grupos.push({
      id, titulo,
      itens: linhas.map((linha, i) => ({
        id: id + ':' + i, titulo: rotulo(linha, i),
        vinculo: vinculo ? vinculo(linha, i) : ''
      }))
    });
  }
  const titulo = x => x.t;
  const itemSeg = x => {
    const numero = /^(\d+)\s*·/.exec(x.t);
    return numero ? '[Item ' + numero[1] + '] ' : '';
  };
  if (d.checklist) d.checklist.grupos.forEach((s, i) => s.comps.forEach((c, j) =>
    grupo('pre:' + i + ':' + j, s.sistema + ' · ' + c.nome, c.itens, titulo)));
  if (d.insp) {
    grupo('insp:requisitos', d.insp.itensTitulo || 'Requisitos da inspeção', d.insp.itens, titulo);
    grupo('insp:equipamentos', d.insp.tabelaTitulo || 'Equipamentos', d.insp.linhas, x => x.chave);
  }
  if (d.seg) {
    d.seg.secoes.forEach((s, i) => grupo('seg:' + i, s.t, s.itens, titulo, itemSeg));
    if (d.seg.f3) d.seg.f3.secoes.forEach((s, i) =>
      grupo('f3:' + i, s.t, s.itens, titulo, itemSeg));
    if (d.seg.ap) grupo('ap', 'Avaliação preliminar', [d.seg.ap], x => x.ocorrencia,
      () => '[Avaliação preliminar] ');
  }
  if (d.kit) {
    const kit = avsmsKitLinhas_(dados);
    grupo('kit', 'Kit Ambiental', d.kit.itens, titulo,
      (x, i) => kit[i] ? '[Kit Ambiental ' + kit[i].k + '] ' : '');
  }
  if (d.rf) grupo('rf', 'Registro fotográfico', [d.rf], () => 'Dados do serviço e responsáveis');
  if (!temSgi) {
    grupo('dados', 'Informações da avaliação', d.linhas, x => x.k);
    grupo('desvios', 'Desvios', d.desvios, x => x.cod + ' · ' + x.descricao);
    if (d.calculo) grupo('calculo', 'Resultado global', [d.calculo], () => 'Resultado da avaliação original');
  }
  const reqs = grupos.flatMap(g => g.itens);
  const fotos = d.fotos.map((f, i) => {
    const candidatos = reqs.filter(r => r.vinculo && f.item.startsWith(r.vinculo));
    return {
      id: 'foto:' + i, titulo: f.item || 'Fotografia ' + f.n,
      requisito: candidatos.length === 1 ? candidatos[0].id : null
    };
  });

  if (pedido.modo === 'opcoes') return { versao: registro.versao, grupos, fotos };
  if (pedido.modo !== 'parcial' || pedido.versao !== registro.versao)
    throw new Error('A avaliação mudou. Reabra o registro antes de emitir o PDF.');
  function validar(ids, disponiveis) {
    const permitidos = new Set(disponiveis.map(x => x.id));
    if (!Array.isArray(ids) || ids.length > permitidos.size || new Set(ids).size !== ids.length ||
        ids.some(id => typeof id !== 'string' || !permitidos.has(id)))
      throw new Error('A seleção contém itens indisponíveis. Reabra o registro.');
    return new Set(ids);
  }
  const incluir = validar(pedido.itens, reqs);
  const incluirFotos = validar(pedido.fotos, fotos);
  if (![...incluir, ...incluirFotos].length) throw new Error('Selecione algum conteúdo para o PDF.');
  if (fotos.some(f => incluirFotos.has(f.id) && f.requisito && !incluir.has(f.requisito)))
    throw new Error('Inclua também o requisito associado à fotografia.');

  // No relatório fotográfico validado, a emissão precisa conter evidência.
  if (d.rf && registro.status === 'VALIDADO' && !incluirFotos.size)
    throw new Error('Selecione pelo menos uma fotografia liberada do registro fotográfico.');
  const recorte = (id, lista) => lista.filter((x, i) => incluir.has(id + ':' + i));
  const secoes = (id, lista) => lista.map((s, i) => ({ ...s, itens: recorte(id + ':' + i, s.itens) }))
    .filter(s => s.itens.length);
  const p = {
    ...d, parcial: true, geradoEm: d.geradoEm + ' · ABRANGÊNCIA PARCIAL',
    linhas: recorte('dados', d.linhas), desvios: recorte('desvios', d.desvios),
    calculo: incluir.has('calculo:0') ? d.calculo : '',
    fotos: d.fotos.filter((f, i) => incluirFotos.has('foto:' + i))
  };
  if (d.checklist) {
    const gs = d.checklist.grupos.map((g, i) => ({
      ...g, comps: g.comps.map((c, j) => ({ ...c, itens: recorte('pre:' + i + ':' + j, c.itens) }))
        .filter(c => c.itens.length)
    })).filter(g => g.comps.length);
    p.checklist = gs.length ? { ...d.checklist, grupos: gs } : null;
  }
  if (d.insp) {
    const itens = recorte('insp:requisitos', d.insp.itens);
    const linhas = recorte('insp:equipamentos', d.insp.linhas);
    p.insp = itens.length || linhas.length ? { ...d.insp, itens, linhas } : null;
  }
  if (d.seg) {
    const principal = secoes('seg', d.seg.secoes);
    const extra = d.seg.f3 ? secoes('f3', d.seg.f3.secoes) : [];
    const ap = incluir.has('ap:0') ? d.seg.ap : null;
    p.seg = principal.length || extra.length || ap ? {
      ...d.seg, secoes: principal, somenteF3: !principal.length && !ap,
      f3: extra.length ? { ...d.seg.f3, secoes: extra } : null,
      ap,
      // Os totais, ações e conclusões globais nunca são recalculados com o recorte.
      nc: [], acoes: '', conclusao: ''
    } : null;
  }
  if (d.kit) {
    const itens = recorte('kit', d.kit.itens);
    p.kit = itens.length ? {
      ...d.kit, itens, faltas: d.kit.faltas.filter(f => itens.some(i => i.t === f || String(f).startsWith(i.t + ' ')))
    } : null;
  }
  if (d.rf && !incluir.has('rf:0')) p.rf = null;
  return p;
}

function avsmsPdfParcial_(r, pedido) {
  const dados = appDocDados_(r, pedido.modo === 'opcoes');
  const recorte = avsmsPdfSelecao_(dados, r, pedido);
  if (pedido.modo === 'opcoes') return recorte;
  const nome = 'AVSMS_' + r.modulo + '_' + r.id.toUpperCase() + '_v' + r.versao +
    '_PARCIAL' + (r.status === 'VALIDADO' ? '' : '_MINUTA') + '.pdf';
  const blob = avsmsPdfBlob_(recorte, nome);
  return { nome, base64: Utilities.base64Encode(blob.getBytes()) };
}


function avsmsRegistroPdf_(tk, id) {
  const u = appEntrar_(tk);
  const r = avsmsEncontrar_(id);
  if (!avsmsPodeVer_(u, r)) throw new Error('Registro não disponível.');
  return r;
}

function appOpcoesPdf(tk, id) {
  return avsmsPdfParcial_(avsmsRegistroPdf_(tk, id), { modo: 'opcoes' });
}

function appGerarPdfParcial(tk, id, selecao) {
  if (!selecao || selecao.modo !== 'parcial') throw new Error('Seleção inválida.');
  return avsmsPdfParcial_(avsmsRegistroPdf_(tk, id), selecao);
}
