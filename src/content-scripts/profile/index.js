import { GC_URL, headers } from '../../lib/constants';
import { getMonthlyStats, getWinRate, sumCounts } from '../../lib/profileStats.mjs';

const displayValue = value => value === null ? '—' : String( value );

const calcColor = ( value, base ) => {
  if ( value === null ) { return 'inherit'; }
  if ( value > base ) { return 'green'; }
  if ( value < base ) { return 'red'; }
  return 'yellow';
};

const coloredValue = ( value, base, text = displayValue( value ) ) =>
  $( '<span>' ).css( 'color', calcColor( value, base ) ).text( text );

const initProfilePage = () => {
  const titleHistorico = $( 'h3:contains("Histórico")' ).first();
  const history = $( '#cs2-history-list' ).first();
  if ( !titleHistorico.length || !history.length || titleHistorico.find( '.gcbooster-profile-stats' ).length ) {
    return;
  }

  const partidas = [];
  const vitorias = [];
  const derrotas = [];

  // O número de partidas fica no texto do cartão; os detalhes dos filhos não entram na soma.
  history.find( '.gc-card-history-text' ).each( function () {
    const text = $( this ).contents().filter( function () { return this.nodeType === 3; } ).text().trim();
    partidas.push( text.match( /^(\d+(?:[.,\s]\d{3})*)(?:\s|$)/ )?.[1] ?? '' );
  } );
  history.find( '.gc-card-history-detail span' ).each( function () {
    const text = $( this ).text().trim();
    const count = text.match( /^(\d+(?:[.,\s]\d{3})*)(?:\s|$)/ )?.[1] ?? '';
    if ( /vit[óo]ri(?:a|as)|victor(?:y|ies|ias)/i.test( text ) ) { vitorias.push( count ); }
    if ( /derrotas?|defeats?/i.test( text ) ) { derrotas.push( count ); }
  } );

  const totalPartidas = sumCounts( partidas );
  const totalVitorias = sumCounts( vitorias );
  const totalDerrotas = sumCounts( derrotas );
  const winRatio = getWinRate( totalVitorias, totalDerrotas );
  if ( totalPartidas === null || totalVitorias === null || totalDerrotas === null ) {
    console.warn( '[GC Booster] O histórico CS2 contém totais indisponíveis ou inválidos.' );
  }
  const resumo = $( '<span>' ).addClass( 'gcbooster-profile-stats' );
  const mensal = $( '<span>' ).text( 'Este mês: dados indisponíveis' );

  resumo.append( '<br>', document.createTextNode(
    `CS2 - ${displayValue( totalVitorias )} Vitórias / ${displayValue( totalDerrotas )} Derrotas ` +
    `(${displayValue( totalPartidas )} Partidas | `
  ), coloredValue( winRatio, 50 ), document.createTextNode( `${winRatio === null ? '' : '%'} Win Rate) ` ),
  '<br>', mensal );
  titleHistorico.append( resumo );

  const idText = $( '.gc-profile-user-id' ).first().text().trim();
  const idPlayer = idText.match( /(?:CS\s+)?GCID:\s*(\d+)/i )?.[1];
  if ( !idPlayer ) {
    console.warn( '[GC Booster] Não foi possível identificar o jogador para consultar o histórico.' );
    return;
  }

  $.getJSON( {
    data: 'json',
    url: `https://${GC_URL}/api/box/history/${idPlayer}`,
    headers
  } ).done( function ( json ) {
    const { kills, deaths, difference, kdr } = getMonthlyStats( json );
    if ( kills === null || deaths === null || kdr === null ) {
      console.warn( '[GC Booster] O histórico mensal contém estatísticas indisponíveis ou inválidas.' );
    }

    // Montar apenas este trecho evita recriar o título e os elementos que já estavam na página.
    mensal.empty().append(
      document.createTextNode( `Este mês: ${displayValue( kills )} Kills / ${displayValue( deaths )} Mortes (` ),
      coloredValue( difference, 0, difference !== null && difference > 0 ? `+${difference}` : displayValue( difference ) ),
      document.createTextNode( ' | KDR: ' ),
      coloredValue( kdr, 1 ),
      document.createTextNode( ')' )
    );
  } ).fail( function ( _xhr, status, error ) {
    console.warn( '[GC Booster] Não foi possível consultar o histórico mensal:', status, error );
  } );
};

initProfilePage();
