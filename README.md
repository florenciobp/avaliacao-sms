# Avaliação SMS · Braserv — app instalável (modo offline)

Tela do app **Avaliação SMS** para instalar no celular e usar **sem internet**.
Os dados (registros, fotos, assinaturas, PDFs) ficam no Apps Script e na planilha-base da Braserv;
este repositório guarda **somente a tela**: nenhum dado, senha ou link pessoal.

## Como funciona
- Primeira abertura **com internet**, pelo link pessoal (`.../#u=CÓDIGO`): o app guarda a tela e a configuração no celular.
- **Sem internet:** abre normalmente, permite preencher e anexar fotos; tudo fica em "Guardados no celular".
- **Quando a internet volta:** envia sozinho (fotos primeiro, depois o registro), sem duplicar.

## Instalar no celular
- **Android (Chrome):** abrir o link pessoal → menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
- **iPhone (Safari):** abrir o link pessoal → Compartilhar → **Adicionar à Tela de Início**. Se pedir, cole o link pessoal uma vez.

## Atualização
Gerado a partir do `Index.html` do Apps Script por `build_pwa.py`. Para atualizar, substitua os arquivos deste repositório pelos novos.

## Modelos ID-100 e Alerta de SMS (fase 1)
- Em **Nova avaliação**, abra **RF · Relatório fotográfico ID-100** ou **AL · Alerta de SMS**. A consulta fica em **Rascunhos ID-100 e Alertas neste aparelho**.
- ID-100 Rev. 03: até 3 fotos por item, câmera ou galeria, reordenação, marcações (seta, círculo, retângulo, texto) guardadas à parte da foto original.
- Alerta IT_SMS_003 F2 Rev. 06: campos do formulário, mais campos de controle que não entram no documento.
- **Visualizar / PDF** (Imprimir / Salvar PDF no navegador) e **Baixar DOCX**, gerados no aparelho (`modelos-saida.js`, modelo `id100-base.docx`).
- Emitir trava o documento; alterações geram nova versão rastreável.
- Rascunhos e fotos ficam apenas no IndexedDB do aparelho. Não há envio ao Apps Script, fila de revisão, aprovação nem permissões no servidor (fase 2).
