/* Pesqueiro LG · app do cliente (pedido pelo QR code do ponto) */
(function () {
  const D = window.PLG_DADOS;
  const $app = document.getElementById('app');
  const $folha = document.getElementById('folha');
  const $fundo = document.getElementById('folhaFundo');
  const $aviso = document.getElementById('aviso');
  const CHAVE_SESSAO = 'plg-cliente';
  const CHAVE_CARRINHO = 'plg-carrinho';

  const est = {
    pontos: [], cardapio: [], sessao: null, carrinho: [], comanda: null,
    pontoUrl: null, lagoUrl: null, escolhido: null, busca: '', timer: null
  };

  /* ---------- utilidades ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const ler = (k, p) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : p; } catch (e) { return p; } };
  const gravar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ok */ } };
  const ponto = (id) => est.pontos.find((p) => p.id === id) || D.pontos.find((p) => p.id === id);
  const nomePonto = (id) => { const p = ponto(id); return p ? p.nome : id; };
  const lagoInfo = (idLago) => D.lagos.find((l) => l.id === idLago) || null;
  const lagoDoPonto = (id) => { const p = ponto(id); return p ? lagoInfo(p.lago) : null; };
  const areaPonto = (id) => { const l = lagoDoPonto(id); return l ? l.nome : 'Lago'; };
  const rotulo = (id) => areaPonto(id) + ' · ' + nomePonto(id);
  const hora = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const qtdTxt = (i) => i.unidade === 'kg' ? String(i.qtd).replace('.', ',') + ' kg' : i.qtd + 'x';

  const ic = {
    garcom: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
    peixe: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 12c3-5 9-6 13.5 0-4.5 6-10.5 5-13.5 0Z"/><path d="M6.5 12 2 8v8l4.5-4Z"/><circle cx="16" cy="11" r=".8" fill="currentColor"/></svg>',
    conta: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .7V2l-1 .7-3-2-3 2-3-2-3 2-3-2Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    mais: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    qr: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>',
    info: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>'
  };

  function aviso(txt, erro) {
    $aviso.textContent = txt; $aviso.className = 'aviso' + (erro ? ' erro' : ''); $aviso.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => { $aviso.hidden = true; }, 3200);
  }

  function abrirFolha(html) {
    $folha.innerHTML = '<div class="alca"></div>' + html;
    $folha.hidden = false; $fundo.hidden = false; document.body.style.overflow = 'hidden';
    $folha.setAttribute('tabindex', '-1'); $folha.focus({ preventScroll: true });
  }
  function fecharFolha() { $folha.hidden = true; $fundo.hidden = true; document.body.style.overflow = ''; }
  $fundo.addEventListener('click', fecharFolha);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$folha.hidden) fecharFolha(); });

  /* ---------- carrinho ---------- */
  function salvarCarrinho() { gravar(CHAVE_CARRINHO, est.carrinho); }
  const chaveItem = (id, opcao) => id + (opcao ? '|' + opcao : '');
  function noCarrinho(id) { return est.carrinho.filter((i) => i.id === id).reduce((s, i) => s + i.qtd, 0); }
  function adicionar(id, opcao) {
    const k = chaveItem(id, opcao); const ex = est.carrinho.find((i) => chaveItem(i.id, i.opcao) === k);
    if (ex) ex.qtd = Math.min(20, ex.qtd + 1); else est.carrinho.push({ id: id, opcao: opcao || null, qtd: 1, obs: '' });
    salvarCarrinho();
  }
  function remover(id) {
    for (let i = est.carrinho.length - 1; i >= 0; i--) {
      if (est.carrinho[i].id === id) { est.carrinho[i].qtd--; if (est.carrinho[i].qtd <= 0) est.carrinho.splice(i, 1); break; }
    }
    salvarCarrinho();
  }
  function totalCarrinho() {
    return est.carrinho.reduce((s, i) => { const c = est.cardapio.find((x) => x.id === i.id); return s + (c ? c.preco * i.qtd : 0); }, 0);
  }

  /* ---------- telas ---------- */
  function rodape() {
    return '<p class="nota-rodape">Pesqueiro LG · pedidos pelo celular' + (Loja.demo ? '<br><span class="selo-demo">Modo demonstração</span>' : '') + '</p>';
  }

  /* Sem QR code: escolhe o lago (só acontece se a pessoa abrir o link solto) */
  function telaEscolherLago() {
    $app.innerHTML =
      '<section class="capa"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG">' +
      '<h1>Peça sem sair do lago.</h1><p>Escaneie o QR code da placa do lago. Se não tiver como, escolha abaixo em qual lago você está.</p></section>' +
      '<div class="cartao"><h2>Em qual lago você está?</h2><p class="sub">Depois é só dizer o número do seu banco.</p>' +
      '<div class="lista-lagos">' + D.lagos.map((l) => '<button type="button" data-lago="' + l.id + '"><b>' + esc(l.nome) + '</b><small>' + l.bancos + ' bancos</small></button>').join('') + '</div>' +
      (est.conta ? '<button class="btn sec" id="voltarInicio" style="margin-top:12px">Voltar</button>' : '') + '</div>' + rodape();
    $app.querySelectorAll('[data-lago]').forEach((b) => b.addEventListener('click', () => { est.lagoUrl = b.dataset.lago; est.pontoUrl = null; telaFicha(); }));
    const vi = $app.querySelector('#voltarInicio'); if (vi) vi.addEventListener('click', telaInicio);
  }

  /* Ficha do dia + banco. É o que liga o pedido do celular à ficha que o caixa abriu na entrada. */
  function telaFicha() {
    const lago = est.pontoUrl ? lagoDoPonto(est.pontoUrl) : lagoInfo(est.lagoUrl);
    if (!lago) return est.conta ? telaInicio() : telaEscolherLago();
    const bancoFixo = est.pontoUrl ? nomePonto(est.pontoUrl).replace(/\D/g, '') : '';
    const anterior = ler('plg-cliente-dados', {});
    const semConta = !est.conta;
    $app.innerHTML =
      '<section class="capa" style="min-height:36dvh"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG">' +
      '<span class="chip-ponto"><i></i>' + esc(lago.nome) + (bancoFixo ? ' · Banco ' + bancoFixo : '') + '</span>' +
      '<h1>' + (est.conta ? 'Olá, ' + esc((est.conta.nome || '').split(' ')[0]) + '!' : 'Bem-vindo ao Pesqueiro LG') + '</h1><p>Faça seu pedido daqui. A gente leva até você no lago.</p></section>' +
      '<form class="cartao" id="fFicha" novalidate><h2>Antes do cardápio</h2><p class="sub">Assim a equipe sabe de quem é o pedido e onde entregar.</p>' +
      (semConta ? '<label class="campo"><span>Seu nome</span><input name="nome" autocomplete="given-name" required maxlength="60" value="' + esc(anterior.nome || '') + '" placeholder="Como podemos te chamar?"></label>' +
        '<label class="campo"><span>Celular (WhatsApp)</span><input name="celular" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="' + esc(anterior.celular || '') + '" placeholder="(11) 90000-0000"></label>' : '') +
      '<div class="duas-num">' +
      '<label class="campo num"><span>Nº da sua ficha</span><input name="ficha" inputmode="numeric" pattern="[0-9]*" maxlength="6" required placeholder="18"><small>O número que o caixa te deu na entrada</small></label>' +
      '<label class="campo num"><span>Nº do seu banco</span><input name="banco" inputmode="numeric" pattern="[0-9]*" maxlength="3" required placeholder="3" value="' + bancoFixo + '"' + (bancoFixo ? ' readonly' : '') + '><small>' + (bancoFixo ? 'Já veio pelo QR code' : 'Está no banquinho onde você sentou') + '</small></label>' +
      '</div>' +
      (semConta ? '<label class="consent"><input type="checkbox" name="ok" required> <span>Concordo que meu nome e celular sejam usados só para identificar meus pedidos. <a href="#" id="verPriv">Saiba mais</a></span></label>' : '') +
      '<button class="btn" type="submit">Ver o cardápio</button>' +
      '<button class="btn sec" type="button" id="outroLago" style="margin-top:10px">Não estou no ' + esc(lago.nome) + '</button></form>' + rodape();
    const f = $app.querySelector('#fFicha');
    if (f.celular) f.celular.addEventListener('input', () => { f.celular.value = mascara(f.celular.value); });
    f.ficha.addEventListener('input', () => { f.ficha.value = f.ficha.value.replace(/\D/g, ''); });
    f.banco.addEventListener('input', () => { f.banco.value = f.banco.value.replace(/\D/g, ''); });
    const vp = $app.querySelector('#verPriv'); if (vp) vp.addEventListener('click', (e) => { e.preventDefault(); folhaPrivacidade(); });
    $app.querySelector('#outroLago').addEventListener('click', () => { est.lagoUrl = null; est.pontoUrl = null; telaEscolherLago(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = semConta ? f.nome.value.trim() : est.conta.nome;
      const celular = semConta ? f.celular.value : est.conta.celular;
      if (semConta && nome.length < 2) { aviso('Digite seu nome.', true); f.nome.focus(); return; }
      if (!f.ficha.value) { aviso('Digite o número da sua ficha.', true); f.ficha.focus(); return; }
      const idPonto = lago.letra + parseInt(f.banco.value, 10);
      if (!est.pontos.some((x) => x.id === idPonto)) { aviso('Banco ' + (f.banco.value || '?') + ' não existe no ' + lago.nome + '. Confira o número.', true); f.banco.focus(); return; }
      if (semConta && !f.ok.checked) { aviso('Marque que concorda para continuar.', true); return; }
      const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Abrindo sua ficha…';
      try {
        const r = await Loja.abrirComanda(idPonto, nome, celular, f.ficha.value);
        est.sessao = { token: r.token, numero: r.numero, nome: nome, ponto: idPonto, ficha: f.ficha.value };
        gravar(CHAVE_SESSAO, est.sessao);
        if (semConta) gravar('plg-cliente-dados', { nome: nome, celular: celular });
        limparUrl(); irPara('cardapio');
      } catch (err) { aviso(err.message || 'Não deu certo. Tente de novo.', true); b.disabled = false; b.textContent = 'Ver o cardápio'; }
    });
  }

  function mascara(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 7) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
  }

  function topo(extra) {
    const s = est.sessao;
    return '<header class="topo"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG">' +
      '<div class="local"><small>' + esc(areaPonto(s.ponto)) + '</small><b>' + esc(nomePonto(s.ponto)) + '</b></div>' + (extra || '') + '</header>';
  }

  function telaCardapio() {
    const fds = Loja.ehFimDeSemana();
    const q = est.busca.trim().toLowerCase();
    const cats = D.categorias.filter((c) => est.cardapio.some((i) => i.categoria === c.id));
    let html = topo('<button class="btn-comanda" id="irComanda">Ficha ' + esc(est.sessao.ficha || est.sessao.numero) + '</button>' + BTN_MENU) +
      '<nav class="categorias" aria-label="Categorias">' + cats.map((c, i) => '<button type="button" data-cat="' + c.id + '" aria-current="' + (i === 0) + '">' + esc(c.nome) + '</button>').join('') + '</nav>' +
      '<div class="busca"><label class="sr" for="busca">Buscar no cardápio</label><input id="busca" type="search" placeholder="Buscar: tilápia, pastel, cerveja…" value="' + esc(est.busca) + '"></div>';

    cats.forEach(function (c) {
      let itens = est.cardapio.filter((i) => i.categoria === c.id);
      if (q) itens = itens.filter((i) => i.nome.toLowerCase().includes(q));
      if (!itens.length) return;
      html += '<section class="secao" id="cat-' + c.id + '"><h2>' + esc(c.nome) + '</h2>' + (c.nota ? '<p class="nota">' + esc(c.nota) + '</p>' : '');
      if (c.id === 'peixe') {
        const viv = itens.filter((i) => i.id.startsWith('viveiro'));
        const pes = itens.filter((i) => i.id.startsWith('pescada'));
        const lin = (i) => '<tr><td>' + esc(i.nome.split('· ')[1].replace(' (kg)', '')) + '</td><td>' + brl(i.preco) + '/kg</td></tr>';
        html += '<div class="peixe-box"><table>' +
          (viv.length ? '<tr><th colspan="2">Tilápia do viveiro</th></tr>' + viv.map(lin).join('') : '') +
          (pes.length ? '<tr><th colspan="2">Tilápia que você pescou</th></tr>' + pes.map(lin).join('') : '') +
          '</table><button class="btn sec" type="button" data-acao="peixe">' + ic.peixe + ' Chamar para pesar e limpar</button></div>';
      } else {
        itens.forEach(function (i) {
          const off = !i.disponivel || (i.dias === 'fds' && !fds);
          const n = noCarrinho(i.id);
          let ctrl;
          if (off) ctrl = '';
          else if (n && !i.opcoes) ctrl = '<div class="passo"><button type="button" data-menos="' + i.id + '" aria-label="Tirar um">−</button><span>' + n + '</span><button type="button" data-add="' + i.id + '" aria-label="Pôr mais um">+</button></div>';
          else ctrl = '<button class="mais" type="button" data-add="' + i.id + '" aria-label="Adicionar ' + esc(i.nome) + '">+</button>';
          html += '<div class="item' + (off ? ' off' : '') + '"><div class="info"><div class="nome">' + esc(i.nome) + (n && i.opcoes ? ' <small>(' + n + ')</small>' : '') + '</div>' +
            '<div class="preco">' + brl(i.preco) + '</div>' +
            (!i.disponivel ? '<span class="tag">Acabou por hoje</span>' : i.dias === 'fds' && !fds ? '<span class="tag">Só sábado e domingo</span>' : i.opcoes ? '<span class="tag">' + esc(i.opcoes.join(' · ')) + '</span>' : '') +
            '</div>' + ctrl + '</div>';
        });
      }
      html += '</section>';
    });
    if (q && !html.includes('class="secao"')) html += '<p class="vazio">Nada encontrado para “' + esc(est.busca) + '”.</p>';

    const qtd = est.carrinho.reduce((s, i) => s + i.qtd, 0);
    html += qtd ? '<div class="barra-carrinho"><button class="btn" id="verCarrinho"><span class="qtd">' + qtd + '</span><span>Ver pedido</span><span>' + brl(totalCarrinho()) + '</span></button></div>' : rodape();
    $app.innerHTML = html;

    $app.querySelector('#irComanda').addEventListener('click', () => irPara('comanda'));
    $app.querySelector('#menu').addEventListener('click', folhaMenu);
    const $b = $app.querySelector('#busca');
    $b.addEventListener('input', () => { est.busca = $b.value; const pos = $b.selectionStart; telaCardapio(); const nb = $app.querySelector('#busca'); nb.focus(); nb.setSelectionRange(pos, pos); });
    $app.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      const s = document.getElementById('cat-' + b.dataset.cat); if (s) s.scrollIntoView({ behavior: 'smooth' });
    }));
    $app.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
      const i = est.cardapio.find((x) => x.id === b.dataset.add);
      if (i.opcoes) return folhaOpcoes(i);
      adicionar(i.id); telaCardapio();
    }));
    $app.querySelectorAll('[data-menos]').forEach((b) => b.addEventListener('click', () => { remover(b.dataset.menos); telaCardapio(); }));
    $app.querySelectorAll('[data-acao="peixe"]').forEach((b) => b.addEventListener('click', folhaPeixe));
    const vc = $app.querySelector('#verCarrinho'); if (vc) vc.addEventListener('click', folhaCarrinho);
    marcarCategoriaVisivel();
  }

  let obs = null;
  function marcarCategoriaVisivel() {
    if (obs) obs.disconnect();
    if (!('IntersectionObserver' in window)) return;
    obs = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id.replace('cat-', '');
        $app.querySelectorAll('[data-cat]').forEach((b) => {
          const ativo = b.dataset.cat === id; b.setAttribute('aria-current', ativo);
          if (ativo) b.scrollIntoView({ inline: 'center', block: 'nearest' });
        });
      });
    }, { rootMargin: '-140px 0px -65% 0px' });
    $app.querySelectorAll('.secao').forEach((s) => obs.observe(s));
  }

  function folhaOpcoes(i) {
    abrirFolha('<h3>' + esc(i.nome) + '</h3><p class="sub">' + brl(i.preco) + ' · escolha uma opção</p>' +
      '<form id="fop"><div class="opcoes">' + i.opcoes.map((o, k) => '<label><input type="radio" name="op" value="' + esc(o) + '"' + (k === 0 ? ' checked' : '') + '> ' + esc(o) + '</label>').join('') + '</div>' +
      '<div class="acoes-folha"><button class="btn" type="submit">Adicionar</button><button class="btn sec" type="button" data-fechar>Cancelar</button></div></form>');
    $folha.querySelector('[data-fechar]').addEventListener('click', fecharFolha);
    $folha.querySelector('#fop').addEventListener('submit', (e) => {
      e.preventDefault(); adicionar(i.id, e.target.op.value); fecharFolha(); aviso(i.nome + ' · ' + e.target.op.value + ' adicionado'); telaCardapio();
    });
  }

  function folhaCarrinho() {
    if (!est.carrinho.length) { fecharFolha(); return; }
    const linhas = est.carrinho.map(function (it, k) {
      const c = est.cardapio.find((x) => x.id === it.id); if (!c) return '';
      return '<div class="linha-car"><div class="info"><b>' + esc(c.nome) + '</b>' + (it.opcao ? ' · ' + esc(it.opcao) : '') +
        '<div class="preco" style="color:var(--laranja-texto);font-weight:700;font-size:14px">' + brl(c.preco * it.qtd) + '</div>' +
        '<input class="obs-item" data-obs="' + k + '" maxlength="140" placeholder="Observação (ex.: sem cebola)" value="' + esc(it.obs) + '"></div>' +
        '<div class="passo"><button type="button" data-m="' + k + '" aria-label="Tirar um">−</button><span>' + it.qtd + '</span><button type="button" data-p="' + k + '" aria-label="Pôr mais um">+</button></div></div>';
    }).join('');
    abrirFolha('<h3>Seu pedido</h3><p class="sub">Vai para a cozinha com a ficha <b>' + esc(est.sessao.ficha || '') + '</b> e o seu lugar: <b>' + esc(rotulo(est.sessao.ponto)) + '</b>.</p>' + linhas +
      '<div class="total-linha"><span>Total do pedido</span><b>' + brl(totalCarrinho()) + '</b></div>' +
      '<div class="info-pag">' + ic.info + '<span>Nada é cobrado agora. Tudo vai para a sua ficha nº ' + esc(est.sessao.ficha || '') + ' e você paga no caixa antes de ir embora.</span></div>' +
      '<div class="acoes-folha"><button class="btn" id="enviar">Enviar para a cozinha</button><button class="btn sec" type="button" data-fechar>Continuar escolhendo</button></div>');
    $folha.querySelector('[data-fechar]').addEventListener('click', fecharFolha);
    $folha.querySelectorAll('[data-obs]').forEach((inp) => inp.addEventListener('input', () => { est.carrinho[+inp.dataset.obs].obs = inp.value; salvarCarrinho(); }));
    $folha.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      const it = est.carrinho[+b.dataset.m]; it.qtd--; if (it.qtd <= 0) est.carrinho.splice(+b.dataset.m, 1); salvarCarrinho(); telaCardapio(); folhaCarrinho();
    }));
    $folha.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => {
      const it = est.carrinho[+b.dataset.p]; it.qtd = Math.min(20, it.qtd + 1); salvarCarrinho(); telaCardapio(); folhaCarrinho();
    }));
    $folha.querySelector('#enviar').addEventListener('click', enviar);
  }

  async function enviar(ev) {
    const b = ev.currentTarget; b.disabled = true; b.textContent = 'Enviando…';
    try {
      const r = await Loja.enviarPedido(est.sessao.token, est.carrinho.map((i) => ({ id: i.id, qtd: i.qtd, opcao: i.opcao, obs: i.obs })), '');
      est.carrinho = []; salvarCarrinho(); fecharFolha();
      aviso('Pedido nº ' + r.numero + ' enviado para a cozinha!');
      irPara('comanda');
    } catch (err) {
      aviso(err.message || 'Não foi possível enviar. Tente de novo.', true);
      if (/fechada|não encontrada/i.test(err.message || '')) { sairDaComanda(); return; }
      b.disabled = false; b.textContent = 'Enviar para a cozinha';
    }
  }

  function folhaPeixe() {
    abrirFolha('<h3>Pesar e limpar o peixe</h3><p class="sub">Alguém da equipe vai até o ' + esc(rotulo(est.sessao.ponto)) + ' buscar o peixe. O valor por quilo entra na sua ficha depois da pesagem.</p>' +
      '<form id="fpx"><div class="opcoes">' +
      ['Limpar o que eu pesquei', 'Quero comprar tilápia do viveiro'].map((o, k) => '<label><input type="radio" name="tipo" value="' + o + '"' + (k === 0 ? ' checked' : '') + '> ' + o + '</label>').join('') + '</div>' +
      '<label class="campo"><span>Como você quer?</span><select name="corte"><option>Suja</option><option>Barrigada e escama</option><option>Limpa</option><option>Posta</option><option selected>Filé</option></select></label>' +
      '<div class="acoes-folha"><button class="btn" type="submit">Chamar a equipe</button><button class="btn sec" type="button" data-fechar>Cancelar</button></div></form>');
    $folha.querySelector('[data-fechar]').addEventListener('click', fecharFolha);
    $folha.querySelector('#fpx').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await Loja.chamar(est.sessao.token, 'peixe', e.target.tipo.value + ' · ' + e.target.corte.value); fecharFolha(); aviso('Pronto! A equipe já foi avisada.'); if (location.hash === '#comanda') carregarComanda(); }
      catch (err) { aviso(err.message, true); }
    });
  }

  function folhaPrivacidade() {
    abrirFolha('<h3>Seus dados</h3><div class="texto-privacidade">' +
      '<p>Pedimos só o seu nome e o celular para a equipe saber de quem é cada pedido e, se precisar, falar com você sobre ele.</p>' +
      '<p>Esses dados ficam no sistema do Pesqueiro LG, não são vendidos nem usados para propaganda e são apagados depois de um tempo.</p>' +
      '<p>Para pedir a exclusão, fale com a equipe do caixa.</p></div>' +
      '<div class="acoes-folha"><button class="btn sec" type="button" data-fechar>Entendi</button></div>');
    $folha.querySelector('[data-fechar]').addEventListener('click', fecharFolha);
  }

  /* ---------- comanda e acompanhamento ---------- */
  async function carregarComanda() {
    try {
      const r = await Loja.minhaComanda(est.sessao.token);
      if (!r) { sairDaComanda(); return; }
      est.comanda = r;
      if (r.comanda.status === 'paga' || r.comanda.status === 'cancelada') { telaPaga(r); return; }
      if (location.hash === '#comanda') telaComanda();
    } catch (err) { console.error(err); }
  }

  function telaComanda() {
    const r = est.comanda; if (!r) { $app.innerHTML = topo() + '<p class="vazio">Carregando sua comanda…</p>'; return; }
    const c = r.comanda; const chs = r.chamados || [];
    const etapas = [['novo', 'Enviado'], ['preparo', 'Preparando'], ['pronto', 'Pronto, a caminho'], ['entregue', 'Entregue']];
    const frase = { novo: 'Chegou na cozinha. Aguardando confirmação.', preparo: 'A cozinha confirmou e está preparando.', pronto: 'Está pronto! Já estão levando até você.', entregue: 'Entregue. Bom apetite!' };
    const pedidos = (r.pedidos || []).map(function (p) {
      const idx = etapas.findIndex((e) => e[0] === p.status);
      return '<article class="pedido"><header><b>Pedido nº ' + p.numero + '</b><span>' + hora(p.criado_em) + (p.origem === 'equipe' ? ' · lançado pela equipe' : '') + '</span></header>' +
        '<ul>' + p.itens.map((i) => '<li><span>' + qtdTxt(i) + ' ' + esc(i.nome) + (i.opcao ? ' · ' + esc(i.opcao) : '') + (i.obs ? '<em>' + esc(i.obs) + '</em>' : '') + '</span><span>' + brl(i.preco * i.qtd) + '</span></li>').join('') + '</ul>' +
        (p.status === 'cancelado' ? '<p class="cancelado">Pedido cancelado pela equipe</p>' :
          '<div class="linha-tempo">' + etapas.map((e, k) => '<div class="' + (k <= idx ? 'feito' : '') + (k === idx && k < 3 ? ' agora' : '') + '">' + e[1] + '</div>').join('') + '</div><p class="frase-status">' + frase[p.status] + '</p>') +
        '</article>';
    }).join('');
    const pediuConta = c.status === 'conta' || chs.indexOf('conta') >= 0;
    $app.innerHTML = topo('<button class="btn-comanda" id="voltar">Cardápio</button>' + BTN_MENU) +
      '<section class="resumo-comanda"><small>Ficha nº ' + esc(c.ficha || est.sessao.ficha || '') + ' · ' + esc(c.nome) + ' · ' + esc(rotulo(c.ponto_id || est.sessao.ponto)) + '</small><div class="valor">' + brl(c.total) + '</div>' +
      '<div class="meta">' + (pediuConta ? 'Caixa avisado. Passe lá com a ficha nº ' + esc(c.ficha || '') + '. Quando o caixa encerrar sua ficha, esta tela muda sozinha.' + (Loja.demo ? ' (Demonstração: o caixa encerra em alguns segundos.)' : '') : 'Pedidos feitos pelo app. A conta é fechada no caixa com a sua ficha.') + '</div></section>' +
      '<div class="grade-acoes">' +
      '<button class="acao larga" id="pedirMais">' + ic.mais + ' Pedir mais</button>' +
      '<button class="acao' + (chs.indexOf('garcom') >= 0 ? ' ativo' : '') + '" data-chamar="garcom">' + ic.garcom + 'Chamar a equipe<small>' + (chs.indexOf('garcom') >= 0 ? 'Já avisamos, aguarde' : 'Alguém vem até você') + '</small></button>' +
      '<button class="acao' + (chs.indexOf('peixe') >= 0 ? ' ativo' : '') + '" id="peixe">' + ic.peixe + 'Pesar e limpar peixe<small>' + (chs.indexOf('peixe') >= 0 ? 'Equipe a caminho' : 'Valor por kg na ficha') + '</small></button>' +
      '<button class="acao' + (pediuConta ? ' ativo' : '') + '" data-chamar="conta" style="grid-column:1/-1">' + ic.conta + 'Vou embora<small>' + (pediuConta ? 'O caixa já sabe e está com seus pedidos' : 'Avisa o caixa para deixar sua ficha pronta') + '</small></button>' +
      '</div>' +
      '<h2 class="titulo-lista">Seus pedidos</h2>' + (pedidos || '<p class="vazio">Você ainda não fez nenhum pedido.</p>') +
      '<div style="padding:18px 16px 0"><button class="btn linha" id="mudarPonto">' + ic.qr + ' Mudei de banco ou de lago</button></div>' +
      '<p class="nota-rodape">Seus pedidos vão junto para o novo lugar.' + (Loja.demo ? '<br><span class="selo-demo">Modo demonstração: a cozinha anda sozinha</span>' : '') + '</p>';
    $app.querySelector('#voltar').addEventListener('click', () => irPara('cardapio'));
    $app.querySelector('#menu').addEventListener('click', folhaMenu);
    $app.querySelector('#pedirMais').addEventListener('click', () => irPara('cardapio'));
    $app.querySelector('#peixe').addEventListener('click', folhaPeixe);
    $app.querySelector('#mudarPonto').addEventListener('click', folhaMudarBanco);
    $app.querySelectorAll('[data-chamar]').forEach((b) => b.addEventListener('click', async () => {
      const t = b.dataset.chamar;
      if (t === 'conta' && !confirm('Avisar o caixa que você vai embora?')) return;
      try { await Loja.chamar(est.sessao.token, t, ''); aviso(t === 'conta' ? 'Caixa avisado. Passe lá com a ficha ' + (c.ficha || '') + '.' : 'A equipe foi avisada!'); carregarComanda(); }
      catch (err) { aviso(err.message, true); }
    }));
  }

  function telaPaga(r) {
    clearInterval(est.timer);
    const c = r.comanda;
    $app.innerHTML = '<section class="capa" style="min-height:52dvh"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG">' +
      '<span class="chip-ponto"><i></i>Ficha encerrada no caixa</span>' +
      '<h1>Conta fechada. Obrigado, ' + esc(c.nome.split(' ')[0]) + '!</h1><p>Ficha nº ' + esc(c.ficha || '') + ' · ' + brl(c.total) + ' em pedidos pelo app. Volte sempre ao Pesqueiro LG. Boa pescaria!</p></section>' +
      '<div class="cartao"><div class="acoes-folha"><button class="btn" id="nova">Fazer um novo pedido</button>' +
      (est.conta ? '<button class="btn sec" id="sairConta">Sair da conta</button>' : '') + '</div></div>' + rodape();
    $app.querySelector('#nova').addEventListener('click', () => sairDaComanda());
    const sc = $app.querySelector('#sairConta'); if (sc) sc.addEventListener('click', sairDaConta);
  }

  /* Mudou de banco: digita o número (o lago ele escolhe se mudou de lago também) */
  function folhaMudarBanco() {
    const atual = ponto(est.sessao.ponto); const lagoAtual = lagoDoPonto(est.sessao.ponto);
    abrirFolha('<h3>Mudei de lugar</h3><p class="sub">Você está no ' + esc(rotulo(est.sessao.ponto)) + '. Seus pedidos vão junto.</p>' +
      '<form id="fBanco"><label class="campo"><span>Lago</span><select name="lago">' + D.lagos.map((l) => '<option value="' + l.id + '"' + (lagoAtual && l.id === lagoAtual.id ? ' selected' : '') + '>' + esc(l.nome) + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Número do banco</span><input name="banco" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="' + esc(atual ? atual.nome.replace(/\D/g, '') : '') + '"></label>' +
      '<div class="acoes-folha"><button class="btn" type="submit">Mudar</button><button class="btn sec" type="button" id="escBanco">' + ic.qr + ' Escanear a placa</button><button class="btn linha" type="button" data-fechar>Cancelar</button></div></form>');
    $folha.querySelector('[data-fechar]').addEventListener('click', fecharFolha);
    $folha.querySelector('#escBanco').addEventListener('click', () => { fecharFolha(); abrirScanner((r) => { if (r.ponto) trocarDePonto(r.ponto); else { est.lagoTroca = r.lago; folhaMudarBanco(); const sel = $folha.querySelector('select[name=lago]'); if (sel) sel.value = r.lago; } }); });
    const f = $folha.querySelector('#fBanco');
    f.banco.addEventListener('input', () => { f.banco.value = f.banco.value.replace(/\D/g, ''); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const l = lagoInfo(f.lago.value); const id = l.letra + parseInt(f.banco.value, 10);
      if (!est.pontos.some((x) => x.id === id)) { aviso('Esse banco não existe no ' + l.nome + '.', true); return; }
      fecharFolha(); trocarDePonto(id);
    });
  }

  async function sairDaConta() {
    fecharFolha();
    await Loja.sairConta().catch(() => {});
    est.conta = null; est.semConta = false;
    sairDaComanda();
  }

  const BTN_MENU = '<button class="btn-menu" id="menu" aria-label="Menu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>';

  function folhaMenu() {
    const s = est.sessao;
    abrirFolha('<h3>' + esc(est.conta ? est.conta.nome : s.nome) + '</h3><p class="sub">' + (est.conta ? esc(est.conta.email || '') + ' · ' : 'Sem conta · ') + 'ficha nº ' + esc(s.ficha || '') + ' · ' + esc(rotulo(s.ponto)) + '</p>' +
      '<div class="acoes-folha">' +
      '<button class="btn sec" id="mTrocar">Mudei de banco ou de lago</button>' +
      '<button class="btn sec" id="mSairCmd">Trocar o número da ficha</button>' +
      (est.conta ? '<button class="btn sec" id="mSairConta">Sair da conta / trocar de conta</button>' : '<button class="btn sec" id="mEntrar">Entrar com uma conta</button>') +
      '<button class="btn linha" data-fechar>Fechar</button></div>' +
      '<p class="sub" style="margin-top:12px">Sair não fecha a conta: o que você pediu continua na ficha nº ' + esc(s.ficha || '') + ' e é pago no caixa.</p>');
    $folha.querySelector('[data-fechar]').addEventListener('click', fecharFolha);
    $folha.querySelector('#mTrocar').addEventListener('click', folhaMudarBanco);
    $folha.querySelector('#mSairCmd').addEventListener('click', () => {
      if (!confirm('Digitou a ficha errada? Os pedidos já feitos continuam na ficha ' + (s.ficha || '') + '. Abrir de novo com outro número?')) return;
      fecharFolha(); const pt = s.ponto; gravar(CHAVE_SESSAO, null); est.sessao = null; est.pontoUrl = pt; est.lagoUrl = null; if (location.hash) history.replaceState(null, '', location.pathname); telaFicha();
    });
    const sc = $folha.querySelector('#mSairConta'); if (sc) sc.addEventListener('click', () => {
      if (!confirm('Sair da conta? Os pedidos continuam na ficha ' + (s.ficha || '') + ' no caixa.')) return;
      sairDaConta();
    });
    const en = $folha.querySelector('#mEntrar'); if (en) en.addEventListener('click', () => { fecharFolha(); est.semConta = false; const pt = s.ponto; gravar(CHAVE_SESSAO, null); est.sessao = null; est.pontoUrl = pt; telaEntrar(); });
  }

  function sairDaComanda(pontoAtual) {
    gravar(CHAVE_SESSAO, null); est.sessao = null; est.comanda = null;
    est.pontoUrl = pontoAtual || null; est.lagoUrl = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    iniciarTela();
  }

  function limparUrl() {
    // tira ?p= (e o retorno do login) da barra para que recarregar não "troque" de ponto sem querer
    const u = new URL(location.href); let mudou = false;
    ['p', 'lago', 'code', 'error', 'error_description'].forEach((k) => { if (u.searchParams.has(k)) { u.searchParams.delete(k); mudou = true; } });
    if (mudou) history.replaceState(null, '', u.pathname + u.search + u.hash);
  }

  /* ---------- conta do cliente ---------- */
  const G_LOGO = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function telaEntrar() {
    const p = est.pontoUrl; const lg = p ? lagoDoPonto(p) : lagoInfo(est.lagoUrl);
    $app.innerHTML =
      '<section class="capa"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG">' +
      (lg ? '<span class="chip-ponto"><i></i>' + esc(lg.nome) + (p ? ' · ' + esc(nomePonto(p)) : '') + '</span>' : '') +
      '<h1>Peça sem sair do lago.</h1><p>Entre uma vez e, nas próximas visitas, é só escanear o QR code do lago.</p></section>' +
      '<div class="cartao"><h2>Entre para pedir</h2><p class="sub">Sua comanda fica no seu nome e você acompanha cada pedido.</p>' +
      '<div class="acoes-folha"><button class="btn google" id="google">' + G_LOGO + ' Entrar com Google</button>' +
      '<button class="btn sec" id="email">Entrar ou criar conta com e-mail</button></div>' +
      '<p class="termo">Ao entrar, você concorda que seu nome e celular sejam usados só para identificar seus pedidos. <a href="#" id="verPriv">Saiba mais</a></p>' +
      '<div class="ou"><span>ou</span></div><button class="btn linha" id="semConta">Pedir sem criar conta</button></div>' + rodape();
    $app.querySelector('#google').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const c = await Loja.entrarGoogle();
        if (c) { if (Loja.demo) aviso('Demonstração: no site no ar, aqui abre a tela do Google.'); est.conta = c; depoisDeEntrar(); }
      } catch (err) { aviso(err.message, true); b.disabled = false; }
    });
    $app.querySelector('#email').addEventListener('click', () => folhaEmail('entrar'));
    $app.querySelector('#semConta').addEventListener('click', () => { est.semConta = true; iniciarTela(); });
    $app.querySelector('#verPriv').addEventListener('click', (e) => { e.preventDefault(); folhaPrivacidade(); });
  }

  function folhaEmail(modo) {
    const criar = modo === 'criar';
    abrirFolha('<h3>' + (criar ? 'Criar sua conta' : 'Entrar com e-mail') + '</h3><p class="sub">' + (criar ? 'Leva menos de um minuto.' : 'Use o e-mail e a senha da sua conta.') + '</p>' +
      '<form id="fEmail" novalidate>' +
      (criar ? '<label class="campo"><span>Seu nome</span><input name="nome" autocomplete="name" maxlength="60" required></label>' +
        '<label class="campo"><span>Celular (WhatsApp)</span><input name="celular" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(11) 90000-0000"></label>' : '') +
      '<label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="email" required></label>' +
      '<label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="' + (criar ? 'new-password' : 'current-password') + '" minlength="8" required></label>' +
      (criar ? '<label class="consent"><input type="checkbox" name="ok"> <span>Concordo que meu nome e celular sejam usados só para identificar meus pedidos.</span></label>' : '') +
      '<div class="acoes-folha"><button class="btn" type="submit">' + (criar ? 'Criar conta' : 'Entrar') + '</button>' +
      '<button class="btn sec" type="button" id="trocar">' + (criar ? 'Já tenho conta' : 'Criar uma conta') + '</button></div></form>');
    const f = $folha.querySelector('#fEmail');
    if (f.celular) f.celular.addEventListener('input', () => { f.celular.value = mascara(f.celular.value); });
    $folha.querySelector('#trocar').addEventListener('click', () => folhaEmail(criar ? 'entrar' : 'criar'));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (criar && !f.ok.checked) { aviso('Marque que concorda para continuar.', true); return; }
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try {
        const c = criar ? await Loja.criarConta(f.nome.value, f.celular.value, f.email.value, f.senha.value) : await Loja.entrarEmail(f.email.value, f.senha.value);
        if (c && c.confirmar) { fecharFolha(); aviso('Enviamos um link para o seu e-mail. Confirme e entre.'); return; }
        est.conta = c; fecharFolha(); depoisDeEntrar();
      } catch (err) { aviso(err.message, true); b.disabled = false; }
    });
  }

  function telaPerfil() {
    const c = est.conta;
    $app.innerHTML = '<section class="capa" style="min-height:34dvh"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG"><h1>Falta pouco, ' + esc((c.nome || '').split(' ')[0] || 'pescador') + '!</h1><p>Confirme seus dados. É só desta vez.</p></section>' +
      '<form class="cartao" id="fPerfil"><label class="campo"><span>Nome</span><input name="nome" maxlength="60" value="' + esc(c.nome || '') + '" required></label>' +
      '<label class="campo"><span>Celular (WhatsApp)</span><input name="celular" type="tel" inputmode="tel" maxlength="20" value="' + esc(c.celular || '') + '" placeholder="(11) 90000-0000"></label>' +
      '<button class="btn">Continuar</button></form>' + rodape();
    const f = $app.querySelector('#fPerfil');
    f.celular.addEventListener('input', () => { f.celular.value = mascara(f.celular.value); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (f.nome.value.trim().length < 2) { aviso('Digite seu nome.', true); return; }
      if (f.celular.value.replace(/\D/g, '').length < 10) { aviso('Digite o celular com DDD.', true); return; }
      try { await Loja.salvarPerfil(f.nome.value, f.celular.value); est.conta.nome = f.nome.value.trim(); est.conta.celular = f.celular.value; depoisDeEntrar(); }
      catch (err) { aviso(err.message, true); }
    });
  }

  function depoisDeEntrar() {
    if (!est.conta.nome || !est.conta.celular) return telaPerfil();
    if (est.pontoUrl || est.lagoUrl) return telaFicha();
    telaInicio();
  }

  async function telaInicio() {
    const c = est.conta; const primeiro = (c.nome || '').split(' ')[0];
    $app.innerHTML = '<header class="topo"><img class="logo" src="img/logo-branca.png" alt="Pesqueiro LG"><div class="local"><small>Olá</small><b>' + esc(primeiro) + '</b></div><button class="btn-comanda" id="sairConta">Sair</button></header>' +
      '<section class="inicio"><h1>Em qual lago você vai pescar?</h1><p>Aponte a câmera para o QR code da placa do lago.</p>' +
      '<button class="btn grande" id="escanear">' + ic.qr + ' Escanear QR code do lago</button>' +
      '<button class="btn sec" id="lista">Escolher o lago na lista</button></section>' +
      '<h2 class="titulo-lista">Suas visitas</h2><div id="visitas"><p class="vazio">Carregando…</p></div>' + rodape();
    $app.querySelector('#escanear').addEventListener('click', () => abrirScanner(lugarLido));
    $app.querySelector('#lista').addEventListener('click', telaEscolherLago);
    $app.querySelector('#sairConta').addEventListener('click', async () => { await Loja.sairConta(); est.conta = null; iniciarTela(); });
    const vs = await Loja.minhasVisitas().catch(() => []);
    const $v = $app.querySelector('#visitas'); if (!$v) return;
    $v.innerHTML = vs.length ? vs.map((v) => '<div class="visita"><div><b>' + new Date(v.aberta_em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ' · ' + esc(rotulo(v.ponto_id)) + '</b><small>Ficha nº ' + esc(v.ficha || v.numero) + (v.status === 'paga' ? ' · paga' : ' · aberta') + '</small></div><span>' + brl(v.total) + '</span></div>').join('')
      : '<p class="vazio">Sua primeira visita aparece aqui.</p>';
  }

  /* Resultado do QR: placa do lago (?lago=) ou placa de um banco (?p=E3) */
  function lugarLido(r) {
    est.pontoUrl = r.ponto || null; est.lagoUrl = r.lago || null;
    if (!est.conta && !est.semConta) return telaEntrar();
    if (est.conta) return depoisDeEntrar();
    telaFicha();
  }

  /* ---------- leitor de QR code dentro do site ---------- */
  let fluxo = null;
  function pararCamera() { if (fluxo) { fluxo.getTracks().forEach((t) => t.stop()); fluxo = null; } }
  function carregarJsQR() {
    if (window.jsQR) return Promise.resolve();
    return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'vendor/jsqr.min.js'; s.onload = ok; s.onerror = erro; document.head.appendChild(s); });
  }
  function lerQr(texto) {
    let p = '', l = '';
    try { const u = new URL(texto); p = u.searchParams.get('p') || ''; l = u.searchParams.get('lago') || ''; } catch (e) { p = texto; }
    p = String(p).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (p && est.pontos.some((x) => x.id === p)) return { ponto: p };
    if (l && lagoInfo(l)) return { lago: l };
    return null;
  }
  async function abrirScanner(aoLer) {
    abrirFolha('<h3>Escanear QR code</h3><p class="sub">Aponte para a placa do lago.</p>' +
      '<div class="camera"><video id="video" playsinline muted></video><div class="mira"></div></div>' +
      '<p class="sub" id="msgCam" style="margin-top:12px">Abrindo a câmera…</p>' +
      '<div class="acoes-folha"><button class="btn sec" type="button" id="cancelarCam">Cancelar</button></div>');
    const fechar = () => { pararCamera(); fecharFolha(); };
    $folha.querySelector('#cancelarCam').addEventListener('click', fechar);
    $fundo.addEventListener('click', pararCamera, { once: true });
    const msg = $folha.querySelector('#msgCam');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = 'Este celular não deixou abrir a câmera pelo site. Use a câmera do celular na placa ou escolha o ponto na lista.'; return; }
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) { msg.textContent = 'Sem acesso à câmera. Libere a câmera para este site ou escolha o ponto na lista.'; return; }
    const v = $folha.querySelector('#video'); v.srcObject = fluxo; await v.play().catch(() => {});
    msg.textContent = 'Procurando o QR code…';
    let detector = null;
    if ('BarcodeDetector' in window) { try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; } }
    if (!detector) { try { await carregarJsQR(); } catch (e) { msg.textContent = 'Não foi possível ler o QR code aqui.'; return; } }
    const tela = document.createElement('canvas'); const ctx = tela.getContext('2d', { willReadFrequently: true });
    const passo = async () => {
      if (!fluxo || $folha.hidden) { pararCamera(); return; }
      let texto = null;
      try {
        if (v.readyState >= 2) {
          if (detector) { const r = await detector.detect(v); if (r.length) texto = r[0].rawValue; }
          else {
            const w = 480; const h = Math.round(w * v.videoHeight / v.videoWidth) || 360;
            tela.width = w; tela.height = h; ctx.drawImage(v, 0, 0, w, h);
            const r = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); if (r) texto = r.data;
          }
        }
      } catch (e) { /* tenta de novo */ }
      if (texto) {
        const r = lerQr(texto);
        if (r) { if (navigator.vibrate) navigator.vibrate(60); fechar(); aoLer(r); return; }
        msg.textContent = 'Esse QR code não é de um lago do Pesqueiro LG.';
      }
      setTimeout(passo, 180);
    };
    passo();
  }

  async function trocarDePonto(id) {
    if (!est.sessao || id === est.sessao.ponto) { aviso('Você já está no ' + rotulo(id) + '.'); return; }
    try { await Loja.mudarPonto(est.sessao.token, id); est.sessao.ponto = id; gravar(CHAVE_SESSAO, est.sessao); aviso('Pronto! Agora você está no ' + rotulo(id) + '.'); rota(); }
    catch (err) { aviso(err.message, true); }
  }

  /* ---------- navegação ---------- */
  function irPara(t) { if (location.hash !== '#' + t) location.hash = t; else rota(); }
  function rota() {
    clearInterval(est.timer);
    if (!est.sessao) return iniciarTela();
    if (location.hash === '#comanda') {
      telaComanda(); carregarComanda();
      est.timer = setInterval(carregarComanda, Loja.demo ? 3000 : 6000);
    } else {
      telaCardapio();
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', rota);

  function iniciarTela() {
    if (!est.conta && !est.semConta) return telaEntrar();
    if (est.conta) { if (!est.conta.nome || !est.conta.celular) return telaPerfil(); return (est.pontoUrl || est.lagoUrl) ? telaFicha() : telaInicio(); }
    if (!est.pontoUrl && !est.lagoUrl) return telaEscolherLago();
    telaFicha();
  }

  /* ---------- início ---------- */
  async function iniciar() {
    const ab = document.getElementById('abertura');
    setTimeout(() => ab.classList.add('fim'), 400);

    const u = new URL(location.href);
    const p = (u.searchParams.get('p') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    est.carrinho = ler(CHAVE_CARRINHO, []);
    est.sessao = ler(CHAVE_SESSAO, null);

    try {
      [est.pontos, est.cardapio] = await Promise.all([Loja.pontos(), Loja.cardapio()]);
      est.conta = await Loja.contaAtual().catch(() => null);
    } catch (err) {
      $app.innerHTML = '<p class="vazio">Não conseguimos abrir o cardápio agora. Verifique a internet e tente de novo.</p>';
      return;
    }
    est.carrinho = est.carrinho.filter((i) => est.cardapio.some((c) => c.id === i.id));
    if (p && est.pontos.some((x) => x.id === p)) est.pontoUrl = p;
    const lg = (u.searchParams.get('lago') || '').toLowerCase();
    if (!est.pontoUrl && lagoInfo(lg)) est.lagoUrl = lg;

    if (est.sessao) {
      // confere se a comanda ainda está aberta
      const r = await Loja.minhaComanda(est.sessao.token).catch(() => null);
      if (!r || r.comanda.status === 'paga' || r.comanda.status === 'cancelada') {
        gravar(CHAVE_SESSAO, null); est.sessao = null;
      } else if (est.pontoUrl && est.pontoUrl !== est.sessao.ponto) {
        // escaneou o QR de outro ponto: a comanda muda de lugar
        await Loja.mudarPonto(est.sessao.token, est.pontoUrl).catch(() => {});
        est.sessao.ponto = est.pontoUrl; gravar(CHAVE_SESSAO, est.sessao);
        setTimeout(() => aviso('Agora você está no ' + rotulo(est.pontoUrl) + '.'), 900);
      }
    }
    limparUrl();
    if (est.sessao) rota(); else iniciarTela();
  }

  iniciar();
})();
