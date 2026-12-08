export function parseCount( value ) {
  if ( typeof value !== 'string' && typeof value !== 'number' ) { return null; }
  const text = String( value ).trim();
  if ( !/^(?:\d+|\d{1,3}(?:[.,\s]\d{3})+)$/.test( text ) ) { return null; }
  const number = Number( text.replace( /[.,\s]/g, '' ) );
  return Number.isSafeInteger( number ) ? number : null;
}

export function parseRatio( value ) {
  if ( typeof value !== 'string' && typeof value !== 'number' ) { return null; }
  const text = String( value ).trim();
  if ( !/^\d+(?:[.,]\d+)?$/.test( text ) ) { return null; }
  const number = Number( text.replace( ',', '.' ) );
  return Number.isFinite( number ) ? number : null;
}

export function sumCounts( values ) {
  if ( values.length === 0 ) { return null; }
  let total = 0;
  for ( const value of values ) {
    const count = parseCount( value );
    if ( count === null || !Number.isSafeInteger( total + count ) ) { return null; }
    total += count;
  }
  return total;
}

export function getMonthlyStats( json ) {
  const stats = Array.isArray( json?.stat ) ? json.stat : [];
  const kills = parseCount( stats[2]?.value );
  const deaths = parseCount( stats[3]?.value );
  return {
    kills,
    deaths,
    difference: kills === null || deaths === null ? null : kills - deaths,
    kdr: parseRatio( stats[0]?.value )
  };
}

export function getWinRate( wins, losses ) {
  if ( wins === null || losses === null || wins + losses === 0 ) { return null; }
  return ( ( wins / ( wins + losses ) ) * 100 ).toFixed( 2 );
}
