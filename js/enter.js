// The way into a game: a short terminal hack, then the game opens. Any key, click or tap skips it.
const GAMES = {
  'mirror-match': {
    accent: '#ff5a60', run: 'breach --target mirror-match',
    lines: ['tracing mirror node ......... found', 'two signals, one signature', 'firewall: REFLECTION, 3 layers'],
    bypass: 'flip --reflection --hold', done: 'Reflection broken. Your opponent is waiting.',
  },
  arcade: {
    accent: '#8fd8ff', run: 'breach --target shell-arcade',
    lines: ['scanning five systems ....... up', 'widow threads in every one', 'firewall: WEB, 5 strands'],
    bypass: 'cut --strands all --quiet', done: 'Strands cut. Five systems open.',
  },
  'bridge-shooter': {
    accent: '#5fe3e6', run: 'breach --target rat-nexus/bridge',
    lines: ['routing through bridge relay . ok', 'Shadow RATs on the road: many', 'firewall: HOURGLASS, armed'],
    bypass: 'jam --hourglass --from wrist', done: 'Hourglass jammed. Bridge gate open.',
  },
};
const HEX = '0123456789ABCDEF', KEY = 24;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let box, run = 0;

function build() {
  box = document.createElement('dialog');
  box.id = 'enter';
  box.innerHTML = `<img class="shot" alt=""><div class="term"><div class="sign" aria-hidden="true">${'<img src="images/symbol.webp" alt="">'.repeat(3)}</div><pre aria-hidden="true"></pre><p class="key" aria-hidden="true"></p>
    <div class="track" aria-hidden="true"><i></i></div><p class="state" role="status"></p>
    <p class="go"><a class="play haunt"></a><button type="button" class="skip haunt-link">Skip</button></p></div>`;
  document.body.append(box);
}

function play(id, link) {
  if (!box) build();
  const g = GAMES[id], turn = ++run, $ = s => box.querySelector(s), log = $('pre'), key = $('.key'), go = $('.go a');
  const here = link.origin === location.origin;   // on the site a game opens by itself; elsewhere it needs one more click
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const live = () => turn === run && box.open;
  const prog = p => { $('i').style.width = p + '%'; $('.sign').style.setProperty('--p', p); };
  let over = false;
  box.style.setProperty('--accent', document.documentElement.dataset.look ? 'var(--go)' : g.accent);   // a theme other than the main one brings its own colour
  box.className = ''; log.textContent = ''; key.textContent = ''; prog(0);
  $('.state').textContent = 'Breaking in'; $('.shot').src = link.closest('section').querySelector('img').src;
  box.setAttribute('aria-label', 'Opening ' + link.closest('section').querySelector('h2').textContent);
  go.href = link.href; go.target = link.target; go.rel = link.rel; go.textContent = link.textContent; go.hidden = true;
  $('.skip').hidden = false;
  box.showModal();

  const open = () => { if (!live() || over) return; over = true; if (here) location.href = link.href; else granted(); };
  const granted = () => {
    box.className = 'open'; $('.state').textContent = g.done; prog(100);
    if (!here) { $('.skip').hidden = true; go.hidden = false; go.focus(); }
  };
  const type = async text => { for (const c of text) { if (!live() || over) return; log.textContent += c; await wait(16); } log.textContent += '\n'; };
  box.onkeydown = e => { if (e.key === 'Escape' || over || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return; e.preventDefault(); open(); };
  box.onclick = e => { if (over && !here) { if (e.target === box) box.close(); return; } if (!e.target.closest('a')) open(); };

  (async () => {
    await wait(200); await type('talon@ded-hack:~$ ' + g.run);
    for (const l of g.lines) { await wait(170); if (!live() || over) return; log.textContent += l + '\n'; }
    await wait(180); await type('talon@ded-hack:~$ ' + g.bypass);
    for (let n = 0; n <= KEY * 2; n++) {
      if (!live() || over) return;
      const set = n >> 1;
      key.innerHTML = Array.from({ length: KEY }, (_, i) => `<b${i < set ? ' class="set"' : ''}>${HEX[i < set ? (i * 7 + id.length) % 16 : Math.random() * 16 | 0]}</b>`).join('');
      prog(set / KEY * 100);
      await wait(26);
    }
    if (!live() || over) return;
    granted(); await wait(here ? 850 : 0); open();
  })();
}

document.addEventListener('click', e => {
  const link = e.target.closest?.('section .play');
  const id = link?.closest('section').id;
  if (!GAMES[id] || calm.matches || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); play(id, link);
});
// Coming back with the Back button: the page returns as it was left, so close the terminal.
addEventListener('pageshow', () => { run++; box?.close(); });
