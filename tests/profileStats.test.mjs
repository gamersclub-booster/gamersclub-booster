import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getMonthlyStats, getWinRate, parseCount, sumCounts } from '../src/lib/profileStats.mjs';

test( 'soma contagens formatadas sem incluir valores inválidos', () => {
  assert.equal( sumCounts( [ '1.234', '2 000', 0 ] ), 3234 );
  assert.equal( parseCount( '1,234' ), 1234 );
  assert.equal( sumCounts( [ '10', 'indisponível' ] ), null );
  assert.equal( sumCounts( [] ), null );
  assert.equal( parseCount( null ), null );
  assert.equal( parseCount( '12.3' ), null );
} );

test( 'calcula a taxa de vitória apenas com resultados disponíveis', () => {
  assert.equal( getWinRate( 3, 1 ), '75.00' );
  assert.equal( getWinRate( 0, 3 ), '0.00' );
  assert.equal( getWinRate( 0, 0 ), null );
  assert.equal( getWinRate( null, 1 ), null );
} );

test( 'interpreta as estatísticas mensais e preserva zeros', () => {
  assert.deepEqual( getMonthlyStats( {
    stat: [ { value: '1,25' }, {}, { value: '1.234' }, { value: 1000 } ]
  } ), { kills: 1234, deaths: 1000, difference: 234, kdr: 1.25 } );
  assert.deepEqual( getMonthlyStats( {
    stat: [ { value: 0 }, {}, { value: 0 }, { value: 0 } ]
  } ), { kills: 0, deaths: 0, difference: 0, kdr: 0 } );
} );

test( 'não inventa estatísticas ausentes ou inválidas', () => {
  assert.deepEqual( getMonthlyStats( { stat: [ { value: 'NaN' }, {}, { value: '10' } ] } ),
    { kills: 10, deaths: null, difference: null, kdr: null } );
  assert.deepEqual( getMonthlyStats( null ),
    { kills: null, deaths: null, difference: null, kdr: null } );
} );
