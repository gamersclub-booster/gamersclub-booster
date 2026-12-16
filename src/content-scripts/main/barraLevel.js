import { headers, levelRatingXP } from '../../lib/constants';
import { getUserInfo } from '../../lib/dom';
import { getKdr, getLastMatch, getLevelProgress } from '../../lib/levelProgress.mjs';
import { getMonthlyStats } from '../../lib/profileStats.mjs';

const REQUEST_TIMEOUT_MS = 8000;
const COLLAPSED_STORAGE_KEY = 'gcb-level-bar-collapsed';

const fetchJson = async ( url, requestHeaders ) => {
  const response = await fetch( url, { headers: requestHeaders, signal: AbortSignal.timeout( REQUEST_TIMEOUT_MS ) } );
  if ( !response.ok ) { throw new Error( `HTTP ${response.status}` ); }
  return response.json();
};

const clampLevel = level => Math.min( 21, Math.max( 0, Math.trunc( Number( level ) ) || 0 ) );
const formatKdr = kdr => ( kdr === null ? '—' : kdr.toFixed( 2 ) );
const svgElement = ( tag, attributes = {} ) => {
  const element = document.createElementNS( 'http://www.w3.org/2000/svg', tag );
  for ( const [ name, value ] of Object.entries( attributes ) ) { element.setAttribute( name, String( value ) ); }
  return element;
};

const assetUrl = path => chrome.runtime.getURL( `/images/level-bar/${path}` );

// Usa o markup nativo da GC; as classes new-badge-level-N já trazem a estilização.
const createLevelBadge = level => {
  const value = clampLevel( level );
  return $( '<span>' ).addClass( `new-badge-level new-badge-level-${value}` )
    .append( $( '<span>' ).addClass( 'badge-level-value' ).text( value ) );
};

// Cores principais das badges de level da GC (0 a 21).
const levelColors = [
  '#58597a', '#643284', '#5c2d84', '#532883', '#492381', '#402686', '#2d3a8a', '#2967b0', '#2967b0',
  '#2a7bc2', '#2a8acc', '#3e9cb7', '#53a18b', '#68a761', '#7cac35', '#91b20a', '#bdb700', '#f0bc00',
  '#f89a06', '#f46e12', '#ff0022', '#ff0022'
];
const maxLevelGradient = 'gcb-level-ring-max';

const getLevelColor = level => levelColors[clampLevel( level )];

const createRing = ( percentage, level ) => {
  const svg = svgElement( 'svg', { viewBox: '0 0 120 120', class: 'gcb-level-ring', 'aria-hidden': 'true' } );
  const circumference = 2 * Math.PI * 56;
  const isMaxLevel = Number( level ) >= 21;

  if ( isMaxLevel ) {
    const gradient = svgElement( 'linearGradient', { id: maxLevelGradient, x1: 1, y1: 0, x2: 0, y2: 1 } );
    for ( const [ offset, color ] of [ [ 0, '#ff00c0' ], [ .266, '#ff0022' ], [ .628, '#fbb800' ], [ 1, '#009fe3' ] ] ) {
      gradient.appendChild( svgElement( 'stop', { offset, 'stop-color': color } ) );
    }
    const defs = svgElement( 'defs' );
    defs.appendChild( gradient );
    svg.appendChild( defs );
  }

  for ( const className of [ 'gcb-level-ring-track', 'gcb-level-ring-fill' ] ) {
    const circle = svgElement( 'circle', { cx: 60, cy: 60, r: 56, class: className } );
    if ( className === 'gcb-level-ring-fill' ) {
      if ( isMaxLevel ) { circle.style.stroke = `url(#${maxLevelGradient})`; }
      circle.style.strokeDasharray = String( circumference );
      circle.style.strokeDashoffset = String( circumference * ( 1 - ( ( percentage ?? 0 ) / 100 ) ) );
    }
    svg.appendChild( circle );
  }
  return svg;
};

const createDetail = ( label, value, className = '', link = null, direction = null, icon = null ) => {
  const detail = $( link ? '<a>' : '<span>' ).addClass( `gcb-level-detail ${className}` );
  if ( link ) {
    detail.attr( { href: link, title: '[GC Booster]: Abrir última partida' } );
  }
  if ( direction ) {
    detail.attr( { title: `${label} de nível`, role: 'img', 'aria-label': `${label} de nível: ${value}` } );
    detail.append( $( '<span>' ).addClass( `gcb-level-detail-icon gcb-icon-arrow-${direction}` ).attr( 'aria-hidden', 'true' ) );
  } else {
    if ( icon ) {
      detail.append( $( '<span>' ).addClass( `gcb-level-detail-icon gcb-icon-${icon}` ).attr( 'aria-hidden', 'true' ) );
    }
    if ( label ) {
      detail.append( $( '<span>' ).addClass( 'gcb-level-detail-label' ).text( label ) );
    }
  }
  return detail.append( $( '<span>' ).addClass( 'gcb-level-detail-value' ).text( value ) );
};

const updateKdr = ( card, kdr, monthly = false ) => {
  const info = card.find( '.gcb-level-kdr' );
  info.attr( 'title', monthly ? '[GC Booster]: KDR deste mês' : '[GC Booster]: KDR médio' );
  info.find( '.gcb-level-kdr-label' ).text( monthly ? 'KDR MÊS' : 'KDR' );
  info.find( '.gcb-level-kdr-value' ).text( formatKdr( kdr ) );
  card.find( '.gcb-level-collapsed-kdr' ).text( formatKdr( kdr ) );
};

