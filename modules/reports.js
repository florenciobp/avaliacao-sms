(function (root) {
  function el(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function open(catalogo, emitir) {
    document.getElementById('avReport')?.remove();
    const dialog = el('dialog', '', { id: 'avReport', 'aria-labelledby': 'avReportTitle' });
    const lista = el('div', '');
    const fotos = el('fieldset', '');
    fotos.append(el('legend', 'Evidências e fotografias'));
    const mensagem = el('p', '', { role: 'status' });
    const botoes = [];
    const caixas = new Map();
    const caixasFoto = [];
    const conferir = el('button', 'Conferir seleção', { type: 'button' });
    const gerar = el('button', 'Gerar PDF personalizado', { type: 'button', disabled: '' });
    const voltar = el('button', 'Voltar ao registro', { type: 'button' });
    const resumo = el('section', '', { hidden: '' });
    let selecao = null;

    function atualizar() {
      for (const { caixa, foto } of caixasFoto) {
        caixa.disabled = !!foto.requisito && !caixas.get(foto.requisito)?.checked;
        if (caixa.disabled) caixa.checked = false;
      }
      for (const { total, filhos } of botoes) {
        const n = filhos.filter(c => c.checked).length;
        total.checked = n === filhos.length;
        total.indeterminate = n > 0 && n < filhos.length;
      }
      mensagem.textContent = '';
      resumo.hidden = true;
      gerar.disabled = true;
      selecao = null;
    }

    function campo(titulo, destino) {
      const label = el('label', '');
      const caixa = el('input', '', { type: 'checkbox' });
      caixa.addEventListener('change', atualizar);
      label.append(caixa, document.createTextNode(' ' + titulo));
      destino.append(label);
      return caixa;
    }

    for (const grupo of catalogo.grupos) {
      const secao = el('fieldset', '');
      secao.append(el('legend', grupo.titulo));
      const total = campo('Selecionar todo o tópico ' + grupo.titulo, secao);
      const filhos = grupo.itens.map(item => {
        const caixa = campo(item.titulo, secao);
        caixas.set(item.id, caixa);
        return caixa;
      });
      botoes.push({ total, filhos });
      // A marcação do tópico deve ser aplicada antes de normalizar o estado.
      total.addEventListener('input', () => filhos.forEach(c => { c.checked = total.checked; }));
      lista.append(secao);
    }
    for (const foto of catalogo.fotos) caixasFoto.push({ foto, caixa: campo(foto.titulo, fotos) });
    fotos.hidden = !caixasFoto.length;

    function marcarTodos(marcar) {
      for (const caixa of caixas.values()) caixa.checked = marcar;
      if (!marcar) for (const { caixa } of caixasFoto) caixa.checked = false;
      atualizar();
    }
    const marcar = el('button', 'Selecionar todos os tópicos', { type: 'button' });
    const limpar = el('button', 'Desmarcar todos', { type: 'button' });
    marcar.onclick = () => marcarTodos(true);
    limpar.onclick = () => marcarTodos(false);
    conferir.onclick = () => {
      const itens = catalogo.grupos.flatMap(grupo => grupo.itens.filter(i => caixas.get(i.id)?.checked));
      const evidencias = caixasFoto.filter(f => f.caixa.checked).map(f => f.foto);
      if (!itens.length && !evidencias.length) {
        mensagem.textContent = 'Selecione pelo menos um requisito ou uma fotografia.';
        return;
      }
      selecao = { modo: 'parcial', versao: catalogo.versao, itens: itens.map(i => i.id), fotos: evidencias.map(i => i.id) };
      resumo.replaceChildren(el('h3', 'Conteúdo selecionado'), ...[...itens, ...evidencias].map(i => el('p', i.titulo)));
      resumo.hidden = false;
      gerar.disabled = false;
    };
    gerar.onclick = async () => {
      if (!selecao) return;
      gerar.disabled = true;
      try { await emitir(selecao); dialog.close(); }
      catch (error) { mensagem.textContent = error.message; gerar.disabled = !selecao; }
    };
    voltar.onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.append(el('h2', 'PDF personalizado', { id: 'avReportTitle' }),
      el('p', 'Selecione o conteúdo que sairá no modelo institucional.'), marcar, limpar,
      lista, fotos, mensagem, resumo, conferir, gerar, voltar);
    document.body.append(dialog);
    atualizar();
    dialog.showModal();
  }

  root.AVSMS_REPORTS = { open };
})(window);
