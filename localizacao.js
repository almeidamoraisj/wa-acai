/* W&A Açaí — Revisão 1.7.
   Integração de GPS e mapa reutilizável do Cardápio Sob Medida.
   A localização permanece na memória desta sessão; não é persistida. */
(function (root) {
  "use strict";
  const PHOTON = "https://photon.komoot.io/reverse";
  const LOCALIDADE = "https://api.bigdatacloud.net/data/reverse-geocode-client";
  const campos = ["cidade", "bairro", "endereco", "numero", "referencia"];
  const normalizar = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  // Valores estáveis do seletor: os geocodificadores podem devolver abreviações ou UF.
  function cidadeDoSeletor(nome) {
    const chave = normalizar(nome).split(/[,/()–—-]/)[0].trim()
      .replace(/\s+(?:mt|go|mato grosso|goias)$/,"").trim();
    if (chave === "barra do garcas" || chave === "barra") return "Barra do Garças";
    if (chave === "pontal do araguaia" || chave === "pontal") return "Pontal do Araguaia";
    if (chave === "aragarcas") return "Aragarças";
    return "";
  }
  const mesmaCidade = (a,b) => (cidadeDoSeletor(a) || normalizar(a)) === (cidadeDoSeletor(b) || normalizar(b));
  const valor = (...v) => v.find(s => typeof s === "string" && s.trim())?.trim() || "";
  let ponto = null, formulario = null, atualizar = null, geracao = 0, buscando = false, abortador = null;
  let aviso = "";

  const el = id => formulario?.querySelector("#" + id);
  const ativo = (g, f) => g === geracao && formulario === f && f?.isConnected;
  const link = () => ponto ? "https://www.google.com/maps?q=" + ponto.latitude + "," + ponto.longitude : "";
  function status(texto, estado = "attention") {
    aviso = texto;
    const elemento = el("estado-localizacao");
    if (!elemento) return;
    elemento.textContent = texto;
    elemento.dataset.state = estado;
    elemento.hidden = !texto;
  }
  function render() {
    if (!formulario?.isConnected) return;
    el("localizar").disabled = buscando;
    el("abrir-mapa-interno").disabled = buscando;
    el("localizar").setAttribute("aria-busy", String(buscando));
    el("texto-botao-localizacao").textContent = buscando ? "Buscando localização..." :
      ponto ? "Atualizar localização (GPS)" : "Usar minha localização (GPS)";
    el("abrir-mapa-interno").textContent = ponto ? "Conferir ou ajustar no mapa" : "Escolher local no mapa";
    el("location-links").hidden = !ponto;
    el("fonte-localizacao").hidden = !ponto;
    el("remover-localizacao").disabled = buscando;
    if (ponto) el("link-localizacao").href = link();
    else el("link-localizacao").removeAttribute("href");
  }
  function suspender() {
    geracao++;
    abortador?.abort();
    abortador = null;
    buscando = false;
    const painel = el("deliveryPinPanel");
    if (painel) painel.hidden = true;
    formulario = atualizar = null;
    aviso = ponto ? "Ponto registrado. Confira o endereço e o número antes de enviar." : "";
  }
  function iniciar() {
    geracao++;
    abortador?.abort();
    abortador = new AbortController();
    buscando = true;
    render();
    return { g: geracao, f: formulario, sinal: abortador.signal };
  }
  function finalizar(g, f) {
    if (!ativo(g, f)) return;
    buscando = false;
    abortador = null;
    render();
    atualizar?.();
  }
  const copiarCampos = () => Object.fromEntries(campos.map(id => [id, el(id).value]));
  function definirCampo(id, novo, anteriores) {
    // Não sobrescreve uma correção feita enquanto a consulta estava em andamento.
    const campo = el(id);
    if (campo.value !== anteriores[id]) return false;
    campo.value = novo;
    anteriores[id] = novo;
    return true;
  }
  function metros(a, b) {
    if (root.CSM_ROTAS) return root.CSM_ROTAS.meters([a.latitude, a.longitude], [b.latitude, b.longitude]);
    const rad = n => n * Math.PI / 180;
    const x = Math.sin(rad(b.latitude-a.latitude)/2)**2 +
      Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-a.longitude)/2)**2;
    return 6371000*2*Math.asin(Math.sqrt(Math.min(1,x)));
  }
  function coordenadas(p) {
    if (!Number.isFinite(p?.latitude) || !Number.isFinite(p?.longitude) ||
      Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180) return null;
    return { latitude: Number(p.latitude.toFixed(7)), longitude: Number(p.longitude.toFixed(7)), accuracy: p.accuracy };
  }
  async function consultar(url, consulta, sinal) {
    const ctrl = new AbortController();
    const cancelar = () => ctrl.abort();
    sinal.addEventListener("abort", cancelar, {once:true});
    const tempo = setTimeout(cancelar, 6500);
    if (sinal.aborted) cancelar();
    try {
      const u = new URL(url);
      Object.entries(consulta).forEach(([k,v]) => u.searchParams.set(k,v));
      const resposta = await fetch(u, {signal:ctrl.signal,credentials:"omit",referrerPolicy:"no-referrer"});
      if (!resposta.ok) throw Error("Geocodificador indisponível");
      return await resposta.json();
    } finally {
      clearTimeout(tempo);
      sinal.removeEventListener("abort", cancelar);
    }
  }
  // Photon sugere rua e localidade; não adivinhamos o número do imóvel.
  function interpretarPhoton(dados, p) {
    const resultados = (dados?.features || []).map(r => {
      const a = r.properties || {}, c = r.geometry?.coordinates;
      const distancia = Array.isArray(c) && c.length >= 2 && c.every(Number.isFinite) ?
        metros(p,{latitude:c[1],longitude:c[0]}) : Infinity;
      const cidade = cidadeDoSeletor(a.city) || cidadeDoSeletor(a.municipality) || valor(a.city,a.municipality,a.type === "city" ? a.name : "");
      const bairro = valor(a.district,a.suburb,a.neighbourhood,a.locality,
        ["district","locality"].includes(a.type) ? a.name : "");
      return {cidade,bairro:normalizar(bairro) === normalizar(cidade) ? "" : bairro,
        rua:valor(a.street,a.type === "street" || a.osm_key === "highway" ? a.name : ""),distancia};
    }).filter(r => r.distancia <= 500).sort((a,b) => a.distancia-b.distancia);
    const proximo = resultados[0] || {}, via = resultados.find(r => r.rua && r.distancia <= 150) || {};
    const cidade = via.cidade || proximo.cidade || "";
    return {cidade, bairro:via.bairro || (mesmaCidade(proximo.cidade,cidade) ? proximo.bairro : "") || "", rua:via.rua || ""};
  }
  function preencher(dados, anteriores, anteriorRua) {
    const cidade = cidadeDoSeletor(dados.cidade);
    if (cidade) definirCampo("cidade", cidade, anteriores);
    if (dados.bairro) definirCampo("bairro", dados.bairro, anteriores);
    if (dados.rua && el("endereco").value === anteriores.endereco) {
      // Número e referência de uma rua diferente não devem acompanhar o novo GPS.
      if (anteriorRua && normalizar(anteriorRua) !== normalizar(dados.rua)) {
        definirCampo("numero", "", anteriores);
        definirCampo("referencia", "", anteriores);
      }
      definirCampo("endereco", dados.rua, anteriores);
    }
    atualizar?.();
  }
  async function aplicar(p, anteriores, gps, operacao) {
    const {g,f,sinal} = operacao;
    if (!ativo(g,f)) return;
    const novo = coordenadas(p);
    if (!novo) { status("Ponto inválido. Tente novamente ou digite o endereço."); finalizar(g,f); return; }
    const mudou = ponto && metros(ponto, novo) > 40;
    const anteriorRua = anteriores.endereco;
    if (mudou) {
      // Um destino diferente não reaproveita o endereço do ponto anterior.
      ["bairro","endereco","numero","referencia"].forEach(id => definirCampo(id,"",anteriores));
    }
    ponto = novo;
    render();
    status("Localização registrada. Identificando cidade, bairro e rua...");
    try {
      const interno = await (root.CSM_MAPA?.identificar(novo).catch(() => null) || Promise.resolve(null));
      if (!ativo(g,f)) return;
      let endereco = {cidade:interno?.cidade || "", bairro:interno?.bairro?.nome || "", rua:interno?.rua?.nome || ""};
      preencher(endereco, anteriores, anteriorRua);

      // A fonte canônica local tem prioridade; serviços online apenas completam lacunas.
      if (!cidadeDoSeletor(endereco.cidade) || !endereco.bairro || !endereco.rua) {
        try {
          const online = interpretarPhoton(await consultar(PHOTON,{
            lat:novo.latitude,lon:novo.longitude,limit:5,radius:0.5
          },sinal),novo);
          const cidadesCompativeis = !endereco.cidade || !online.cidade || mesmaCidade(endereco.cidade,online.cidade);
          if (cidadesCompativeis) {
            endereco.cidade ||= online.cidade;
            endereco.bairro ||= online.bairro;
            endereco.rua ||= online.rua;
          }
        } catch { /* Mantém a localização e os dados do mapa local. */ }
        if (!ativo(g,f)) return;
        if (gps && (!cidadeDoSeletor(endereco.cidade) || !endereco.bairro)) {
          try {
            const local = await consultar(LOCALIDADE,{latitude:novo.latitude,longitude:novo.longitude,localityLanguage:"pt"},sinal);
            const cidadeLocal = cidadeDoSeletor(local.city) || cidadeDoSeletor(local.locality) || valor(local.city);
            if (!cidadeDoSeletor(endereco.cidade)) {
              if (endereco.cidade && cidadeLocal && !mesmaCidade(endereco.cidade,cidadeLocal)) endereco.bairro = "";
              endereco.cidade = cidadeLocal || endereco.cidade;
            }
            const bairro = valor(local.locality);
            if (cidadeLocal && mesmaCidade(cidadeLocal,endereco.cidade) &&
                bairro && !mesmaCidade(bairro,endereco.cidade)) endereco.bairro ||= bairro;
          } catch { /* Preenchimento manual segue disponível. */ }
        }
      }
      if (!ativo(g,f)) return;
      preencher(endereco, anteriores, anteriorRua);
      const cidade = cidadeDoSeletor(endereco.cidade);
      // Não deixar Barra pré-selecionada por engano se o GPS não reconheceu a cidade.
      // Na escolha manual do mapa, a cidade escolhida previamente pode ser mantida
      // quando o serviço não retorna município (mas não quando retorna outro).
      if (!cidade && (gps || endereco.cidade)) {
        definirCampo("cidade","",anteriores);
        atualizar?.();
      }
      const completo = cidade && endereco.bairro && endereco.rua;
      const impreciso = gps && Number.isFinite(novo.accuracy) && novo.accuracy > 100;
      status(!cidade && (gps || endereco.cidade) ?
        "Ponto registrado. Não foi possível identificar uma das três cidades; selecione a cidade de entrega e confira o endereço." :
        impreciso ? "GPS com precisão reduzida. Confira ou ajuste o ponto no mapa." :
        completo ? "Endereço aproximado preenchido. Confira a cidade, o bairro, a rua e informe o número." :
        "Ponto registrado. Confira e complete manualmente os dados que não foram encontrados.", completo && !impreciso ? "success" : "attention");
    } catch {
      if (ativo(g,f)) {
        if (gps) definirCampo("cidade","",anteriores);
        status("Ponto registrado. Não foi possível identificar o endereço; selecione a cidade e complete os campos manualmente.");
      }
    } finally { finalizar(g,f); }
  }
  function gps() {
    if (buscando) return;
    if (!root.isSecureContext || !navigator.geolocation) {
      status("GPS indisponível neste navegador. Abra o cardápio em HTTPS ou escolha o local no mapa.");
      return;
    }
    el("deliveryPinPanel").hidden = true;
    const anteriores = copiarCampos(), op = iniciar();
    status("Permita o acesso à localização do seu celular.");
    navigator.geolocation.getCurrentPosition(pos => {
      aplicar({latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracy:pos.coords.accuracy}, anteriores, true, op);
    }, erro => {
      if (!ativo(op.g,op.f)) return;
      const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      status(erro.code === 1 ?
        "Permissão de localização negada. Escolha o ponto no mapa ou digite o endereço."+
          (ios ? " No iPhone, verifique a permissão de localização do site no Safari ou reabra o cardápio nele." : "") :
        "Não foi possível obter o GPS. Tente novamente, escolha o local no mapa ou informe o endereço.");
      finalizar(op.g,op.f);
    },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  }
  async function abrirMapa() {
    if (buscando) return;
    const {f,g} = iniciar();
    el("deliveryPinStatus").textContent = "";
    try {
      if (!root.CSM_SELETOR_MAPA) throw Error("Mapa local não carregado");
      await root.CSM_SELETOR_MAPA.show({
        city:el("cidade").value, address:el("endereco").value, selected:ponto,
        onSelect:selecionado => {
          if (!ativo(g,f)) return;
          const anteriores = copiarCampos(), op = iniciar();
          aplicar({...selecionado,accuracy:0}, anteriores, false, op);
        }
      });
    } catch {
      if (ativo(g,f)) {
        el("deliveryPinPanel").hidden = true;
        status("Mapa indisponível. Use o GPS ou preencha o endereço manualmente.");
      }
    } finally {
      if (ativo(g,f)) finalizar(g,f);
    }
  }
  function conectar(f, callback) {
    suspender();
    formulario = f; atualizar = callback;
    el("localizar").onclick = gps;
    el("abrir-mapa-interno").onclick = abrirMapa;
    el("remover-localizacao").onclick = () => {
      ponto = null;
      el("deliveryPinPanel").hidden = true;
      status("Ponto removido. Informe o endereço ou escolha uma nova localização.");
      render();
      atualizar?.();
    };
    status(aviso, ponto ? "success" : "attention");
    render();
  }
  root.WA_LOCALIZACAO = {
    conectar,suspender,link,
    ocupado:() => buscando || Boolean(el("deliveryPinPanel") && !el("deliveryPinPanel").hidden)
  };
})(window);
