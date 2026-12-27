'use strict';
// Settings for whoever hosts the page.
const CONFIG = {
  // The page's own address when it is opened inside Claude, used for the QR code there.
  artifact: '',
  // Optional, for a copy hosted outside Claude: your Firebase database address and web API key, filled in
  // for whoever sets up cloud sync. Leave them empty to paste them in the app instead.
  firebase: '', apiKey: ''
};
