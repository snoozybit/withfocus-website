/* anty-look.js: how the small ant LOOKS. A plain placeholder until the new character is approved.
   Swap this file to change the artwork; anty.js (how it moves) does not change.

   Contract: set window.FocusAntLook = {
     w, h      box size in px
     ox, oy    the anchor inside the box, in px: the point between the feet, where it stands
     carry     { card: [x, y], dot: [x, y] }: where a carried item sits, in px from the anchor, facing right
     html      markup for one ant, facing right. Sprites or SVG frames both work.
     css       styles for the states anty.js sets on the ant's root element (.anty-ant):
               walk     walking (also: climb, when it walks up or down the page margin)
               sit      resting at a stop
               hop      the stamp job (a short hop)
               wave     a short wave
               blink, twitch, look, lookd   small idle moves (lookd: looks down at the page)
               p-card, p-dot                 carrying a card or a dot
   } */
(() => {
  const O = '#1C2B1E', G = '#6FA585';
  const leg = (n, x1, x2) => `<path class="a-leg a-l${n}" d="M${x1} 21 L${x2} 28.5" style="transform-origin:${x1}px 21px"/>`;
  window.FocusAntLook = {
    w: 40, h: 31, ox: 20, oy: 29.5,
    carry: { card: [15, -9], dot: [15, -7] },
    html: `<svg viewBox="0 0 40 31" width="40" height="31" aria-hidden="true" focusable="false">
<ellipse class="a-shadow" cx="20" cy="29.6" rx="13" ry="1.4" fill="${O}" opacity=".12"/>
<g class="a-bob">
 <g class="a-legs" stroke="${O}" stroke-width="1.6" stroke-linecap="round" fill="none">${leg(1, 16, 12)}${leg(2, 20, 20)}${leg(3, 24, 28)}</g>
 <g stroke="${O}" stroke-width="1.3">
  <ellipse cx="10.5" cy="18" rx="7.5" ry="6" fill="${G}"/>
  <circle cx="20" cy="19.5" r="3.6" fill="${G}"/>
  <g class="a-ants" fill="none" stroke-linecap="round"><path class="a-ant a-antl" d="M27 10 L25 3.5"/><path class="a-ant a-antr" d="M30 10 L33 4"/></g>
  <circle cx="28.5" cy="15.5" r="6.6" fill="${G}"/>
 </g>
 <g class="a-eyes" fill="${O}"><circle cx="29.6" cy="15" r="1.25"/><circle cx="33" cy="15" r="1.25"/></g>
 <path class="a-arm" d="M22 20.5 L29 22.5" stroke="${O}" stroke-width="1.6" stroke-linecap="round" style="transform-origin:22px 20.5px"/>
 <g class="a-card"><rect x="31" y="17" width="9" height="7" rx="1.4" fill="#fff" stroke="${O}" stroke-width="1"/><path d="M33 19.6h5" stroke="#3D7154" stroke-width="1.2" stroke-linecap="round"/></g>
 <circle class="a-dot" cx="35" cy="22" r="2.6" fill="#3D7154" stroke="${O}" stroke-width="1"/>
</g></svg>`,
    css: `
.anty-ant svg{display:block;overflow:visible}
.anty-ant .a-leg,.anty-ant .a-arm{transform-box:view-box}
.anty-ant.walk .a-l1,.anty-ant.walk .a-l3{animation:al-step .5s ease-in-out infinite}
.anty-ant.walk .a-l2{animation:al-step .5s ease-in-out -.25s infinite}
.anty-ant.walk .a-bob{animation:al-bob .25s ease-in-out infinite}
.anty-ant.climb .a-shadow{opacity:0}
.anty-ant .a-ant{transform-box:fill-box;transform-origin:50% 100%}
.anty-ant.twitch .a-antl{animation:al-twitch .7s ease-in-out}
.anty-ant.twitch .a-antr{animation:al-twitch .7s ease-in-out .1s}
.anty-ant .a-eyes{transition:transform .4s ease}
.anty-ant.blink .a-eyes{animation:al-blink .3s ease-in-out;transform-box:fill-box;transform-origin:center}
.anty-ant.look .a-eyes{transform:translateX(-1px)}
.anty-ant.lookd .a-eyes{transform:translate(.6px,1px)}
.anty-ant .a-card,.anty-ant .a-dot{opacity:0;transition:opacity .2s ease}
.anty-ant.p-card .a-card,.anty-ant.p-dot .a-dot{opacity:1}
.anty-ant.sit .a-legs{transform:translateY(3px) scaleY(.5);transform-box:view-box;transform-origin:20px 21px}
.anty-ant.sit .a-bob>g:not(.a-legs),.anty-ant.sit .a-eyes,.anty-ant.sit .a-arm{translate:0 3px}
.anty-ant.hop .a-bob{animation:al-hop .5s ease-out}
.anty-ant.wave .a-arm{animation:al-wave 1.1s ease-in-out}
@keyframes al-step{0%,100%{transform:rotate(16deg)}50%{transform:rotate(-16deg)}}
@keyframes al-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-.8px)}}
@keyframes al-twitch{0%,100%{transform:rotate(0)}40%{transform:rotate(-12deg)}75%{transform:rotate(7deg)}}
@keyframes al-blink{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.1)}}
@keyframes al-hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-6px)}}
@keyframes al-wave{0%,100%{transform:rotate(0)}20%,60%{transform:rotate(-70deg)}40%,80%{transform:rotate(-45deg)}}`,
  };
})();
