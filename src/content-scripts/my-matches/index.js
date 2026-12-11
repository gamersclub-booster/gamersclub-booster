import { log } from '../../lib/dom';

const SELETOR_LINK_PARTIDAS = 'a[href*="/lobby/match/"]';
const ESPERA_ATUALIZACAO = 2500;

const criarCampo = ( modelo, label, valor, titulo, cor ) => {
  const campo = modelo.cloneNode( false );
  const paragrafos = modelo.querySelectorAll( 'p' );
  const labelElement = paragrafos[0].cloneNode( false );
  const valueElement = paragrafos[1].cloneNode( false );

  labelElement.textContent = label;
  valueElement.textContent = valor;
  valueElement.title = titulo;
  valueElement.style.color = cor;
  campo.append( labelElement, valueElement );

  return campo;
};

const adicionarResumoPartida = ( link, dados ) => {
  const container = link.parentElement;
  if ( !container || container.dataset.gcBoosterMatchAudited ) { return; }

  const modelo = container.querySelector( ':scope > div' );
  if ( !modelo ) { return; }

  const xp = Number( dados.jogos.xpChange );
  const xpLabel = Number.isFinite( xp ) && xp > 0 ? `+${xp}` : String( dados.jogos.xpChange );
  const jogadores = [
    ...( dados.jogos.players?.team_a || [] ),
    ...( dados.jogos.players?.team_b || [] )
  ];
  const banidos = jogadores.filter( jogador => jogador.player?.banned || jogador.banned ).length;
  const banValue = banidos > 0 ? `Sim (${banidos})` : 'Não';

  const campoXp = criarCampo( modelo, 'Pontos', xpLabel, 'Seus pontos nessa partida', xp >= 0 ? '#16e5b4' : '#dc1400' );
  const campoBan = criarCampo(
    modelo,
    'Banidos',
    banValue,
    banidos > 0 ? 'Esta partida possui jogador banido' : 'Não há jogadores banidos nesta partida',
    banidos > 0 ? '#dc1400' : '#16e5b4'
  );

  campoXp.dataset.gcBoosterMatchAudit = 'points';
  campoBan.dataset.gcBoosterMatchAudit = 'bans';
  container.insertBefore( campoXp, link );
  container.insertBefore( campoBan, link );
  container.dataset.gcBoosterMatchAudited = 'true';
};

const verificarPartida = async ( link, retries = 0 ) => {
  if ( retries > 3 || link.parentElement?.dataset.gcBoosterMatchAudited ) { return; }

  try {
    const url = `${link.href.replace( /\/$/, '' )}/1`;
    const resposta = await fetch( url );
    if ( !resposta.ok ) { throw new Error( `HTTP ${resposta.status}` ); }

    const dados = await resposta.json();
    if ( !dados.jogos ) { throw new Error( 'Dados da partida indisponíveis' ); }
    adicionarResumoPartida( link, dados );
  } catch ( _error ) {
    log( 'Não foi possível carregar os pontos e banimentos da partida.' );
    if ( retries < 3 ) {
      await new Promise( resolve => setTimeout( resolve, 1000 ) );
      return verificarPartida( link, retries + 1 );
    }
  }
};

const initVerificarPartidas = async () => {
  const links = [ ...document.querySelectorAll( SELETOR_LINK_PARTIDAS ) ];
  await Promise.all( links.map( ( link, index ) => new Promise( resolve => {
    setTimeout( () => resolve( verificarPartida( link ) ), index * 100 );
  } ) ) );
};

const colorirPartidas = () => {
  const matches = $( '.match.columns' );
  matches.each( function () {
    let placarMeuTime;
    let placarAdversario;
    let cor;
    if ( this.children[2].children.length > 1 ) {
      placarMeuTime = +this.children[3].textContent || +this.children[4].textContent;
      placarAdversario = +this.children[5].textContent || +this.children[6].textContent;
    } else {
      placarMeuTime = +this.children[5].textContent || +this.children[6].textContent;
      placarAdversario = +this.children[3].textContent || +this.children[4].textContent;
    }
    if ( placarMeuTime > placarAdversario ) {
      cor = 'rgba(22,229,180,.25) 0';
    } else if ( placarMeuTime < placarAdversario ) {
      cor = 'rgba(220,20,0,.25) 0';
    } else {
      cor = '#cdcf57';
    }
    this.style = `background-image: linear-gradient(90deg, ${cor},transparent 40%);`;
  } );
};

const atualizarPartidas = async () => {
  await new Promise( resolve => setTimeout( resolve, ESPERA_ATUALIZACAO ) );
  await initVerificarPartidas();
  colorirPartidas();
};

$( 'body' ).on( 'change', '#dateFilterMatches, select, #myMatchesPagination .block-mobile', atualizarPartidas );
$( 'body' ).on( 'click', '#myMatchesPagination button:not(.btn-active):not(.clicked)', function ( event ) {
  $( event.target ).addClass( 'clicked' );
  atualizarPartidas();
} );

setTimeout( () => {
  initVerificarPartidas();
  colorirPartidas();
}, 3000 );
