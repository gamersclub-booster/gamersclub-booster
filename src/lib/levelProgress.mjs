const asNumber = value => {
  if ( typeof value !== 'number' && typeof value !== 'string' ) { return null; }
  const text = String( value ).trim();
  if ( !/^[+-]?\d+(?:[.,]\d+)?$/.test( text ) ) { return null; }
  const number = Number( text.replace( ',', '.' ) );
  return Number.isFinite( number ) ? number : null;
};

export function getLevelProgress( levelValue, ratingValue, thresholds ) {
  const level = asNumber( levelValue );
  const rating = asNumber( ratingValue );
  if ( !Number.isInteger( level ) || level < 1 || level >= thresholds.length || rating === null || rating < 0 ) {
    return null;
  }

  const min = thresholds[level - 1];
  const max = thresholds[level];
  if ( !Number.isFinite( min ) || !Number.isFinite( max ) || max <= min ) { return null; }

  return {
    level,
    rating,
    min,
    max,
    nextLevel: level < thresholds.length - 1 ? level + 1 : null,
    percentage: Math.max( 0, Math.min( 100, ( ( rating - min ) / ( max - min ) ) * 100 ) ),
    pointsToDrop: min - rating,
    pointsToRise: max - rating
  };
}

export function getKdr( playerCard ) {
  const stats = Array.isArray( playerCard?.stats ) ? playerCard.stats : [];
  const candidates = [ stats.find( stat => stat?.stat === 'KDR' )?.value, playerCard?.kdr ];
  for ( const candidate of candidates ) {
    const value = asNumber( candidate );
    if ( value !== null && value >= 0 ) { return value; }
  }
  return null;
}

export function getLastMatch( matches ) {
  if ( !Array.isArray( matches ) || matches.length === 0 ) { return null; }
  const match = matches[matches.length - 1];
  const ratingDiff = asNumber( match?.ratingDiff );
  if ( match?.id === undefined || match?.id === null || String( match.id ).trim() === '' || ratingDiff === null ) {
    return null;
  }
  return { id: String( match.id ), ratingDiff };
}
