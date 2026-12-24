# Base de mapa interno — Cardápio Sob Medida

Versão 1.1 • adaptação da base geográfica do [Casa do Açaí BG](https://github.com/almeidamoraisj/casa-do-acai-bg/tree/509fc837ba6fb3d2e44488ca9f3bdd1a3790aae8).

Esta pasta é a base canônica reutilizável para os próximos cardápios, independente da marca e do preço da entrega.

## Arquivos

- `bairros-referencia.js`: 88 referências, 32 contornos aproximados e uma correção pontual de Barra do Garças. As taxas da Casa foram removidas.
- `ruas-pontal-aragarcas.json`: rede de ruas original, 6.041 nós e 7.456 segmentos, licença ODbL 1.0, referência da Praça do Relógio.
- `ruas-barra-oeste.json`: extensão de Barra do Garças, incluindo Nova Barra; 5.969 nós, 7.545 segmentos e 936 vias nomeadas (OSM, 21/12/2026). Usada para identificar e exibir ruas, não para alterar as rotas originais.
- `gerar-rede-ruas.py`: ferramenta para gerar a extensão a partir de exportação XML do OpenStreetMap.
- `motor-rotas.js`: cálculo local de distância viária estimada a partir da Praça do Relógio.
- `mapa-interno.js`: API comum de identificação aproximada de cidade, bairro e rua.
- `seletor-mapa.js`: Leaflet/OpenStreetMap e alternativa de mapa local em canvas.

## Integração em um novo cardápio

Copie esta pasta mantendo os arquivos juntos. Carregue os scripts na ordem bairros-referencia, motor-rotas, mapa-interno e seletor-mapa. Use as funções `CSM_MAPA.identificar({latitude, longitude}, cidadeConhecida)`, `CSM_MAPA.rota(ponto)` e `CSM_SELETOR_MAPA.show({city,address,selected,onSelect})`. O seletor usa os IDs deliveryPinPanel, deliveryLeaflet, deliveryPinCanvas, deliveryPinZoomIn, deliveryPinZoomOut, deliveryPinUse, deliveryPinCancel, deliveryPinStatus e classe delivery-map-controls. Use Leaflet 1.9.4 para visualização online opcional.

Cada estabelecimento configura seus próprios bairros atendidos, preços, horários e contatos. Nunca use o bairro aproximado como prova de endereço; solicite revisão. A rede original de 02/11/2026 cobre Pontal/Aragarças e parte de Barra; a extensão de 21/12/2026 amplia a cobertura para oeste de Barra. As duas redes são consultadas para ruas, preservando a rede original para cálculo de distâncias. Não há garantia de cobertura de todas as vias. As referências de bairros cobrem diversas áreas de Barra, sem ser delimitação oficial. A rede não contém números de imóveis. Em áreas não mapeadas, complemente com um geocodificador autorizado ou preenchimento manual.

**Créditos:** © contribuidores do OpenStreetMap, [ODbL 1.0](https://www.openstreetmap.org/copyright); mapa cadastral e contornos fornecidos pelo proprietário do projeto. A base local é a fonte de referência; as taxas de cada loja são separadas.
