import { log } from '../../lib/dom';

const SELETOR_LINK_PARTIDAS = 'a[href*="/lobby/match/"]';
const ESPERA_ATUALIZACAO = 2500;

const limparResumoAntigo = () => {
  document.querySelectorAll( '[data-gc-booster-match-audit]' ).forEach( campo => campo.remove() );
  document.querySelectorAll( '[data-gc-booster-match-audited]' ).forEach( container => {
    delete container.dataset.gcBoosterMatchAudited;
  } );
};

const criarCampo = ( modelo, label, valor, titulo, cor ) => {
  const campo = modelo.cloneNode( false );
  const paragrafos = modelo.querySelectorAll( ':scope > p' );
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

  const modelo = [ ...container.children ].find( elemento =>
    elemento.tagName === 'DIV' && elemento.querySelectorAll( ':scope > p' ).length >= 2
  );
  if ( !modelo ) { return; }

  const jogadores = [
    ...( dados.jogos.players?.team_a || [] ),
    ...( dados.jogos.players?.team_b || [] )
  ];
  const banidos = jogadores.filter( jogador => jogador.player?.banned || jogador.banned ).length;
  const banValue = banidos > 0 ? `Sim (${banidos})` : 'Não';
  const campoBan = criarCampo(
    modelo,
    'Banidos',
    banValue,
    banidos > 0 ? 'Esta partida possui jogador banido' : 'Não há jogadores banidos nesta partida',
    banidos > 0 ? '#dc1400' : '#16e5b4'
  );

  campoBan.dataset.gcBoosterMatchAudit = 'bans';
  container.insertBefore( campoBan, link );
  container.dataset.gcBoosterMatchAudited = 'true';
};

const verificarPartida = async ( link, retries = 0 ) => {
  if ( retries > 3 || link.parentElement?.dataset.gcBoosterMatchAudited ) { return; }
  if ( !link.querySelector( 'svg' ) ) { return; }

  try {
    const url = `${link.href.replace( /\/$/, '' )}/1`;
    const resposta = await fetch( url );
    if ( !resposta.ok ) { throw new Error( `HTTP ${resposta.status}` ); }

    const dados = await resposta.json();
    if ( !dados.jogos ) { throw new Error( 'Dados da partida indisponíveis' ); }
    adicionarResumoPartida( link, dados );
  } catch ( _error ) {
    log( 'Não foi possível carregar os banimentos da partida.' );
    if ( retries < 3 ) {
      await new Promise( resolve => setTimeout( resolve, 1000 ) );
      return verificarPartida( link, retries + 1 );
    }
  }
};

const initVerificarPartidas = async () => {
  const links = [ ...document.querySelectorAll( SELETOR_LINK_PARTIDAS ) ]
    .filter( link => link.querySelector( 'svg' ) );
  await Promise.all( links.map( ( link, index ) => new Promise( resolve => {
    setTimeout( () => resolve( verificarPartida( link ) ), index * 100 );
  } ) ) );
};

const atualizarPartidas = async () => {
  await new Promise( resolve => setTimeout( resolve, ESPERA_ATUALIZACAO ) );
  await initVerificarPartidas();
};

limparResumoAntigo();

$( 'body' ).on( 'change', '#dateFilterMatches, select, #myMatchesPagination .block-mobile', atualizarPartidas );
$( 'body' ).on( 'click', '#myMatchesPagination button:not(.btn-active):not(.clicked)', function ( event ) {
  $( event.target ).addClass( 'clicked' );
  atualizarPartidas();
} );

setTimeout( () => {
  initVerificarPartidas();
}, 3000 );
