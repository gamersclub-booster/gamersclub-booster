import { headers, levelRatingXP } from '../../lib/constants';
import { getUserInfo } from '../../lib/dom';
import { getKdr, getLastMatch, getLevelProgress } from '../../lib/levelProgress.mjs';
import { getMonthlyStats } from '../../lib/profileStats.mjs';

const fetchJson = async ( url, requestHeaders ) => {
  const response = await fetch( url, { headers: requestHeaders } );
  if ( !response.ok ) { throw new Error( `HTTP ${response.status}` ); }
  return response.json();
};

const createRing = percentage => {
  const svg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
  svg.setAttribute( 'viewBox', '0 0 120 120' );
  svg.setAttribute( 'class', 'gcb-level-ring' );
  svg.setAttribute( 'aria-hidden', 'true' );
  const circumference = 2 * Math.PI * 56;

  for ( const className of [ 'gcb-level-ring-track', 'gcb-level-ring-fill' ] ) {
    const circle = document.createElementNS( 'http://www.w3.org/2000/svg', 'circle' );
    circle.setAttribute( 'cx', '60' );
    circle.setAttribute( 'cy', '60' );
    circle.setAttribute( 'r', '56' );
    circle.setAttribute( 'class', className );
    if ( className === 'gcb-level-ring-fill' ) {
      circle.style.strokeDasharray = String( circumference );
      circle.style.strokeDashoffset = String( circumference * ( 1 - ( ( percentage ?? 0 ) / 100 ) ) );
    }
    svg.appendChild( circle );
  }
  return svg;
};

const createDetail = ( label, value, className = '', link = null, direction = null ) => {
  const detail = $( link ? '<a>' : '<span>' ).addClass( `gcb-level-detail ${className}` );
  if ( link ) {
    detail.attr( { href: link, title: '[GC Booster]: Abrir última partida' } );
  }
  if ( direction ) {
    detail.attr( { title: `${label} de nível`, role: 'img', 'aria-label': `${label} de nível: ${value}` } );
    const icon = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
    icon.setAttribute( 'viewBox', '0 0 12 12' );
    icon.setAttribute( 'class', 'gcb-level-detail-icon' );
    icon.setAttribute( 'aria-hidden', 'true' );
    const path = document.createElementNS( 'http://www.w3.org/2000/svg', 'path' );
    path.setAttribute( 'd', direction === 'up' ? 'M6 10V2M2.5 5.5L6 2l3.5 3.5' : 'M6 2v8M2.5 6.5L6 10l3.5-3.5' );
    icon.appendChild( path );
    detail.append( icon );
  } else if ( label ) {
    detail.append( $( '<span>' ).addClass( 'gcb-level-detail-label' ).text( label ) );
  }
  return detail.append( $( '<span>' ).addClass( 'gcb-level-detail-value' ).text( value ) );
};

const updateKdr = ( card, kdr, monthly = false ) => {
  const info = card.find( '.gcb-level-kdr' );
  info.attr( 'title', monthly ? '[GC Booster]: KDR deste mês' : '[GC Booster]: KDR médio' );
  info.find( '.gcb-level-kdr-label' ).text( monthly ? 'KDR MÊS' : 'KDR' );
  info.find( '.gcb-level-kdr-value' ).text( kdr === null ? '—' : kdr.toFixed( 2 ) );
};