export const createPlayerLevelCard = ( { player, progress, kdr, lastMatch, host } ) => {
  const percentage = progress?.percentage ?? null;
  const percentageLabel = percentage === null ? '—' : `${Math.round( percentage )}%`;
  const card = $( '<div>' ).attr( 'id', 'gcb-bar-level' ).addClass( 'gcb-level-card' )
    .attr( 'aria-label', 'Progresso do jogador' );
  card.css( '--gcb-level-color', progress ? getLevelColor( progress.level ) : '' );
  card.css( '--gcb-kdr-bg', `url("${assetUrl( 'backgrounds/menu_bg_solo.png' )}")` );
  card.css( '--gcb-level-bg', `url("${assetUrl( 'backgrounds/navy-topographic.svg' )}")` );
  for ( const icon of [ 'arrow-up', 'arrow-down', 'chevron-right', 'rating', 'target', 'clock' ] ) {
    card.css( `--gcb-icon-${icon}`, `url("${assetUrl( `icons/${icon}.svg` )}")` );
  }
  const avatar = $( '<div>' ).addClass( 'gcb-level-avatar' ).append( createRing( percentage, progress?.level ) );
  if ( player?.id ) {
    const avatarUrl = `https://static.gamersclub.com.br/players/avatar/${encodeURIComponent( player.id )}/` +
      `${encodeURIComponent( player.id )}_full.jpg`;
    avatar.prepend( $( '<img>' ).attr( { src: avatarUrl, alt: '', loading: 'lazy' } )
      .on( 'error', function () { $( this ).remove(); } ) );
  }

  if ( progress ) {
    avatar.append( createLevelBadge( progress.level ).addClass( 'gcb-level-avatar-badge' ) );
  }

  const levels = $( '<div>' ).addClass( 'gcb-level-levels' );
  if ( progress ) {
    levels.append( createLevelBadge( progress.level ) );
    if ( progress.nextLevel !== null ) {
      levels.append( $( '<span>' ).addClass( 'gcb-level-chevron' ).attr( 'aria-hidden', 'true' ),
        createLevelBadge( progress.nextLevel ).addClass( 'gcb-level-next' ) );
    }
  } else {
    levels.append( $( '<span>' ).addClass( 'gcb-level-current' ).text( 'LV. —' ) );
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
      `https://${host}/lobby/partida/${encodeURIComponent( lastMatch.id )}`, null, 'clock' ) );
  }
  if ( progress ) {
    const maxLabel = progress.nextLevel === null ? '∞' : progress.max;
    details.append(
      createDetail( 'Rating', progress.rating, 'gcb-level-rating', null, null, 'rating' ),
      createDetail( '', `${progress.min} - ${maxLabel}`, 'gcb-level-range', null, null, 'target' )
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
    $( '<span>' ).addClass( 'gcb-level-kdr-value' ).text( formatKdr( kdr ) )
  );
  const header = $( '<div>' ).addClass( 'gcb-level-header' ).append(
    $( '<img>' ).addClass( 'gcb-level-header-brand' ).attr( { src: assetUrl( 'icons/gc-booter.png' ), alt: 'GC Booster' } ),
    $( '<button>' ).attr( { type: 'button', 'aria-label': 'Recolher barra de level', 'aria-expanded': 'true' } )
      .addClass( 'gcb-level-toggle' ).append( $( '<span>' ).addClass( 'gcb-level-toggle-arrow' ) )
  );
  const body = $( '<div>' ).addClass( 'gcb-level-body' ).append( avatar, info, kdrInfo );
  const toggleButton = header.find( '.gcb-level-toggle' );
  const setCollapsed = collapsed => {
    card.toggleClass( 'gcb-collapsed', collapsed );
    toggleButton.attr( {
      'aria-expanded': String( !collapsed ),
      'aria-label': collapsed ? 'Expandir barra de level' : 'Recolher barra de level'
    } );
    // O conteúdo oculto não deve receber foco nem ser lido por leitores de tela.
    for ( const element of [ header, info, kdrInfo ] ) { element.prop( 'inert', collapsed ); }
    if ( collapsed ) {
      avatar.attr( { role: 'button', tabindex: '0', 'aria-label': 'Expandir barra de level' } );
    } else {
      avatar.removeAttr( 'role tabindex aria-label' );
    }
  };
  try {
    setCollapsed( localStorage.getItem( COLLAPSED_STORAGE_KEY ) === 'true' );
  } catch ( error ) {
    console.warn( '[GC Booster] Não foi possível recuperar o estado da barra de level:', error );
  }
  const toggle = () => {
    const collapsed = !card.hasClass( 'gcb-collapsed' );
    setCollapsed( collapsed );
    try {
      localStorage.setItem( COLLAPSED_STORAGE_KEY, String( collapsed ) );
    } catch ( error ) {
      console.warn( '[GC Booster] Não foi possível salvar o estado da barra de level:', error );
    }
  };
  toggleButton.on( 'click', toggle );
  avatar.on( 'click', () => { if ( card.hasClass( 'gcb-collapsed' ) ) { toggle(); } } );
  avatar.on( 'keydown', event => {
    if ( ( event.key === 'Enter' || event.key === ' ' ) && card.hasClass( 'gcb-collapsed' ) ) {
      event.preventDefault();
      toggle();
    }
  } );
  const collapsedBadge = $( '<span>' ).addClass( 'gcb-level-collapsed-badge' ).append(
    $( '<span>' ).addClass( 'gcb-level-collapsed-kdr' ).text( formatKdr( kdr ) ),
    $( '<span>' ).addClass( 'gcb-level-collapsed-sep' ).text( '|' ),
    $( '<span>' ).text( percentageLabel )
  );
  return card.append( header, body, collapsedBadge );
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
