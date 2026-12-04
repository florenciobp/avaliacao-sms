(() => {
  'use strict';
  const VERSION = '2.0.0-hml.1';
  const panel = () => document.getElementById('avBoot');
  let ready = false;
  let promptEvent;
  let workerRegistration;
  const timer = setTimeout(() => fail('O carregamento demorou mais que o esperado.'), 23000);

  function fail(message) {
    if (ready || !panel()) return;
    panel().hidden = false;
    document.getElementById('avBootStatus').textContent = message;
    document.getElementById('avBootRecovery').hidden = false;
  }

  window.addEventListener('error', event => {
    if (event instanceof ErrorEvent) fail('O aplicativo não conseguiu carregar todos os componentes.');
  });
  window.addEventListener('unhandledrejection', () => fail('Não foi possível concluir a inicialização.'));
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    document.getElementById('avInstall').hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = undefined;
    document.getElementById('avInstall').hidden = true;
  });

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('avInstall').addEventListener('click', async event => {
      if (!promptEvent) return;
      const prompt = promptEvent;
      promptEvent = undefined;
      event.currentTarget.hidden = true;
      try { await prompt.prompt(); }
      catch { document.getElementById('avManual').open = true; }
    });
    document.getElementById('avVersion').textContent = VERSION;
    if (!('serviceWorker' in navigator)) {
      document.getElementById('avLocalStatus').textContent = 'Este navegador não disponibiliza o serviço de abertura offline.';
      return;
    }
    navigator.serviceWorker.register('sw.js').then(registration => {
      workerRegistration = registration;
      const announce = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          document.getElementById('avUpdate').hidden = false;
        }
      };
      announce();
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', announce);
      });
    }).catch(() => {
      document.getElementById('avLocalStatus').textContent = 'O modo offline não pôde ser preparado. O acesso online continua disponível.';
    });
    document.getElementById('avUpdateCheck').addEventListener('click', async () => {
      const message = document.getElementById('avLocalStatus');
      try {
        if (!workerRegistration) throw new Error();
        await workerRegistration.update();
        message.textContent = workerRegistration.waiting
          ? 'Atualização pronta. Salve o formulário e feche todas as janelas do aplicativo para aplicar.'
          : 'Verificação concluída. Se houver atualização, ela será aplicada depois de fechar as janelas.';
      } catch { message.textContent = 'Não foi possível verificar atualizações neste momento.'; }
    });
    document.getElementById('avDiagnostics').addEventListener('click', async () => {
      const auth = window.AVSMS_DIAGNOSTICS?.() || {};
      let installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
      const lines = [
        'Avaliação SMS BP ' + VERSION,
        'Navegador: ' + navigator.userAgent,
        'Modo: ' + (installed ? 'instalado' : 'navegador'),
        'Conexão: ' + (navigator.onLine ? 'disponível no aparelho' : 'offline'),
        'API: ' + (auth.api || 'ainda não verificada'),
        'Service Worker: ' + (navigator.serviceWorker?.controller ? 'controlando a página' : workerRegistration ? 'registrado' : 'indisponível'),
        'IndexedDB: ' + (auth.storage || ('indexedDB' in window ? 'disponível, ainda não verificado' : 'indisponível')),
        'Fila da sessão: ' + (auth.pending ?? 'ainda não disponível'),
        'PDF personalizado: ' + (typeof window.jspdf?.jsPDF === 'function' ? 'carregado' : 'ainda não disponível')
      ];
      document.getElementById('avDiagnosticOutput').textContent = lines.join('\n');
      try { await navigator.clipboard.writeText(lines.join('\n')); } catch {}
    });
  });

  window.AVSMS_BOOT = {
    ready() {
      ready = true;
      clearTimeout(timer);
      if (panel()) panel().hidden = true;
    },
    fail
  };
})();
