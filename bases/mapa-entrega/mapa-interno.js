/* ==========================================================
   CARDÁPIO SOB MEDIDA — BASE DE MAPA INTERNO
   01. Bairros: correções pontuais, contornos, referências próximas.
   02. Ruas: busca local na rede viária (não depende de geocodificador).
   03. API: identificar(), bairro(), rota(), dados() e dadosVisuais().
   Nenhuma regra de cobrança, contato ou catálogo pertence a este módulo.
   ========================================================== */
(function (root) {
  "use strict";

  const dadosBairros = root.CSM_BAIRROS_REFERENCIA;
  const pastaMapa = new URL(".", document.currentScript.src);
  const normalizar = texto => String(texto || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^bairro\s+/, "").replace(/[^a-z0-9]/g, "");

  function pontoValido(ponto) {
    return Number.isFinite(ponto?.latitude) && Number.isFinite(ponto?.longitude)
      && Math.abs(ponto.latitude) <= 90 && Math.abs(ponto.longitude) <= 180;
  }

  // Teste de ponto dentro do polígono, preservando a ordem de prioridade da Casa.
  function dentroDoContorno(ponto, poligono) {
    const y = ponto.latitude, x = ponto.longitude;
    let dentro = false;
    for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
      const [yi, xi] = poligono[i], [yj, xj] = poligono[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dentro = !dentro;
    }
    return dentro;
  }

  function distancia(ponto, referencia) {
    return root.CSM_ROTAS.meters([ponto.latitude, ponto.longitude], [referencia.latitude, referencia.longitude]);
  }

  function bairro(ponto, cidade = "") {
    if (!pontoValido(ponto) || !dadosBairros) return null;
    if (cidade && normalizar(cidade) !== normalizar(dadosBairros.city)) return null;
    for (const referencia of dadosBairros.localCorrections || []) {
      const metros = distancia(ponto, referencia);
      if (metros <= referencia.radiusMeters) return { nome: referencia.name, cidade: referencia.city, distanciaMetros: metros, prioridade: true, aproximado: true };
    }
    for (const area of dadosBairros.priorityAreas || []) {
      if (area.city === dadosBairros.city && area.polygon?.length >= 3 && dentroDoContorno(ponto, area.polygon)) {
        return { nome: area.name, cidade: area.city, distanciaMetros: 0, prioridade: true, aproximado: true };
      }
    }
    let melhor = null;
    for (const referencia of dadosBairros.points || []) {
      // Contornos de bairros especiais nunca se expandem por proximidade.
      if (referencia.boundaryOnly) continue;
      const metros = distancia(ponto, referencia);
      if (!melhor || metros < melhor.distanciaMetros) melhor = { nome: referencia.name, cidade: dadosBairros.city, distanciaMetros: metros, prioridade: false, aproximado: true };
    }
    // Sem cidade conhecida, só sugerimos a cidade com uma referência próxima;
    // isso evita classificar Pontal/Aragarças como Barra pelo ponto mais próximo.
    const limite = cidade ? dadosBairros.maximumDistanceMeters : 120;
    return melhor && melhor.distanciaMetros <= limite ? melhor : null;
  }

  const dados = async () => (await root.CSM_ROTAS.load()).data;
  // As duas redes são carregadas separadamente; se uma falhar, a outra ainda funciona.
  // O motor de rotas permanece com a rede original: não alteramos as distâncias da Casa.
  let redeOeste;
  function carregarRedeOeste() {
    if (!redeOeste) {
      redeOeste = fetch(new URL("ruas-barra-oeste.json?v=20261221", pastaMapa))
        .then(resposta => {
          if (!resposta.ok) throw new Error("Rede oeste indisponível.");
          return resposta.json();
        }).catch(erro => { redeOeste = null; throw erro; });
    }
    return redeOeste;
  }

  async function redesDeRuas() {
    const resultados = await Promise.allSettled([dados(), carregarRedeOeste()]);
    return resultados.filter(resultado => resultado.status === "fulfilled").map(resultado => resultado.value);
  }

  // Unifica somente a visualização. Os índices dos nós de cada rede são independentes.
  async function dadosVisuais() {
    const redes = await redesDeRuas();
    if (!redes.length) throw new Error("Rede local indisponível.");
    const mapa = { nodes: [], segments: [], wayNames: {}, reference: [-15.8941042, -52.2581299] };
    for (const rede of redes) {
      const deslocamento = mapa.nodes.length;
      mapa.nodes.push(...rede.nodes);
      mapa.segments.push(...rede.segments.map(([a, b, ...resto]) => [a + deslocamento, b + deslocamento, ...resto]));
      Object.assign(mapa.wayNames, rede.wayNames);
      if (rede.reference) mapa.reference = rede.reference;
    }
    return mapa;
  }

  // Rua mais próxima na rede local, apenas quando a distância é pequena.
  // Usamos a projeção do GPS sobre cada segmento, não o ponto inicial da rua.
  async function rua(ponto) {
    if (!pontoValido(ponto)) return null;
    const redes = await redesDeRuas();
    const escalaLat = 111195, escalaLon = escalaLat * Math.cos(ponto.latitude * Math.PI / 180);
    let melhor = null;
    for (const rede of redes) {
      for (const [a, b, , , via] of rede.segments) {
        const nome = rede.wayNames[via];
        if (!nome) continue;
        const u = rede.nodes[a], v = rede.nodes[b];
        const x = (u[1] - ponto.longitude) * escalaLon, y = (u[0] - ponto.latitude) * escalaLat;
        const dx = (v[1] - u[1]) * escalaLon, dy = (v[0] - u[0]) * escalaLat;
        const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)));
        const metros = Math.hypot(x + t * dx, y + t * dy);
        if (!melhor || metros < melhor.distanciaMetros) melhor = { nome, distanciaMetros: metros, aproximado: true };
      }
    }
    return melhor && melhor.distanciaMetros <= 75 ? melhor : null;
  }

  async function identificar(ponto, cidadeConhecida = "") {
    const bairroEncontrado = bairro(ponto, cidadeConhecida);
    let ruaEncontrada = null;
    try { ruaEncontrada = await rua(ponto); } catch { /* contornos continuam disponíveis */ }
    return { cidade: bairroEncontrado?.cidade || "", bairro: bairroEncontrado, rua: ruaEncontrada };
  }

  // Distância viária estimada desde a Praça do Relógio. A loja decide se usa
  // a distância e como calcula sua taxa; o motor não contém preços.
  async function rota(ponto) {
    if (!pontoValido(ponto)) throw new Error("Ponto inválido.");
    return (await root.CSM_ROTAS.load()).route(ponto);
  }

  root.CSM_MAPA = { identificar, bairro, rua, rota, dados, dadosVisuais, dentroDoContorno, referencias: dadosBairros };
})(window);
