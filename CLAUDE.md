# Chef Carlos Jr · Ceia de Natal (2.0)

Site de encomenda das ceias de Natal de 2026 do Chef Carlos Jr. É estático: o cliente monta o pedido e a mensagem pronta abre no WhatsApp do Chef.
Detalhes de cada recurso: `README.md`.

## Situação (25/12/2026)

- **Pedidos encerrados desde 16/12/2026.** Os dois endereços mostram a tela de prazo expirado (`public/encerrado.html`):
  - Netlify (principal): https://ceiachefcarlos.netlify.app, erro 410 via `public/_redirects`.
  - GitHub Pages: passo "Tela de prazo encerrado" em `.github/workflows/deploy-pages.yml`.
- O código do site continua inteiro no repositório; só a publicação mostra a tela de encerrado.
- **Para reabrir:** esvaziar `public/_redirects`, apagar o passo do workflow e atualizar prazo, entrega e preços em `src/data/menuData.ts`.

## Comandos

```bash
npm install
npm run dev
npm run lint    # tipos
npm test        # lógica
npm run build
```

Rode `lint`, `test` e `build` antes de enviar. Push na `main` publica nos dois endereços.

## Onde fica

- `src/data/menuData.ts`: ceias, preços, adicionais, brinde, prazo, entrega e pagamento.
- `src/lib/pedido.ts`: `montarMensagemWhatsApp`, a única fonte da mensagem do pedido.
- `src/lib/carrinho.ts`, `datas.ts`, `envioPedido.ts`, `numeroCliente.ts`, `privacidade.ts`: regras, com testes em `tests/`.
- `vite.config.ts`: CSP, cabeçalhos da Netlify e endereço do site.

## Decisões que devem ser mantidas

- Link `https://api.whatsapp.com/send`, não `wa.me`, que estraga os emojis da mensagem.
- O carrinho só esvazia quando o cliente toca em "Já enviei".
- Nome e endereço nunca são salvos nem passam por servidor.
- CSP com Trusted Types: sem scripts, estilos ou fontes de terceiros e sem estilo inline no HTML. Serviço externo novo precisa ser liberado em `vite.config.ts`.
- O número do cliente vem de um contador público. Se ele falhar, o pedido sai sem número. Em desenvolvimento, usa a chave de teste.
- Actions fixadas por commit (SHA) no workflow.

## Próximos passos

- Revisar os pull requests abertos do Dependabot.
- Decidir se o site será reaproveitado em outra data ou no Natal de 2027.
