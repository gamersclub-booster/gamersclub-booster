import mapping from './gc-websocket-events.cjs';

const { protobuf } = mapping;
const roomEvents = new Set( [ 'lobbyCreate', 'lobbyUpdate', 'lobbyPrivateUpdate' ] );
const memberEvents = new Set( [ 'lobbyMemberJoin', 'lobbyMemberLeft', 'lobbyMemberKicked' ] );
const removeEvents = new Set( [ 'lobbyExpire', 'lobbyRemove' ] );

function normalizePlayer( member ) {
  const player = {};
  const fields = {
    id: 'id',
    nick: 'name',
    steamId64: 'steam_id',
    avatar: 'avatar',
    country: 'country',
    level: 'level',
    kdr: 'kdr',
    isPrime: 'isPrime',
    isVerified: 'isVerified',
    isOfficial: 'isOfficial',
    isPro: 'isPro',
    isPremium: 'isPremium',
    isPlus: 'isPlus',
    medalhaId: 'medalha_id',
    medalhaName: 'medalha_name',
    playerFrame: 'playerFrame',
    matchmakingLevel: 'matchmakingLevel',
    currentSeasonPosition: 'currentSeasonPosition',
    firepower: 'firepower',
    teamwork: 'teamwork'
  };
  for ( const [ source, target ] of Object.entries( fields ) ) {
    if ( Object.hasOwn( member, source ) ) { player[target] = member[source]; }
  }
  if ( player.id !== undefined ) { player.id = String( player.id ); }
  for ( const key of [ 'level', 'kdr' ] ) {
    if ( key in player && ( !Number.isFinite( player[key] ) || player[key] < 0 ) ) { delete player[key]; }
  }
  return player;
}

export function decodeGcSocketEvent( buffer ) {
  const decoded = protobuf.Event.decode( new Uint8Array( buffer ) );
  const message = protobuf.Event.toObject( decoded, { longs: String, oneofs: true } );
  const event = message.event;
  if ( !roomEvents.has( event ) && !memberEvents.has( event ) && !removeEvents.has( event ) ) { return null; }

  const data = message[event];
  const roomId = roomEvents.has( event ) ? data.id : data.lobbyid;
  if ( !roomId || roomId === '0' ) { return null; }

  if ( removeEvents.has( event ) ) {
    return { event, room_id: String( roomId ), removeRoom: true };
  }

  const players = ( data.members || [] ).map( normalizePlayer );
  const result = {
    event,
    room_id: String( roomId ),
    players,
    isSnapshot: roomEvents.has( event ) && ( event === 'lobbyCreate' || players.length > 0 )
  };

  if ( roomEvents.has( event ) ) {
    for ( const key of [ 'game', 'preVetoedMaps', 'hasPassword', 'minLevelToJoin', 'maxLevelToJoin', 'level' ] ) {
      if ( Object.hasOwn( data, key ) ) { result[key] = data[key]; }
    }
    if ( Object.hasOwn( data, 'adminid' ) ) { result.admin_id = String( data.adminid ); }
  } else if ( event === 'lobbyMemberJoin' && players.length === 0 ) {
    if ( data.playerid || data.nick ) {
      players.push( normalizePlayer( { ...( data.playerid && { id: data.playerid } ), ...( data.nick && { nick: data.nick } ) } ) );
    }
  } else if ( event === 'lobbyMemberLeft' || event === 'lobbyMemberKicked' ) {
    if ( data.playerid && data.playerid !== '0' ) {
      result.removedPlayer = { id: String( data.playerid ) };
    } else if ( data.nick ) {
      result.removedPlayer = { name: data.nick };
    }
  }

  return result;
}
