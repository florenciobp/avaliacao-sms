(function () {
  'use strict';

  var instalar = document.getElementById('instalar');
  var instrucoes = document.getElementById('instrucoes');
  var conexao = document.getElementById('conexao');
  var solicitacao;
  var instalado = navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  function atualizarConexao() {
    conexao.textContent = navigator.onLine === false
      ? 'Sem internet. Conecte-se para abrir o painel.'
      : 'O painel requer internet e acesso corporativo.';
  }

  atualizarConexao();
  window.addEventListener('online', atualizarConexao);
  window.addEventListener('offline', atualizarConexao);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  if (instalado) instrucoes.hidden = true;

  window.addEventListener('beforeinstallprompt', function (evento) {
    evento.preventDefault();
    if (instalado) return;
    solicitacao = evento;
    instalar.hidden = false;
  });

  instalar.addEventListener('click', function () {
    if (!solicitacao) return;
    var evento = solicitacao;
    solicitacao = null;
    instalar.hidden = true;
    try { Promise.resolve(evento.prompt()).catch(function () { instrucoes.open = true; }); }
    catch (erro) { instrucoes.open = true; }
  });

  window.addEventListener('appinstalled', function () {
    instalado = true;
    solicitacao = null;
    instalar.hidden = true;
    instrucoes.hidden = true;
  });
}());
