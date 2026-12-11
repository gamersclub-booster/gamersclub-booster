const OPTION = 'autoConcordarTermosRanked';
const CLICK_DELAY = 1000;

const scheduleClick = ( button, action ) => {
  if ( button.dataset.gcBoosterActionScheduled ) { return; }

  button.dataset.gcBoosterActionScheduled = action;
  setTimeout( () => {
    chrome.storage.sync.get( [ OPTION ], result => {
      if ( !result[OPTION] ) {
        delete button.dataset.gcBoosterActionScheduled;
        return;
      }

      if ( button.isConnected && !button.disabled ) {
        button.click();
      }

      setTimeout( autoConcordarTermosRanked, CLICK_DELAY );
    } );
  }, CLICK_DELAY );
};

export const autoConcordarTermosRanked = () => {
  chrome.storage.sync.get( [ OPTION ], result => {
    if ( !result[OPTION] || !location.pathname.startsWith( '/ranked' ) ) { return; }

    const termsButton = document.querySelector(
      '.CompetitiveCommitmentModal button.WasdButton--primary, .RankedRules__button'
    );
    if ( termsButton ) {
      scheduleClick( termsButton, 'accept-terms' );
      return;
    }

    const searchButton = [ ...document.querySelectorAll( 'button' ) ]
      .find( button => button.innerText.trim().includes( 'BUSCAR PARTIDA' ) );
    if ( searchButton && !searchButton.disabled ) {
      scheduleClick( searchButton, 'start-ranked-search' );
    }
  } );
};
