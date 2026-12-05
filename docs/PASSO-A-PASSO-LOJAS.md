# Passo a passo para publicar nas lojas

Atualizado em 05/12/2026. O Claude manda **uma tarefa por mensagem**, com os cliques completos. Você responde "feito".
Nunca cole senha ou chave no chat. Quando uma tarefa pedir uma chave, salve no arquivo indicado. O Claude lê de lá sem mostrar na tela.

## Já pronto

- Domínio `appgraoraiz.com.br`, e-mail de envio pela Resend, política de privacidade, termos e página de exclusão de conta.
- Moderação dos classificados: denúncia de anúncio e de conversa, bloqueio, filtro de palavras ofensivas, fila em `/admin/denuncias` e suspensão de conta. Aceite dos termos ao criar conta e ao anunciar.
- Conta de demonstração coerente com o tempo e o satélite reais (refazer a cada mês: `apps/web/db/demo-registros.ts`).
- Ficha das lojas com textos e respostas dos formulários: `docs/LOJA.md`.
- Capturas, ícone, imagem de destaque e vídeos: `docs/lojas/`.
- Build Android de produção (versão 1.0.0) feita no EAS. Sem o Firebase, o aviso de mensagem nova no Android vai por e-mail.

## Tarefas do dono, na ordem

1. **Conta no Google Play Console** (US$ 25, uma vez). Pessoa física exige teste fechado com 12 pessoas por 14 dias seguidos antes da produção. Por isso começa primeiro.
2. **Lista de testadores**: 15 a 20 Gmails de quem tem Android, para sobrar folga se alguém desistir.
3. **Firebase** (grátis), para o aviso de mensagem nova chegar no Android:
   - baixar o `google-services.json` do app `com.graoraiz.app`;
   - enviar a chave da conta de serviço (FCM V1) em expo.dev → Credentials.
4. **Apple Developer Program** (US$ 99 por ano) e a chave da API do App Store Connect (arquivo `.p8`, Key ID e Issuer ID).
5. **Teste no celular** pelo teste interno do Google Play.
6. **Formulários e envio**: copiar de `docs/LOJA.md`.
   - Google: subir o pacote no teste fechado e, depois dos 14 dias, pedir acesso à produção.
   - Apple: TestFlight e envio para revisão.

## Pendências que não travam o envio

- **Cepea:** pedir autorização para mostrar os indicadores no app.
- **Esri:** a foto de satélite em alta usa o mapa da Esri. Para uso comercial, a Esri pede uma conta no ArcGIS Location Platform (grátis até um limite).
