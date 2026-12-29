/* pip-look.js: how Pip LOOKS. Frames are cut from the Flow sheets (focus/docs/brand/mascot/pip-cute-walk-4dir.png
   and pip-cute-idle-v2.png) by tools/pip-cut.py. Swap the sprite or this file to change the artwork;
   pip.js (how Pip moves) does not change.

   Contract: window.FocusPipLook = {
     src        one horizontal sprite sheet of square frames, drawn at 2x
     size       frame size on screen, in px;  count: frames in the sheet
     feet       where Pip stands inside a frame, in px
     walk       walk cycles by direction: up (away from the reader), down (towards), side
     sideFaces  1 if the side walk faces right (pip.js mirrors it for the other way)
     poseFaces  1 if the poses face right, -1 if left
     poses      frame of each pose: idle, blink, wave, curious, yawn, cleaning, sip, joy, peek, hop, hug, asleep
     moments    the random moments when Pip has stopped: [pose, weight, how long in ms]
     stride     px travelled per walk frame
   } */
window.FocusPipLook = {
  src: '/assets/pip/pip-sprite.webp',
  size: 56, count: 24, feet: [28, 50],
  walk: { up: [0, 1, 2, 3], down: [4, 5, 6, 7], side: [8, 9, 10, 11] },
  sideFaces: 1, poseFaces: -1,
  poses: { idle: 12, blink: 13, wave: 14, curious: 15, yawn: 16, cleaning: 17, sip: 18, joy: 19, peek: 20, hop: 21, hug: 22, asleep: 23 },
  moments: [['blink', 5, 260], ['idle', 4, 2400], ['curious', 2, 1900], ['cleaning', 1.2, 2100], ['yawn', 1, 1800],
            ['sip', 1, 2300], ['joy', .8, 1600], ['wave', .8, 1500], ['hop', .8, 700]],
  peekDepth: 12.5,   // px Pip sinks so the peek frame's own card hides behind a real card edge
  stride: 7,
};
