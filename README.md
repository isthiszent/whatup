# WhatUp

Text **Zent's iFruit**, a real Samsung Galaxy J3 rebuilt to look and work like the phone in GTA VI.

Open it on your phone: **https://albertoflj.github.io/whatup/**, sign in with Google, set your name and picture, and send a message. On an iPhone, Share → Add to Home Screen makes it an app.

- The phone answers with GTA-style reply options written by Claude Haiku.
- Your name, profile picture and messages appear on the phone and may appear in a YouTube video. Don't send anything private.
- Built on Firebase (Google sign-in + Firestore). The web config in `app.js` is public by design; `firestore.rules` decides who can read and write what.
- Limits: 500 characters a message, one message every 5 seconds.

Not affiliated with Rockstar Games.
