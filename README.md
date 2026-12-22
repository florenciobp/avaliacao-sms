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

## Modelos ID-100 e Alerta de SMS (piloto)
- No app instalável, em **Nova avaliação**, abra **RF · Relatório fotográfico ID-100** ou **AL · Alerta de SMS**. Os rascunhos ficam no botão **Rascunhos ID-100 e Alertas neste aparelho**, junto à lista de registros.
- O ID-100 tem foto, observação e correção por item, ditado opcional, acompanhamento da necessidade e relatório de pendências. O Alerta segue os campos do formulário IT_SMS_003 F2 Rev. 06, com a marca BRASERV atual.
- **Gerar PDF** abre uma visualização para usar **Imprimir / Salvar PDF** no navegador.
- Os rascunhos e fotos destes modelos ficam apenas no IndexedDB do aparelho, separados pelo e-mail de acesso. Ainda não são enviados ao Apps Script, não entram na fila de revisão, nem aparecem na versão online hospedada no Apps Script. Não limpe os dados do navegador antes de salvar os PDFs necessários.
