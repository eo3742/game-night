'use strict';
// Tournaments and how things are going lately. All of it is worked out from the saved games, so there is nothing extra to
// save or to go wrong, and fixing an old score fixes these too. No page code here, so it can be tested on its own.
// Everything takes `sums`: the list of finished and ended games made by F7.summary.
if (typeof module !== 'undefined') globalThis.F7 = require('./core.js');
const FUN = (() => {
  const byTime = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
  // ---- tournaments ----
  // Places earn points: [5, 3, 2, 1] is 5 for first, 3 for second and so on. People who tie share the better place.
  function table(cup, sums, P) {
    const games = sums.filter(g => g.cup === cup.id && g.done).sort(byTime), R = new Map();
    const row = s => { if (!R.has(s.key)) R.set(s.key, { key: s.key, name: s.name, guest: s.guest, pts: 0, wins: 0, played: 0, got: {} }); return R.get(s.key); };
    for (const p of cup.players) row(P ? P.who(p) : { key: p.id, name: p.name, guest: !!p.guest });
    // no list of points: 10 for first down to 0 for last, in even steps, and people who tie share
    const fair = !cup.pts?.length, share = g => { const L = placed(g), T = new Map(L.map(s => [s.side ?? s.key, s.rank])), N = T.size; return L.map(s => { const all = [...T.values()], up = all.filter(r => r < s.rank).length, eq = all.filter(r => r === s.rank).length; return { ...s, v: N < 2 ? 0 : Math.round(100 * (N - 1 - up - (eq - 1) / 2) / (N - 1)) / 10 }; }); };
    for (const g of games) for (const s of fair ? share(g) : placed(g)) { const r = row(s), v = fair ? s.v : cup.pts[s.rank - 1] || 0; r.pts += v; r.played++; r.got[g.id] = v; if (g.winners.includes(s.key)) r.wins++; }
    const rows = [...R.values()].sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.name.localeCompare(b.name));
    for (const r of rows) r.pts = Math.round(r.pts * 10) / 10; for (const r of rows) r.rank = 1 + rows.filter(x => x.pts > r.pts || x.pts === r.pts && x.wins > r.wins).length;
    // games are crossed off by kind, so deleting one brings that one back and not the wrong one
    const todo = cup.plan.map((kind, i) => ({ kind, i })); for (const g of games) { const j = todo.findIndex(x => x.kind === g.kind); if (j >= 0) todo.splice(j, 1); }
    return { games, rows, fair, todo, next: todo[0]?.kind || null, left: todo.length };
  }
  // everyone's place in one game, winners first
  const placed = g => { if (!F7.isF7(g.kind)) { if (!GAMES.defs[g.kind]?.teams) return g.scores.map(s => ({ ...s, rank: g.winner && g.kind === 'catan' ? s.key === g.winner ? 1 : 1 + g.scores.filter(x => x.s > s.s || x.key === g.winner).length : s.rank })); return g.scores.map(s => ({ ...s, rank: g.winners.includes(s.key) ? 1 : 2 })); } return g.scores.map(s => ({ ...s, rank: 1 + g.scores.filter(x => x.s > s.s).length })); };
  // ---- how things are going lately ----
  // `sums` is one kind of game or every kind. Only finished games with two or more people count, and guests aren't listed.
  function lately(sums, now = Date.now()) {
    const DAY = 864e5, L = sums.filter(g => g.done && g.scores.length > 1 && g.at <= now).sort(byTime), ago = (g, a, b) => now - g.at >= a * DAY && now - g.at < b * DAY;
    const recent = L.filter(g => ago(g, 0, 30)), before = L.filter(g => ago(g, 30, 60)).length, weeks = Array(8).fill(0), days = Array(7).fill(0), M = new Map(), kinds = {};
    for (const g of L) { const w = Math.floor((now - g.at) / (7 * DAY)); if (w < 8) weeks[7 - w]++; }
    for (const g of recent) { days[new Date(g.at).getDay()]++; kinds[g.kind] = (kinds[g.kind] || 0) + 1; }
    const top = Math.max(...days), best = days.flatMap((n, i) => n === top ? [i] : []);
    // the middle one, so a game that was left open overnight doesn't matter. Needs the time it was started.
    const mins = L.slice(-40).map(g => g.g?.created ? (g.at - g.g.created) / 6e4 : 0).filter(m => m >= 2 && m <= 360).sort((a, b) => a - b);
    for (const g of L) {
      const chance = g.winners.length / g.scores.length;       // what everybody's share would be if it were all luck
      for (const s of g.scores) {
        if (s.guest) continue; if (!M.has(s.key)) M.set(s.key, { key: s.key, name: s.name, all: [], month: 0, monthWon: 0, won: 0, luck: 0, rated: 0 });
        const p = M.get(s.key), won = g.winners.includes(s.key); p.name = s.name; p.all.push({ won, id: g.id, s: s.s }); if (won) p.won++; if (chance) { p.luck += chance; p.rated++; }
        if (ago(g, 0, 30)) { p.month++; if (won) p.monthWon++; }
      }
    }
    const players = [...M.values()].map(({ all, ...p }) => {
      let run = 0; while (all.at(-1 - run)?.won) run++; let dry = 0; while (all.length > dry && !all.at(-1 - dry).won) dry++;
      return { ...p, games: all.length, last: all.slice(-5).map(x => x.won), run, dry, extra: Math.round((p.won - p.luck) * 10) / 10 };
    }).sort((a, b) => b.monthWon - a.monthWon || b.month - a.month || b.won - a.won || a.name.localeCompare(b.name));
    return { games: L.length, month: recent.length, before, weeks, day: recent.length >= 4 && top > 1 && best.length === 1 ? best[0] : null, mins: mins.length >= 3 ? Math.round(mins[mins.length >> 1]) : null, players,
      kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]), luck: players.filter(p => p.rated >= 5).sort((a, b) => b.extra - a.extra) };
  }
  // how long a game usually takes, in minutes, once three have been timed. The middle one, so one left open overnight changes nothing
  const usual = sums => { const L = sums.filter(g => g.done).sort(byTime).slice(-30).map(g => g.g?.created ? (g.at - g.g.created) / 6e4 : 0).filter(m => m >= 2 && m <= 360).sort((a, b) => a - b); return L.length >= 3 ? Math.round(L[L.length >> 1]) : null; };
  // ---- wins to show beside each name during a game ----
  // Only counts games since this exact group sat down together: once a game is finished with anybody added, missing or
  // different, the count starts again. `sums` is every kind of game; only wins at `kind` are counted.
  function session(keys, sums, kind, from = 0, until = Infinity) {
    const same = g => { const k = new Set(g.scores.map(s => s.key)); return k.size === keys.size && [...keys].every(x => k.has(x)); }, t = {};
    keys = new Set(keys);
    for (const g of sums.filter(g => g.done && g.scores.length > 1 && g.at > from && g.at <= until).sort((a, b) => byTime(b, a))) { if (!same(g)) break; if (g.kind === kind) for (const w of g.winners) t[w] = (t[w] || 0) + 1; }
    return t;
  }
  // ---- the same person saved twice? ----
  const twins = (ids, docs, sums) => { const out = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (F7.near(docs[ids[i]].name, docs[ids[j]].name) && !together(ids[i], ids[j], sums).length) out.push([ids[i], ids[j]]); return out; };
  const together = (a, b, sums) => sums.filter(g => g.scores.some(s => s.key === a) && g.scores.some(s => s.key === b));

  // ---- how to add up each game, in a few short steps ----
  const HOW = {
    flip7: ['Tap your number cards when your turn is over. Bonus cards go in too.', 'Got 7 different numbers? That\'s a Flip 7, and 15 extra points are added for you.', 'Got the same number twice? Tap Bust. You score 0 this round.', 'Done for the round? Tap Stay. The box on top shows who\'s out: stayed, busted or frozen.', 'Someone froze you? Tap Frozen. You still keep your points.', 'Got a Flip 3 or a Second Chance? Tap those too, then tap who drew it. They don\'t change your score, but they count in stats.', 'Drew one and gave it to someone else? You can also tap "Gave a card away" on your own turn.', 'The first to 200 wins. If two people pass 200 together, the higher score wins.'],
    liquid: ['Tap your number cards when your turn is over. Bonus cards go in too.', 'Got 7 different numbers? That\'s a Flip 7, and 15 extra points are added for you.', 'Got the same number twice? Tap Bust. You score 0 this round.', 'Done for the round? Tap Stay. The box on top shows who\'s out: stayed, busted or frozen.', 'Got the 1 card? You flip one more card, then the round ends. If you don\'t bust, only you score. Everyone else gets 0, even if they stayed or were frozen.', 'Bust with the 1? You lose the points on all your number cards, and on the card that made you bust. Everyone else keeps their points. Tap Bust, then the number you got twice.', 'Kill a Card: keep it, then use it on anyone\'s turn to throw away one of their cards. Tap that card again to take it off, then tap Card killed.', 'Murder the Modifiers: it\'s worth 1 point, and you take everyone\'s bonus cards, before and after. Each one is worth 1 point to you, so 7 is the most. Tap Murder mods, then the bonus cards in your pile.', 'Bust with Murder the Modifiers? You lose the whole pile and stop taking cards.', 'Someone froze you, or you got a Flip 3? Tap those too. They don\'t change your score, but they count in stats.', 'There\'s no Second Chance in this one.', 'The first to 200 wins. If two people pass 200 together, the higher score wins.'],
    uno: ['Play until someone runs out of cards. Tap that person.', 'Add up the cards everyone else is still holding. All those points go to the winner.', 'Number cards are worth their number. Skip, Reverse and Draw 2 are 20. Wilds are 50.', 'The first to 500 wins.'],
    crowns: ['Add the cards left in your hand. Tap Went out if you have none.', 'Cards are worth their number. Jack is 11, queen 12, king 13.', 'The wild card changes each round and costs 20. Jokers cost 50.', 'After 11 rounds, the lowest score wins.'],
    farkle: ['Tap the dice you set aside. The app finds the most they\'re worth.', 'Tap Add. Do it again for each throw you keep.', 'Rolled nothing that scores? Tap Farkle. You get 0 for the turn.', 'When someone reaches 10,000, everyone else gets one last turn.'],
    stakes: ['Once everyone is in the game, you can roll the dice the last player left instead of starting fresh. Tap Continued.', 'If you score, you get their points for that turn plus your own. They keep theirs too. If you Farkle, you get 0.', 'Made all six dice count, then stopped? The next player can continue with all six.', 'Tap the dice you set aside. The app finds the most they\'re worth. Add only what you rolled yourself.', 'When someone reaches 10,000, everyone else gets one last turn.'],
    phase10: ['Tap the button if you finished your phase.', 'Add the cards left in your hand. Tap Went out if you have none.', '1 to 9 cost 5, 10 to 12 cost 10, a Skip costs 15 and a Wild costs 25.', 'The first to finish Phase 10 wins. If two do it together, the lower score wins.'],
    yahtzee: ['Tap your five dice, then pick a box. Outlined or filled boxes score points.', 'Get 63 or more on the top half for 35 extra points.', 'Another Yahtzee is worth 100 extra. It goes in its own number first. If that\'s full, it\'s wild on the bottom half.', 'Fill all 13 boxes. The highest score wins.'],
    pigs: ['Tap how the pigs landed each time you roll.', 'Opposite sides up? Tap Pig Out and lose the turn\'s points.', 'Pigs touching? Tap Oinker and go back to 0.', 'The first to 100 wins right away.'],
    skipbo: ['Tap the person who emptied their stockpile.', 'Add the cards left in everyone else\'s stockpiles. Each is worth 5.', 'The 25 points for winning are added for you.', 'The first to 500 wins.'],
    tickets: ['Add each route by its number of trains.', 'Tap Finished or Missed for each ticket, then its points. Missed ones take points away.', 'Give Longest path to the longest unbroken line of trains. If players tie, they all get it.', 'The highest score wins.'],
    golf: ['Turn all your cards over and add them up. Skip matching columns, they\'re worth 0.', 'Aces are 1. Twos and jokers take 2 away. Kings are 0. Jacks and queens are 10.', 'After 9 holes, the lowest score wins.'],
    rummikub: ['Tap the person who ran out of tiles, then Went out.', 'For everyone else, add the tiles left on their rack. Jokers are 30.', 'They lose those points, and the person who went out gets them all.', 'If nobody can go out, the person with the least on their rack is marked instead.', 'Drew or replaced a joker? Tap + for it any time in the round. It doesn\'t change the score, but it counts in stats.'],
    setback: ['Pick who won the bid, and how much they bid.', 'Pick which team took High, Low, Jack and Game.', 'Made the bid? You keep every point you took. Missed it? You lose the whole bid.', 'The first team to 21 wins, but you have to win the bid to go out.'],
    catan: ['Tap a player, then add what they build.', 'Settlements are 1 point and cities are 2.', 'Longest road and largest army are 2 each, and only one person can hold each.', 'The first to 10 on their own turn wins.']
  };
  // questions people often have, offered as buttons
  const TRY = {
    flip7: ['What does Second Chance do?', 'Who can I give Flip Three to?', 'Do I keep my points if I\'m frozen?'], liquid: ['What happens when I flip the 1?', 'When can I use Kill a Card?', 'What does Murder the Modifiers do?'], uno: ['Can I stack Draw 2 cards?', 'When can I play a Wild Draw 4?', 'What if I forget to say Uno?'],
    crowns: ['What is wild this round?', 'What counts as a run?', 'What happens after someone goes out?'], farkle: ['What if all 6 dice score?', 'Do I have to keep every die that scores?', 'Do 4 of a kind have to come in one roll?'],
    stakes: ['Can I continue if the last player Farkled?', 'What if the last player used all 6 dice?', 'Does the last player lose their points?'],
    phase10: ['Can I lay down my phase and hit in the same turn?', 'How does a Skip card work?', 'What are the 10 phases?'], yahtzee: ['Can I use a second Yahtzee as a full house?', 'How many times can I roll?', 'What if nothing fits?'],
    pigs: ['Do I have to stop at 100?', 'What if one pig lands on the other?'], skipbo: ['What can a Skip-Bo card be?', 'How many cards do I draw?', 'When does my turn end?'],
    tickets: ['Can I take two wild cards?', 'When does the game end?', 'Can I use both double routes?'], golf: ['Can I look at my cards?', 'What happens when someone turns their last card over?'],
    rummikub: ['Can I move tiles already on the table?', 'How do jokers work?', 'What if I can\'t play?'], setback: ['Do I have to follow suit?', 'What is the Game point?', 'What if everyone passes?'], catan: ['What happens when I roll a 7?', 'Can I trade on someone else\'s turn?', 'How close can settlements be?']
  };
  const tryAsking = kind => TRY[kind] || ['What do I do on my turn?', 'What happens if two people tie?', 'How do you set it up?'];
  const how = (kind, d, open = 0) => { const L = steps(kind, d), n = Number(open).toLocaleString('en-US'); if (open) L.splice(L.length - 1, 0, `Your points don't count until you make ${n} or more in one turn. After that, every turn counts.`); if (GAMES.rolls(kind) && GAMES.rule(d, 'pen')) L.push(`3 Farkles in a row loses ${GAMES.rule(d, 'pen').toLocaleString('en-US')} points. Then the count starts again.`); if (kind === 'canasta' && GAMES.rule(d, 'lay')) L.push('The first cards you lay down each round have to be worth enough: 50 at first, 90 once you have 1,500 and 120 once you have 3,000. Below 0, it\'s 15.'); if (['rummikub', 'rummy'].includes(kind) && GAMES.rule(d, 'lay')) L.unshift(`The first ${kind === 'rummy' ? 'cards you put' : 'tiles you lay'} down have to add up to ${GAMES.rule(d, 'lay')} or more.`); return L; };
  const steps = (kind, d) => HOW[kind] ? [...HOW[kind]] : [d?.help, d?.btns, d?.one ? 'Only the winner of each round scores. Tap that person first.' : 'Tap a player, then add their points. You can also type the total.', d?.end === 'free' ? `Tap Finish game when you're done. The ${d.low ? 'lowest' : 'highest'} score wins.` : d?.span ? `After ${d.goal} rounds, the ${d.low ? 'lowest' : 'highest'} score wins.` : d?.low ? `The game ends when someone reaches ${Number(d.goal).toLocaleString('en-US')}. The lowest score wins.` : `The first to ${Number(d?.goal).toLocaleString('en-US')} wins.`].filter(Boolean);
  // things worth a second look before moving to the next round
  function doubts(g, r = g.r) {
    const R = g.rounds[r], P = g.players, out = [], e = id => R.e[id], k = g.kind || 'flip7', sum = P.reduce((a, p) => a + F7.pts(e(p.id)), 0);
    if (P.length > 1 && ['crowns', 'phase10'].includes(k) && !P.some(p => F7.has(e(p.id)) && !F7.pts(e(p.id)))) out.push('Nobody has 0, but someone has to go out.');
    if (P.length > 1 && ['crowns'].includes(k) && P.filter(p => F7.has(e(p.id)) && !F7.pts(e(p.id))).length > 1 && P.length === 2) out.push('Both players have 0.');
    if (k === 'rummikub') { const rack = p => e(p.id)?.a ? e(p.id).a.reduce((s, t) => s + F7.def(g).worth[t], 0) : e(p.id)?.q ?? 0, w = P.find(p => e(p.id)?.w), less = w && rack(w) > 0 && P.filter(p => p !== w && F7.has(e(p.id)) && rack(p) < rack(w)); if (less?.length) out.push(`${w.name} is marked as the winner with ${rack(w)} left, but ${less.map(p => `${p.name} has ${rack(p)}`).join(' and ')}. The lowest should be the winner.`); }
    if (k === 'rummikub' && P.reduce((a, p) => a + (e(p.id)?.jd || 0), 0) > 2) out.push('More than 2 jokers were drawn this round. Most sets only have 2.');
    if (k === 'hearts' && sum !== 26 && sum !== 26 * (P.length - 1) && !(GAMES.rule(F7.def(g), 'moon') && sum === -26)) out.push(`The points should add up to 26. These add up to ${sum}.`);
    if (F7.isF7(k)) for (const p of P) out.push(...F7.warnings(g, r, p.id, x => x.name));
    return [...new Set(out)];
  }
  return { table, placed, usual, lately, session, twins, together, HOW, how, doubts, tryAsking };
})();
if (typeof module !== 'undefined') module.exports = FUN;
