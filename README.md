# W&A Açaí Delivery — Revisão 1.7

Cardápio digital mobile first desenvolvido por N&J Tecnologia. HTML, CSS e JavaScript com imagens WebP otimizadas e base local de mapas. Leaflet/OpenStreetMap é usado quando disponível, com mapa local em canvas como alternativa. Abra `index.html` em um navegador ou sirva a pasta em qualquer hospedagem estática.

## Recursos
- Catálogo, combos completos, promoção e montagem dos copos individuais com preços e complementos dos anúncios.
- Carrinho, endereço, pagamento e mensagem formatada para o WhatsApp temporário da N&J Tecnologia (até alteração autorizada pelo proprietário). Nenhum pedido é enviado automaticamente pelo site.
- GPS mediante autorização, mapa interativo para marcar/ajustar ponto, seleção automática de cidade (Aragarças, Pontal do Araguaia ou Barra do Garças), preenchimento aproximado de bairro e rua e link do Google Maps na mensagem. Sem GPS, permanece a opção de selecionar no mapa ou digitar o endereço.
- A base canônica Cardápio Sob Medida 1.1 está em `bases/mapa-entrega/`. A lógica do checkout está em `localizacao.js`. O número do imóvel continua manual; os dados detectados são editáveis. Photon e BigDataCloud complementam lacunas da base local. O mapa não importa taxas de outras lojas.
- O cliente pode remover o ponto antes de enviar; coordenadas e endereço não são persistidos no armazenamento do navegador.
- Horário anunciado: 14h–00h (fuso de Brasília).
- Entrega grátis a partir de R$ 30,00 até 22h para Nova Barra. Bairros próximos precisam ser cadastrados após confirmação; outros endereços, valores abaixo do mínimo e horários fora da promoção ficam com taxa a confirmar.
- Pix, dinheiro (troco opcional) e cartão (acréscimo a confirmar, sem percentual presumido).
- Dados pessoais usados somente na sessão para montar a mensagem; sem banco de dados.

## Manutenção
A constante `LOJA` no HTML centraliza WhatsApp, horário, mínimo e bairros gratuitos. `products` centraliza preços e complementos. O destinatário temporário de pedidos permanece configurado em `LOJA.whatsapp`.
Não há preços de adicionais pagos informados; portanto, não foram cadastrados. Confirme-os e confirme os bairros próximos e a tabela das demais taxas antes de disponibilizar publicamente. O funcionamento fora de horário exibe aviso e pede confirmação da loja, sem bloquear pedidos, até haver política definida.

## Publicação
Site estático; alterações são publicadas no branch `main`. Validação do GPS em aparelhos físicos e dos serviços externos deve ser feita durante a homologação.
