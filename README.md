# W&A Açaí Delivery — Revisão 1.5

Cardápio digital mobile first desenvolvido por N&J Tecnologia. HTML, CSS e JavaScript sem dependências externas, com imagens WebP otimizadas. Abra `index.html` em um navegador ou sirva a pasta em qualquer hospedagem estática.

## Recursos
- Catálogo, combos completos, promoção e montagem dos copos individuais com preços e complementos dos anúncios.
- Carrinho, endereço, pagamento e mensagem formatada para o WhatsApp oficial. Nenhum pedido é enviado automaticamente pelo site.
- Horário anunciado: 14h–00h (fuso de Brasília).
- Entrega grátis a partir de R$ 30,00 até 22h para Nova Barra. Bairros próximos precisam ser cadastrados após confirmação; outros endereços, valores abaixo do mínimo e horários fora da promoção ficam com taxa a confirmar.
- Pix, dinheiro (troco opcional) e cartão (acréscimo a confirmar, sem percentual presumido).
- Dados pessoais usados somente na sessão para montar a mensagem; sem banco de dados.

## Manutenção
A constante `LOJA` no HTML centraliza WhatsApp, horário, mínimo e bairros gratuitos. `products` centraliza preços e complementos. O segundo número do perfil não é usado automaticamente; o número principal é o divulgado nas peças promocionais.
Não há preços de adicionais pagos informados; portanto, não foram cadastrados. Confirme-os e confirme os bairros próximos e a tabela das demais taxas antes de disponibilizar publicamente. O funcionamento fora de horário exibe aviso e pede confirmação da loja, sem bloquear pedidos, até haver política definida.

## Publicação
O repositório foi preparado para homologação. Nenhum GitHub Pages, deploy automático ou publicação de produção foi habilitado.
