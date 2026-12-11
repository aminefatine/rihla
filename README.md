# Rihla · رحلة

An original online city-trading board game for friends. Roll the dice, buy cities from Youssoufia to Paris, Cairo, Rio and New York, build riads and palaces, bargain at the souk, host the Moussem and trade.

**Play:** open the site, write your name, press *Create a room*, and send the invite link to your friends. Everyone plays from their own phone or laptop.

How it works: the room creator's browser runs the game (keep that tab open). Other players connect directly to it over WebRTC using the free PeerJS signaling service. No server, no accounts.

Files: `index.html`, `style.css`, `app.js` (screens + networking), `engine.js` (rules), `peerjs.min.js` (PeerJS 1.5.5, MIT).
