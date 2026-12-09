import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getKdr, getLastMatch, getLevelProgress } from '../src/lib/levelProgress.mjs';

const thresholds = [ 1000, 1100, 1200, 1300 ];

test( 'calcula o progresso e os pontos entre níveis', () => {
  assert.deepEqual( getLevelProgress( '2', '1150', thresholds ), {
    level: 2, rating: 1150, min: 1100, max: 1200, nextLevel: 3,
    percentage: 50, pointsToDrop: -50, pointsToRise: 50
  } );
  assert.equal( getLevelProgress( 1, 900, thresholds ).percentage, 0 );
  assert.equal( getLevelProgress( 1, 1150, thresholds ).percentage, 100 );
} );

test( 'trata nível máximo e valores inválidos sem gerar NaN', () => {
  const maxLevel = getLevelProgress( 3, 1400, thresholds );
  assert.equal( maxLevel.nextLevel, null );
  assert.equal( maxLevel.percentage, 100 );
  assert.equal( getLevelProgress( 0, 1000, thresholds ), null );
  assert.equal( getLevelProgress( 4, 1000, thresholds ), null );
  assert.equal( getLevelProgress( 1, '', thresholds ), null );
  assert.equal( getLevelProgress( 1, 'NaN', thresholds ), null );
  assert.equal( getLevelProgress( 1, 1000, [ 1000, 1000 ] ), null );
} );

test( 'preserva o KDR zero e rejeita dados indisponíveis', () => {
  assert.equal( getKdr( { stats: [ { stat: 'KDR', value: '1,87' } ] } ), 1.87 );
  assert.equal( getKdr( { stats: [ { stat: 'KDR', value: 0 } ], kdr: 2 } ), 0 );
  assert.equal( getKdr( { stats: [ { stat: 'KDR', value: '' } ], kdr: '1.23' } ), 1.23 );
  assert.equal( getKdr( { kdr: 0 } ), 0 );
  assert.equal( getKdr( { stats: [ { stat: 'KDR', value: '-1' } ] } ), null );
  assert.equal( getKdr( { stats: [ { stat: 'KDR', value: '' } ] } ), null );
  assert.equal( getKdr( null ), null );
} );

test( 'usa a última partida apenas quando há ID e variação de rating', () => {
  assert.deepEqual( getLastMatch( [ { id: 1, ratingDiff: 3 }, { id: 2, ratingDiff: '-10' } ] ),
    { id: '2', ratingDiff: -10 } );
  assert.deepEqual( getLastMatch( [ { id: 3, ratingDiff: 0 } ] ), { id: '3', ratingDiff: 0 } );
  assert.deepEqual( getLastMatch( [ { id: 4, ratingDiff: '+5' } ] ), { id: '4', ratingDiff: 5 } );
  assert.equal( getLastMatch( [] ), null );
  assert.equal( getLastMatch( [ { id: 1 } ] ), null );
  assert.equal( getLastMatch( [ { ratingDiff: 1 } ] ), null );
} );
