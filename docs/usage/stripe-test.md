# Stripe Checkout em sandbox

O Stripe Checkout usa cartão e Pix de teste no Compose padrão. Depois de confirmar o pagamento no Stripe, o backend publica o mesmo comando MQTT usado pela carteira. A ESP32 aciona o motor, e o catálogo e o checkout dependem de um heartbeat recente. A confirmação da retirada vem dos eventos da própria máquina.

## Preparar o sandbox

1. No sandbox **Vending Machine**, crie uma chave restrita de teste para criar, consultar e expirar Checkout Sessions, ler PaymentIntents e criar e consultar reembolsos. Revogue chaves anteriormente compartilhadas.
2. Em **Payment methods**, crie uma configuração dedicada, com cartão e Pix habilitados. Copie o identificador `pmc_` da configuração, observando que ela deve estar ativa.
3. Copie uma chave de teste (`rk_test_` ou `sk_test_`) e o ID `pmc_` para `backend/.env`, que é ignorado pelo Git.

Defina estes campos no `backend/.env`. Depois de preencher as credenciais, `STRIPE_TEST_ENABLED` é a única opção que precisa mudar para ligar ou desligar o Stripe. O segredo do webhook pode ficar vazio: o backend consulta o estado da sessão diretamente no Stripe. Se quiser encaminhar webhooks localmente, instale e autentique a [Stripe CLI](https://docs.stripe.com/cli/install), preencha o segredo com o valor de `stripe listen` e execute o listener em separado.

```dotenv
STRIPE_TEST_ENABLED=true
STRIPE_API_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PAYMENT_CONFIGURATION=
STRIPE_RETURN_ORIGIN=http://localhost:3000
STRIPE_MACHINE_ID=1
```

Para celular, use `http://<IPv4-do-PC>:3000` como origem de retorno e siga o [guia da rede local](docker.md#acesso-pela-rede-local). `STRIPE_MACHINE_ID` é opcional e tem valor padrão `1` (`hall-principal` no seed). Use o ID cadastrado da ESP32 que receberá o comando.

## Iniciar no Docker

Na pasta `web-platform`, depois de preencher `backend/.env`:

```powershell
docker compose up --build -d --wait
```

O backend aplica a migração de checkout automaticamente na inicialização, inclusive quando o volume MySQL já existe. Checkout, MQTT e carteira usam o mesmo projeto Compose.

Em redes que inspecionam TLS, o log `SELF_SIGNED_CERT_IN_CHAIN` indica que o backend não confia na cadeia apresentada. Se a sua rede usa uma CA já confiável no Windows, copie o certificado público dela em PEM para `STRIPE_CA_PEM` no `backend/.env`, mantendo as linhas do certificado entre aspas simples. O backend adiciona essa CA às raízes padrão somente nas conexões HTTPS com o Stripe. Use o mesmo comando do Compose para aplicar a configuração.

```dotenv
STRIPE_CA_PEM='-----BEGIN CERTIFICATE-----
<conteúdo PEM da CA confiável>
-----END CERTIFICATE-----'
```

## Validar a compra

- Ligue a ESP32 e confirme que o catálogo da máquina a mostra online. Abra `/m/hall-principal` (ou o slug da sua máquina), escolha um produto e selecione **Pagar com Stripe (teste)**. Após pagar, acompanhe o pedido na mesma aba e confira se o produto saiu do slot escolhido.
- Use os [cartões de teste](https://docs.stripe.com/testing) de aprovação e recusa. Para [Pix](https://docs.stripe.com/payments/pix/accept-a-payment?payment-ui=checkout#test-your-integration), use o CPF de teste da documentação, abra **Simulate scan** e escolha autorizar ou expirar. O Checkout mantém o estoque reservado enquanto o Pix estiver pendente dentro do prazo.
- Se a máquina ficar indisponível antes de enviar o comando, ou se a ESP32 confirmar falha na entrega, o backend solicita o reembolso no Stripe. Uma falha confirmada desabilita o slot. Se um comando já pode ter chegado à máquina e o resultado não vier, o pedido entra em revisão e o backend aguarda o evento sem reenviar o comando.
- Em **Administração → Pagamentos**, consulte a referência de cada pedido de visitante e os estados do pagamento e da retirada.
- Para rodar os testes automatizados de Stripe, use exclusivamente uma base descartável com os dados iniciais e a migração aplicada. Defina `STRIPE_CHECKOUT_DB_ISOLATED=1` e execute `npm test -- tests/stripe-checkout.test.js` no backend com `NODE_ENV=test`.

Para desativar novas compras com Stripe, defina `STRIPE_TEST_ENABLED=false` em `backend/.env` e reaplique com `docker compose up --build -d`. Mantenha a chave de teste para o backend concluir pedidos, retiradas e reembolsos já iniciados. Pedidos criados pela versão com entrega simulada não acionam a máquina após a atualização. Os pagamentos pendentes dessa versão expiram ou são reembolsados quando confirmados.
