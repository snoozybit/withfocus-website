/* pip-look.js: how Pip LOOKS, seen from above. Frames are cut from the Flow sheets
   (focus/docs/brand/mascot/pip-topdown-walk.png and pip-topdown-poses.png) by tools/pip-cut.py.
   Swap the sprite or this file to change the artwork; pip.js (how Pip moves) does not change.

   Contract: window.FocusPipLook = {
     src      one horizontal sprite sheet, square frames, Pip facing up (head to the top), body centre in the middle
     size     frame size on screen, in px (the sheet is drawn at 2x)
     count    number of frames in the sheet
     frames   which frame is which: walk (a list, played in order), idle, twitch, card, dot, stamp, wave, asleep
     carry    where a carried card or dot sits while walking, in px from the centre, facing up
     stride   px travelled per walk frame
   } */
window.FocusPipLook = {
  src: '/assets/pip/pip-sprite.webp',
  size: 56, count: 15,
  frames: { walk: [0, 1, 2, 3, 4, 5, 6, 7], idle: 8, twitch: 9, card: 10, dot: 11, stamp: 12, wave: 13, asleep: 14 },
  carry: [0, 3],
  stride: 3.2,
};
