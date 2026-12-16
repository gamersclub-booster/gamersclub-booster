import { decodeGcSocketEvent } from './gc-socket-events.mjs';

class GCSocketDecoder {
  constructor( { onMessage = null, debug = false } = {} ) {
    this.onMessage = onMessage;
    this.debug = debug;
    this._monitored = new WeakSet();
  }

  attach( socket ) {
    if ( this._monitored.has( socket ) ) { return; }
    this._monitored.add( socket );
    socket.addEventListener( 'message', event => {
      if ( event.data instanceof ArrayBuffer ) {
        this.processFrame( event.data, socket.url );
      } else if ( event.data instanceof Blob ) {
        event.data.arrayBuffer()
          .then( buffer => this.processFrame( buffer, socket.url ) )
          .catch( error => console.warn( '[GCSocketDecoder] Falha ao ler mensagem WebSocket:', error ) );
      }
    } );
  }

  decode( buffer, url = '' ) {
    try {
      if ( !buffer.byteLength ) { return null; }
      return decodeGcSocketEvent( buffer );
    } catch ( error ) {
      if ( this.debug || ( typeof window !== 'undefined' && window.__GC_DEBUG__ ) ) {
        console.debug( `[GCSocketDecoder] Pacote não reconhecido (${url}):`, error );
      }
      return null;
    }
  }

  processFrame( buffer, url = '' ) {
    const result = this.decode( buffer, url );
    if ( result && typeof this.onMessage === 'function' ) { this.onMessage( result, url ); }
  }
}

export { GCSocketDecoder };

if ( typeof window !== 'undefined' ) {
  window.GCSocketDecoder = GCSocketDecoder;
}
