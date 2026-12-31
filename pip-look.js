/* pip-look.js: how Peep LOOKS. Frames are cut from the Flow sheets (focus/docs/brand/mascot/pip-cute-walk-4dir.png
   and pip-cute-idle-v2.png) by tools/pip-cut.py. Swap the sprite or this file to change the artwork;
   pip.js (how Peep moves) does not change.

   Contract: window.FocusPipLook = {
     src        one horizontal sprite sheet of square frames, drawn at 2x
     size       frame size on screen, in px;  count: frames in the sheet
     feet       where Peep stands inside a frame, in px
     walk       walk cycles by direction: up (away from the reader), down (towards), side
     sideFaces  1 if the side walk faces right (pip.js mirrors it for the other way)
     poseFaces  1 if the poses face right, -1 if left
     poses      frame of each pose: idle, blink, wave, curious, yawn, cleaning, sip, joy, peek, hop, hug, asleep
     moments    the random moments when Peep has stopped: [pose, weight, how long in ms]
     fps        walk frames per second (calm, not tied to speed)
     peekDepth  px Peep sinks behind a card edge to peek
   } */
window.FocusPipLook = {
  src: '/assets/pip/pip-sprite.webp',
  size: 44, count: 21, feet: [22, 39.5],
  walk: { up: [0, 1, 2, 3], down: [4, 5], side: [6, 7, 8] },
  sideFaces: 1, poseFaces: -1,
  poses: { idle: 9, blink: 10, wave: 11, curious: 12, yawn: 13, cleaning: 14, sip: 15, joy: 16, peek: 17, hop: 18, hug: 19, asleep: 20 },
  moments: [['blink', 5, 260], ['idle', 4, 2400], ['curious', 2, 1900], ['cleaning', 1.2, 2100], ['yawn', 1, 1800],
            ['sip', 1, 2300], ['joy', .8, 1600], ['wave', .8, 1500], ['hop', .8, 700]],
  peekDepth: 10,     // px Peep sinks so the peek frame's own card hides behind a real card edge
  fps: 7,            // walk cycle speed, frames per second, whatever the walking speed
};