export const createPlayerLevelCard = ( { player, progress, kdr, lastMatch, host } ) => {
  const percentage = progress?.percentage ?? null;
  const percentageLabel = percentage === null ? '—' : `${Math.round( percentage )}%`;
  const card = $( '<div>' ).attr( 'id', 'gcb-bar-level' ).addClass( 'gcb-level-card' )
    .attr( 'aria-label', 'Progresso do jogador' );
  const avatar = $( '<div>' ).addClass( 'gcb-level-avatar' ).append( createRing( percentage ) );
  if ( player?.id ) {
    const avatarUrl = `https://static.gamersclub.com.br/players/avatar/${encodeURIComponent( player.id )}/` +
      `${encodeURIComponent( player.id )}_full.jpg`;
    avatar.prepend( $( '<img>' ).attr( { src: avatarUrl, alt: '', loading: 'lazy' } )
      .on( 'error', function () { $( this ).remove(); } ) );
  }

  const levelText = progress ? `LV. ${progress.level}` : 'LV. —';
  const nextLevelText = progress?.nextLevel ? `LV. ${progress.nextLevel}` : 'LV. MAX';
  const levels = $( '<div>' ).addClass( 'gcb-level-levels' )
    .append( $( '<span>' ).addClass( 'gcb-level-current' ).text( levelText ) );
  if ( progress ) {
    levels.append( $( '<span>' ).addClass( 'gcb-level-chevron' ).attr( 'aria-hidden', 'true' ).text( '›' ),
      $( '<span>' ).addClass( 'gcb-level-next' ).text( nextLevelText ) );
  }
  const heading = $( '<div>' ).addClass( 'gcb-level-heading' ).append( levels );
  if ( progress ) {
    heading.append( $( '<div>' ).addClass( 'gcb-level-indicators' ).append(
      createDetail( 'Cair', progress.pointsToDrop, 'gcb-level-loss', null, 'down' ),
      createDetail( 'Subir', progress.nextLevel === null ? '—' : `+${Math.max( 0, progress.pointsToRise )}`,
        'gcb-level-gain', null, 'up' )
    ) );
  }

  const track = $( '<div>' ).addClass( 'gcb-level-track' ).attr( {
    role: 'progressbar',
    'aria-label': 'Progresso para o próximo nível',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuetext': percentage === null ? 'Indisponível' : percentageLabel
  } );
  if ( percentage !== null ) { track.attr( 'aria-valuenow', percentage.toFixed( 2 ) ); }
  track.append( $( '<div>' ).addClass( 'gcb-level-fill' ).css( '--gcb-level-progress', `${percentage ?? 0}%` ) );
  const progressRow = $( '<div>' ).addClass( 'gcb-level-progress' ).append(
    track, $( '<span>' ).addClass( 'gcb-level-percent' ).text( percentageLabel )
  );

  const details = $( '<div>' ).addClass( 'gcb-level-details' );
  if ( lastMatch ) {
    const points = lastMatch.ratingDiff > 0 ? `+${lastMatch.ratingDiff}` : String( lastMatch.ratingDiff );
    details.append( createDetail( 'Última', points, lastMatch.ratingDiff < 0 ? 'gcb-level-loss' : 'gcb-level-gain',
      `https://${host}/lobby/partida/${encodeURIComponent( lastMatch.id )}` ) );
  }
  if ( progress ) {
    const maxLabel = progress.nextLevel === null ? '∞' : progress.max;
    details.append(
      createDetail( 'Rating', progress.rating ),
      createDetail( '', `${progress.min} - ${maxLabel}`, 'gcb-level-range' )
        .attr( { title: 'Faixa de rating', role: 'img', 'aria-label': `Faixa de rating: ${progress.min} a ${maxLabel}` } )
    );
  }

  const info = $( '<div>' ).addClass( 'gcb-level-info' ).append(
    $( '<div>' ).addClass( 'gcb-level-name' ).text( player?.nick || 'Jogador indisponível' ),
    heading, progressRow, details
  );
  const kdrInfo = $( '<div>' ).addClass( 'gcb-level-kdr' ).attr( {
    title: '[GC Booster]: KDR médio',
    'aria-live': 'polite'
  } ).append(
    $( '<span>' ).addClass( 'gcb-level-kdr-label' ).text( 'KDR' ),
    $( '<span>' ).addClass( 'gcb-level-kdr-value' ).text( kdr === null ? '—' : kdr.toFixed( 2 ) )
  );
  return card.append( avatar, info, kdrInfo );
};

export const adicionarBarraLevel = async () => {
  const host = window.location.hostname;
  const { plID: playerId } = getUserInfo();
  if ( !playerId || $( '#gcb-bar-level' ).length ) { return; }

  // As duas respostas são independentes; uma falha não precisa esconder os dados da outra.
  const [ initResult, cardResult ] = await Promise.allSettled( [
    fetchJson( `https://${host}/api/box/init/${encodeURIComponent( playerId )}`, headers ),
    fetchJson( `https://${host}/api/player-card/${encodeURIComponent( playerId )}`, { Accept: 'application/json' } )
  ] );
  if ( initResult.status === 'rejected' ) {
    console.warn( '[GC Booster] Não foi possível consultar o progresso do jogador:', initResult.reason );
  }
  if ( cardResult.status === 'rejected' ) {
    console.warn( '[GC Booster] Não foi possível consultar o KDR do jogador:', cardResult.reason );
  }

  const initData = initResult.status === 'fulfilled' ? initResult.value : null;
  const cardData = cardResult.status === 'fulfilled' ? cardResult.value : null;
  const player = initData?.playerInfo;
  const progress = getLevelProgress( player?.level, player?.rating, levelRatingXP );
  const kdr = getKdr( cardData );
  if ( initResult.status === 'fulfilled' && !progress ) {
    console.warn( '[GC Booster] O nível ou rating do jogador está indisponível ou é inválido.' );
  }
  let card = $( '#gcb-bar-level' );
  if ( !$( '#gcb-bar-level' ).length ) {
    card = createPlayerLevelCard( {
      player, progress, kdr, lastMatch: getLastMatch( initData?.lastMatches ), host
    } );
    $( 'body' ).prepend( card );
  }

  if ( kdr === null ) {
    // O histórico fornece o KDR do mês, que não é necessariamente o KDR médio.
    try {
      const history = await fetchJson( `https://${host}/api/box/history/${encodeURIComponent( playerId )}`, headers );
      const monthlyKdr = getMonthlyStats( history ).kdr;
      if ( monthlyKdr === null ) {
        console.warn( '[GC Booster] O KDR do jogador está indisponível no cartão e no histórico.' );
      } else {
        updateKdr( card, monthlyKdr, true );
      }
    } catch ( error ) {
      console.warn( '[GC Booster] Não foi possível consultar o KDR no histórico:', error );
    }
  }
};
