'use strict';
// Every game except Flip 7, which has its own rules in core.js. The bigger games are in G below,
// and the ones that only need a name, an ending and a few buttons are in SIMPLE.
//
// They share Flip 7's way of saving a game, with v:3 and a `kind`. An entry always keeps its points in `t`:
//   a  = cards or dice added one by one (keys from `cards`)     b = a Farkle or Pig Out
//   z  = an Oinker (Pass the Pigs)      w = went out, q = points left on the rack (Rummikub)
//   ph = finished their phase this round (Phase 10)
//   h  = the whole hand (Setback): by = who bid, bid, and which side took hi, lo, jk (jack) and gm (game); 2 = nobody
//   y  = the score card (Yahtzee)      k = pieces on the board (Catan)
//   hc = rolled the dice the last player left (High Stakes Farkle), q = what they rolled themselves, cy = what they carried on from
//   jd, jr = jokers drawn and jokers replaced (Rummikub)
const GAMES = (() => {
  const PHASES = ['2 sets of 3', '1 set of 3 + 1 run of 4', '1 set of 4 + 1 run of 4', '1 run of 7', '1 run of 8', '1 run of 9', '2 sets of 4', '7 cards of one color', '1 set of 5 + 1 set of 2', '1 set of 5 + 1 set of 3'];
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const UP = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'], LOW = ['k3', 'k4', 'fh', 'ss', 'ls', 'yz', 'ch'], CATS = [...UP, ...LOW];
  const CAT = { u1: 'Ones', u2: 'Twos', u3: 'Threes', u4: 'Fours', u5: 'Fives', u6: 'Sixes', k3: '3 of a kind', k4: '4 of a kind', fh: 'Full house', ss: 'Small straight', ls: 'Large straight', yz: 'Yahtzee', ch: 'Chance' };
  const sums = [0, ...Array.from({ length: 26 }, (_, i) => i + 5)];
  const choices = c => c[0] === 'u' ? [0, 1, 2, 3, 4, 5].map(n => n * c[1]) : { fh: [0, 25], ss: [0, 30], ls: [0, 40], yz: [0, 50] }[c] || sums;
  const upper = y => UP.reduce((a, c) => a + (y?.[c] || 0), 0);
  const yTotal = (y, d) => CATS.reduce((a, c) => a + (y[c] || 0), 0) + (upper(y) >= 63 ? rule(d, 'top') ?? 35 : 0) + (rule(d, 'extra') ?? 100) * (y.yb || 0);
  // what five dice are worth in a box, with the official "joker" rule for extra Yahtzees
  const yScore = (c, dice, y = {}, d) => {
    const n = Array(7).fill(0); for (const d of dice) n[d]++; const sum = dice.reduce((a, b) => a + b, 0), max = Math.max(...n);
    const joker = max === 5 && y.yz != null && y['u' + dice[0]] != null && rule(d, 'joker') !== 'off', run = k => { let r = 0; for (let i = 1; i <= 6; i++) { r = n[i] ? r + 1 : 0; if (r >= k) return true; } return false; };
    if (c[0] === 'u') return n[c[1]] * c[1];
    return { k3: max >= 3 ? sum : 0, k4: max >= 4 ? sum : 0, fh: joker || n.includes(3) && n.includes(2) ? 25 : 0, ss: joker || run(4) ? 30 : 0, ls: joker || run(5) ? 40 : 0, yz: max === 5 ? 50 : 0, ch: sum }[c];
  };
  // Which boxes five dice may go in. Only an extra Yahtzee is limited: the official rule says its own number on top first,
  // then any open box on the bottom, and only when the bottom is full a zero on top. `why` explains it for the screen.
  const yAllowed = (dice, y = {}, d) => {
    const open = CATS.filter(c => y[c] == null), extra = dice.length === 5 && dice.every(x => x === dice[0]) && y.yz != null;
    if (!extra || (rule(d, 'joker') ?? 'forced') !== 'forced') return { boxes: open, why: '' };
    const own = 'u' + dice[0], low = LOW.filter(c => y[c] == null);
    if (y[own] == null) return { boxes: [own], why: `Another Yahtzee has to go in ${CAT[own]} first, because that box is still empty.` };
    if (low.length) return { boxes: low, why: `${CAT[own]} is full, so this Yahtzee is a wild card. Use it in any empty box on the bottom half.` };
    return { boxes: open, why: `${CAT[own]} and the whole bottom half are full, so this one scores 0 in a box on top.` };
  };
  const cTotal = k => k.s + 2 * k.c + k.v + (k.road ? 2 : 0) + (k.army ? 2 : 0);
  const LIMIT = { s: 5, c: 4, v: 5 };
  const G = {
    uno: { name: 'Uno', one: true, goal: 500, range: [50, 5000], deals: true, max: 5000, best: 'Highest game score',
      cards: [...'0123456789'].map(n => [n, n, +n]).concat([['A', 'Skip, Reverse, Draw 2', 20], ['W', 'Any Wild', 50]]) },
    crowns: { name: 'Five Crowns', low: true, last: 11, wentOut: true, deals: true, max: 650, best: 'Lowest game score',
      cards: RANKS.map((n, i) => [n, n, i + 3]).concat([['W', 'Wild', 20], ['X', 'Joker', 50]]) },
    farkle: { name: 'Farkle', bust: 'Farkle', goal: 10000, range: [500, 100000], max: 50000, best: 'Highest game score',
      cards: [['s1', 'One 1', 100], ['s5', 'One 5', 50], ['t1', 'Three 1s', 300], ['T1', 'Three 1s', 1000], ['t2', 'Three 2s', 200], ['t3', 'Three 3s', 300], ['t4', 'Three 4s', 400], ['t5', 'Three 5s', 500], ['t6', 'Three 6s', 600], ['k4', '4 of a kind', 1000], ['k5', '5 of a kind', 2000], ['k6', '6 of a kind', 3000], ['st', '1 to 6', 1500], ['pp', '3 pairs', 1500], ['tt', 'Two triples', 2500]],
      opts: [{ k: 'ones', t: 'Three 1s', v: 300, c: [[300, '300'], [1000, '1,000']] }, { k: 'kinds', t: '4, 5 or 6 of a kind', v: 'set', c: [['set', '1,000, 2,000, 3,000'], ['add', 'Triple × 2, 3, 4'], ['double', 'Triple × 2, 4, 8']] },
        { k: 'straight', t: '1 to 6', v: 1500, n: [0, 5000] }, { k: 'pairs', t: '3 pairs', v: 1500, n: [0, 5000] }, { k: 'four2', t: '4 of a kind and a pair counts as 3 pairs', v: true }, { k: 'triples', t: 'Two triples', v: 2500, n: [0, 5000] },
        { k: 'open', t: 'Points needed in one turn to get started', v: 0, start: 500, n: [0, 2000] }, { k: 'pen', t: '3 Farkles in a row loses points', v: 0, start: 1000, n: [0, 10000] }] },
    phase10: { name: 'Phase 10', low: true, wentOut: true, deals: true, max: 300, best: 'Lowest winning score',
      cards: [['L', '1 to 9', 5], ['H', '10 to 12', 10], ['S', 'Skip', 15], ['W', 'Wild', 25]] },
    yahtzee: { name: 'Yahtzee', max: 5000, best: 'Highest game score', solo: true,
      opts: [{ k: 'joker', t: 'Extra Yahtzees', v: 'forced', c: [['forced', 'Official: own number first, then wild'], ['free', 'Any empty box'], ['off', 'Never wild']] }, { k: 'extra', t: 'Points for each extra Yahtzee', v: 100, n: [0, 500] }, { k: 'top', t: 'Bonus for 63 on top', v: 35, n: [0, 200] }] },
    pigs: { name: 'Pass the Pigs', goal: 100, range: [10, 1000], max: 2000, min: -5000, bust: 'Pig Out', instant: true, best: 'Highest game score',
      cards: [['s', 'Sider', 1], ['r', 'Razorback', 5], ['t', 'Trotter', 5], ['n', 'Snouter', 10], ['j', 'Leaning jowler', 15], ['rr', 'Double razorback', 20], ['tt', 'Double trotter', 20], ['nn', 'Double snouter', 40], ['jj', 'Double jowler', 60]],
      opts: [{ k: 'oink', t: 'An Oinker loses', v: 'all', c: [['all', 'All your points'], ['turn', 'Just this turn']] }] },
    skipbo: { name: 'Skip-Bo', goal: 500, range: [25, 5000], deals: true, one: true, max: 2000, best: 'Highest game score',
      cards: [['B', 'Won the round', 25], ['1', '1 card', 5], ['5', '5 cards', 25], ['10', '10 cards', 50]],
      opts: [{ k: 'win', t: 'Points for winning a round', v: 25, n: [0, 500] }, { k: 'card', t: 'Points for each card left', v: 5, n: [0, 100] }] },
    tickets: { name: 'Ticket to Ride', max: 1000, min: -1000, best: 'Highest game score', solo: true,
      cards: [['r1', '1 train', 1], ['r2', '2 trains', 2], ['r3', '3 trains', 4], ['r4', '4 trains', 7], ['r5', '5 trains', 10], ['r6', '6 trains', 15], ['r8', '8 trains', 21], ['st', 'Unused station', 4], ['lp', 'Longest path', 10]] },
    golf: { name: 'Golf', neg: true, low: true, goal: 9, range: [1, 36], span: true, deals: true, max: 300, min: -100, turn: 'hole', best: 'Lowest game score',
      cards: [['A', 'A', 1], ['2', '2', -2], ...[3, 4, 5, 6, 7, 8, 9, 10].map(n => [String(n), String(n), n]), ['J', 'J or Q', 10], ['K', 'K', 0], ['X', 'Joker', -2]] },
    rummikub: { name: 'Rummikub', opts: [{ k: 'lay', t: 'Points needed for the first tiles someone lays down', v: 30, n: [0, 100] }], goal: 4, range: [1, 50], span: true, max: 5000, min: -5000, best: 'Highest game score',
      cards: [...Array(13)].map((_, i) => [String(i + 1), String(i + 1), i + 1]).concat([['X', 'Joker', 30]]) },
    setback: { name: 'Setback', turn: 'hand', goal: 21, range: [5, 100], deals: true, teams: true, max: 4, best: 'Highest winning score',
      opts: [{ k: 'must', t: 'You have to win the bid to go out', v: true }, { k: 'cap', t: 'A team that didn\'t bid stops one point short', v: false }] },
    catan: { name: 'Catan', goal: 10, range: [3, 30], max: 60, best: 'Highest game score', solo: true }
  };
  // the same dice and the same points as Farkle, but a player may roll on with the dice the last one left
  G.stakes = { ...JSON.parse(JSON.stringify(G.farkle)), name: 'High Stakes Farkle' };
  const ROLL = k => k === 'farkle' || k === 'stakes';
  // ---- simple point games: a name, how it ends, and some quick buttons. People can also make their own (see `learn`). ----
  // how it ends: goal = someone reaches a score, rounds = after so many rounds, free = whenever they say so
  const SIMPLE = {
    hearts: { name: 'Hearts', low: true, end: 'goal', goal: 100, deals: true, btns: [['Heart', 1], ['Queen of spades', 13], ['Moon: everyone else', 26]], help: 'Add the hearts and the queen of spades each player took. If someone shot the moon, give them 0 and everybody else 26.' },
    spades: { name: 'Spades', end: 'goal', goal: 500, deals: true, neg: true, btns: [['Trick you bid', 10], ['Extra trick', 1], ['Made nil', 100], ['Missed nil', -100], ['10 bags', -100]], help: 'Add each team as one player. Made the bid: 10 for each trick bid, plus 1 for each extra. Missed it: type minus 10 for each trick bid.' },
    cribbage: { name: 'Cribbage', end: 'goal', goal: 121, instant: true, deals: true, btns: [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [8, 8], [10, 10], [12, 12]], help: 'Add what each player pegged and what was in their hand and crib. The first to 121 wins right away.' },
    gin: { name: 'Gin Rummy', end: 'goal', goal: 100, deals: true, one: true, btns: [[1, 1], [5, 5], [10, 10], ['Gin or undercut', 25]], help: 'Pick who won the hand. Add the difference between the two hands, plus 25 for gin or an undercut.' },
    rummy: { name: 'Rummy 500', end: 'goal', goal: 500, deals: true, neg: true, btns: [['2 to 9', 5], ['10 to king', 10], ['Ace or joker', 15], ['Held 2 to 9', -5], ['Held 10 to king', -10], ['Held ace', -15]], help: 'Add the cards they put down, then take away the cards still in their hand.' },
    euchre: { name: 'Euchre', end: 'goal', goal: 10, deals: true, one: true, btns: [['Made it', 1], ['All 5, or euchred them', 2], ['Alone, all 5', 4]], help: 'Add each team as one player. Pick who scored, then tap what they did.' },
    canasta: { name: 'Canasta', end: 'goal', goal: 5000, deals: true, neg: true, btns: [[5, 5], [10, 10], [20, 20], [50, 50], ['Red three, or went out', 100], ['Mixed canasta', 300], ['Natural canasta', 500]], help: 'Add canastas and bonuses, then the cards. Take away the cards left in their hand by typing the total.' },
    train: { name: 'Mexican Train', low: true, end: 'rounds', goal: 13, btns: [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [10, 10], ['Double blank', 50]], help: 'Add the dots on the dominoes each player has left. Going out scores 0. The lowest score wins after 13 rounds.' },
    skyjo: { name: 'Skyjo', low: true, end: 'goal', goal: 100, neg: true, btns: Array.from({ length: 15 }, (_, i) => [i - 2, i - 2]), help: 'Add everyone\'s cards. If the player who ended the round isn\'t the only lowest, double their points. Never double 0 or less.' },
    blitz: { name: 'Dutch Blitz', end: 'goal', goal: 75, neg: true, btns: [['Card in the middle', 1], ['5 in the middle', 5], ['10 in the middle', 10], ['Left in Blitz pile', -2]], help: 'Count 1 for every card in the middle. Take away 2 for every card left in the Blitz pile.' },
    scrabble: { name: 'Scrabble', end: 'free', turn: 'turn', neg: true, btns: [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [8, 8], [10, 10], ['Used all 7 tiles', 50]], help: 'Type the word\'s score, or add it up. At the end, take away the tiles left on each rack. If someone used all theirs, add everyone else\'s leftovers to their score. Then tap Finish game.' },
    qwirkle: { name: 'Qwirkle', end: 'free', turn: 'turn', btns: [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], ['Qwirkle', 12], ['Finished first', 6]], help: 'One point for each tile in the line. A whole line of 6 is a Qwirkle, worth 12. Tap Finish game when the tiles run out.' },
    cornhole: { name: 'Cornhole', end: 'goal', goal: 21, one: true, btns: [['On the board', 1], ['In the hole', 3]], help: 'Add each team as one player. The two scores cancel, so only the team that did better scores the difference.' }
  };
  // optional helpers: off unless a family turns them on in House rules
  const HELP = {
    skyjo: [{ k: 'ender', t: 'Mark who ended the round, and double their points when the rules say so', v: false }],
    spades: [{ k: 'bids', t: 'Score by bids: type the bid and the tricks, and the app adds it up', v: false }, { k: 'bagpen', t: 'Points lost for every 10 bags', v: 100, n: [0, 500] }],
    gin: [{ k: 'split', t: 'Separate buttons for gin and undercut', v: false }, { k: 'gin', t: 'Points for gin', v: 25, n: [0, 100] }, { k: 'under', t: 'Points for an undercut', v: 25, n: [0, 100] }],
    hearts: [{ k: 'moon', t: 'Whoever shoots the moon may take 26 away instead', v: false }]
  };
  // Rules families often play with that don't change how anything is scored. The app shows them during the game, and Claude knows
  // them when somebody asks about the rules. Off unless they are turned on.
  const NOTES = {
    uno: [['stack', 'Draw 2 and Draw 4 cards can be stacked'], ['keep', 'Keep drawing until you can play'], ['seven', 'A 7 swaps hands, and a 0 passes every hand along'], ['jump', 'Jump in with the exact same card']],
    phase10: [['pick', 'Do the phases in any order'], ['skips', 'Nobody can be skipped twice in a row']], crowns: [['first', 'Nobody can go out on their first turn']],
    catan: [['robber', 'No robber until everyone has had 2 turns'], ['bank', 'Trade with the bank 3 for 1']], rummikub: [['minute', 'Each turn is 1 minute or less']],
    hearts: [['nopass', 'Nobody passes cards']], spades: [['break', 'Spades have to be broken before they are led']], euchre: [['stick', 'The dealer has to call if everyone passes']],
    cribbage: [['muggins', 'Take the points another player misses']], scrabble: [['blank', 'Swap a blank for the letter it stands for'], ['dict', 'Looking words up is fine']]
  };
  // An option's `v` is what a saved game means when it doesn't say, so it can never change without changing old scores.
  // `start` is what new games begin with, when that is different.
  const starters = kind => Object.fromEntries(options(kind).filter(o => o.start !== undefined).map(o => [o.k, o.start]));
  const text = (v, n) => String(v ?? '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  // checks a simple game somebody made (or a copy of one from another device) and fills in what is missing
  const cleanSpec = q => {
    if (!q || typeof q !== 'object' || !text(q.name, 24)) return null;
    const end = ['goal', 'rounds', 'free'].includes(q.end) ? q.end : 'goal', n = Number.isFinite(q.goal) ? Math.round(Math.min(end === 'rounds' ? 100 : 1e6, Math.max(1, q.goal))) : end === 'rounds' ? 10 : 100;
    return { name: text(q.name, 24), end, ...(end === 'free' ? {} : { goal: n }), ...Object.fromEntries(['low', 'deals', 'one', 'neg', 'instant'].filter(k => q[k] === true && !(k === 'instant' && (end !== 'goal' || q.low)) && !(k === 'one' && q.low)).map(k => [k, true])),
      ...(Number.isFinite(q.open) && q.open >= 1 && !q.low && !q.one ? { open: Math.round(Math.min(1e5, q.open)) } : {}),
      ...(text(q.bust, 12) ? { bust: text(q.bust, 12) } : {}), ...(q.turn === 'turn' || q.turn === 'hand' ? { turn: q.turn } : {}), help: text(q.help, 300),
      btns: (Array.isArray(q.btns) ? q.btns : []).filter(b => Array.isArray(b) && Number.isFinite(b[1]) && text(b[0], 24)).slice(0, 20).map(b => [text(b[0], 24), Math.round(Math.min(1e5, Math.max(-1e5, b[1])))]) };
  };
  const build = q => ({ name: q.name, simple: true, ...(q.open ? { open: q.open } : {}), end: q.end, help: q.help, ...(q.low ? { low: true } : {}), ...(q.deals ? { deals: true } : {}), ...(q.one ? { one: true } : {}), ...(q.instant ? { instant: true } : {}), ...(q.neg || q.btns.some(b => b[1] < 0) ? { neg: true } : {}), ...(q.bust ? { bust: q.bust } : {}), ...(q.turn ? { turn: q.turn } : {}),
    ...(q.end === 'free' ? {} : { goal: q.goal, range: q.end === 'rounds' ? [1, 100] : [1, 1000000] }), ...(q.end === 'rounds' ? { span: true } : {}), max: 100000, min: -100000, best: q.low ? 'Lowest game score' : 'Highest game score', cards: q.btns.map((b, i) => ['b' + i, b[0], b[1]]) });
  const dress = (id, d) => { d.id = id; d.worth = Object.fromEntries((d.cards || []).map(c => [c[0], c[2]])); d.label = Object.fromEntries((d.cards || []).map(c => [c[0], c[1]])); return d; };
  for (const [id, q] of Object.entries(SIMPLE)) G[id] = build(cleanSpec(q));
  G.canasta.opts = [{ k: 'lay', t: 'Show the points needed for the first cards each round', v: true }];
  G.rummy.opts = [{ k: 'lay', t: 'Points needed for the first cards someone puts down', v: 0, n: [0, 200] }];
  for (const [k, l] of Object.entries(HELP)) G[k].opts = [...(G[k].opts || []), ...l];
  for (const [k, l] of Object.entries(NOTES)) G[k].opts = [...(G[k].opts || []), ...l.map(([n, t]) => ({ k: 'n_' + n, t, v: false, note: true }))];
  // adds or updates a game somebody made; its id starts with x- so it can't replace a built-in one
  const learn = (id, q) => { const c = /^x-[\w-]{1,50}$/.test(id) && cleanSpec(q); if (!c) return null; G[id] = dress(id, build(c)); return c; };

  // ---- house rules: saved in the game as `hr`, only what differs from the usual rules ----
  const rule = (d, k) => { const o = d?.hr; if (o && o[k] !== undefined) return o[k]; return d?.opts?.find(x => x.k === k)?.v; };
  // every rule that can change for a game: its own list, then what each card is worth
  const options = kind => { const d = G[kind]; if (!d) return kind === 'flip7' || kind === 'liquid' ? [{ k: 'bonus', t: 'Points for a Flip 7', v: 15, n: [0, 100] }, ...(kind === 'liquid' ? [{ k: 'only1', t: 'Get the 1 without busting and only you score', v: true }, { k: 'minus', t: 'Busting with the 1 card loses points', v: true }] : [])] : [];
    return [...(d.opts || []), ...(ROLL(kind) || kind === 'skipbo' || /^x-/.test(kind) ? [] : (d.cards || []).map(c => ({ k: 'c_' + c[0], t: String(c[1]), v: c[2], n: [-1000, 1000], card: true })))]; };
  const allowed = (x, v) => x.c ? x.c.some(c => c[0] === v) : x.n ? Number.isInteger(v) && v >= x.n[0] && v <= x.n[1] : typeof v === 'boolean';
  const cleanRules = (kind, hr) => {
    const o = {}; if (!hr || typeof hr !== 'object') return null;
    for (const x of options(kind)) { const v = hr[x.k]; if (v === undefined || v === x.v && x.start === undefined) continue; if (allowed(x, v)) o[x.k] = v; }
    const own = [...new Set((Array.isArray(hr.own) ? hr.own : []).map(t => text(t, 100)).filter(Boolean))].slice(0, 12); if (own.length) o.own = own;     // rules a family wrote themselves
    return Object.keys(o).length ? o : null;
  };
  // how many house rules are on, and the usual way to play (points needed to get started is part of the game itself)
  const changed = (kind, hr) => options(kind).filter(o => o.k !== 'open' && (hr?.[o.k] ?? o.v) !== o.v).length + (hr?.own?.length || 0);
  const plain = (kind, hr) => Object.fromEntries(options(kind).filter(o => o.start !== undefined).map(o => [o.k, o.k === 'open' ? hr?.open ?? o.start : o.v]));
  // Every rule as it stood when a game was played, saved with the game as `rs`. If a later version of the app changes what a
  // rule usually is, games already played go on using the value they were played with. `was` is what the game had saved.
  const fixed = kind => [...options(kind).filter(o => !o.note), ...(ROLL(kind) ? G[kind].cards.filter(c => !['t1', 'st', 'pp', 'tt'].includes(c[0])).map(c => ({ k: 'c_' + c[0], v: c[2], n: [0, 100000] })) : [])];
  const snap = (kind, hr, spec, was) => { if (spec) return null; const o = {}; for (const x of fixed(kind)) { o[x.k] = [hr?.[x.k], was?.[x.k]].find(v => v !== undefined && allowed(x, v)) ?? x.v; } return Object.keys(o).length ? o : null; };
  const moved = g => { if (!g.rs || g.spec) return null; const o = {}; for (const x of fixed(g.kind)) { const v = g.rs[x.k]; if (v !== undefined && v !== x.v && allowed(x, v)) o[x.k] = v; } return Object.keys(o).length ? o : null; };
  const known = new Map();
  // the rules of one game: the kind it is, with its house rules applied
  const of = g => {
    const old = moved(g); if (old) g = { ...g, hr: { ...old, ...g.hr } };
    if (!g.hr && !g.spec) return G[g.kind];
    const key = g.kind + JSON.stringify([g.hr, g.spec]); if (known.has(key)) return known.get(key);
    const base = g.spec ? dress(g.kind, build(g.spec)) : G[g.kind], hr = g.hr || {}, d = { ...base, hr };
    d.cards = (base.cards || []).map(([t, l, v]) => [t, l, hr['c_' + t] ?? v]);
    if (ROLL(g.kind)) { const w = { t1: rule(d, 'ones'), st: rule(d, 'straight'), pp: rule(d, 'pairs'), tt: rule(d, 'triples') }; d.cards = d.cards.map(([t, l, v]) => [t, l, w[t] ?? v]); }
    if (g.kind === 'skipbo') { const n = rule(d, 'card'); d.cards = d.cards.map(([t, l]) => [t, l, t === 'B' ? rule(d, 'win') : t * n]); }
    if (g.kind === 'gin' && rule(d, 'split')) d.cards = [...d.cards.slice(0, 3), ['gn', 'Gin', rule(d, 'gin')], ['ud', 'Undercut', rule(d, 'under')]];
    if (g.kind === 'hearts' && rule(d, 'moon')) { d.cards = [...d.cards, ['mn', 'Shot the moon', -26]]; d.neg = true; }
    if (!base.cards) delete d.cards; dress(g.kind, d); if (known.size > 300) known.clear(); known.set(key, d); return d;
  };
  // the most points a throw of Farkle dice can make, so nobody has to choose between two ways of counting it
  const farkle = (dice, d = G.farkle) => {
    const n = Array(7).fill(0); for (const x of dice) n[x]++;
    const three = f => f === 1 ? rule(d, 'ones') : f * 100, kind = (f, k) => k === 3 ? three(f) : rule(d, 'kinds') === 'set' ? { 4: 1000, 5: 2000, 6: 3000 }[k] : three(f) * (rule(d, 'kinds') === 'add' ? k - 2 : 2 ** (k - 3));
    const name = (f, k) => k === 3 ? `three ${f}s` : `${k} ${f}s`, parts = [], dead = [];
    for (let f = 1; f <= 6; f++) {
      if (!n[f]) continue; const one = f === 1 ? 100 : f === 5 ? 50 : 0; let best = [n[f] * one, 0];
      for (let k = 3; k <= n[f]; k++) if (one || k === n[f]) { const v = kind(f, k) + (n[f] - k) * one; if (v > best[0] || v === best[0] && k > best[1]) best = [v, k]; }
      if (!best[0]) { for (let i = 0; i < n[f]; i++) dead.push(f); continue; }
      if (best[1]) parts.push([name(f, best[1]), kind(f, best[1])]);
      const rest = n[f] - best[1]; if (rest) parts.push([rest === 1 ? `one ${f}` : `${rest} ${f}s`, rest * one]);
    }
    let out = { pts: parts.reduce((a, x) => a + x[1], 0), parts, dead };
    if (dice.length === 6) {
      const c = n.slice(1).filter(Boolean).sort().join('');
      for (const [ok, t, v] of [[c === '111111', '1 to 6', rule(d, 'straight')], [c === '222' || c === '24' && rule(d, 'four2'), '3 pairs', rule(d, 'pairs')], [c === '33', 'two triples', rule(d, 'triples')]]) if (ok && v && (v > out.pts || v === out.pts || out.dead.length)) out = { pts: v, parts: [[t, v]], dead: [] };
    }
    return out;
  };
  for (const [id, d] of Object.entries(G)) { d.id = id; d.worth = Object.fromEntries((d.cards || []).map(c => [c[0], c[2]])); d.label = Object.fromEntries((d.cards || []).map(c => [c[0], c[1]])); }

  // ---- Setback: partners sit across from each other, so seats 1 and 3 play seats 2 and 4 ----
  const POINTS = { hi: 'High', lo: 'Low', jk: 'Jack', gm: 'Game' };
  const side = (g, id) => g.players.findIndex(p => p.id === id) % 2;
  const sides = g => G[g.kind]?.teams ? g.players.slice(0, 2) : g.players;      // one player to stand for each column on screen
  const took = (h, s) => Object.keys(POINTS).filter(k => h[k] === s);
  const whole = h => !!h && !!h.by && !!h.bid && Object.keys(POINTS).every(k => h[k] != null);
  // a side that bid and fell short loses its bid; anyone else keeps what they took
  const handScore = (g, h, s) => { const n = took(h, s).length; return side(g, h.by) === s && n < h.bid ? -h.bid : n; };
  const setHand = (g, r, h) => { for (const p of g.players) r.e[p.id] = { c: [], m: [], b: false, t: whole(h) ? handScore(g, h, side(g, p.id)) : null, h: { ...h } }; };
  const handOf = (g, r) => r.e[g.players[0].id]?.h || null;
  // all four players hold a copy of the hand; the newest copy is the right one
  const settle = g => {
    for (const r of g.rounds) {
      const L = g.players.map(p => r.e[p.id]).filter(Boolean); if (!L.length) continue;
      const e = L.reduce((a, b) => (b.u || 0) > (a.u || 0) || (b.u || 0) === (a.u || 0) && b.h && !a.h ? b : a), u = e.u;
      if (e.h && !g.players.some(p => p.id === e.h.by)) delete e.h.by;
      if (e.h && Object.keys(e.h).length) setHand(g, r, e.h); else for (const p of g.players) r.e[p.id] = { c: [], m: [], b: false, t: null };
      if (u) for (const p of g.players) r.e[p.id].u = u;
    }
  };
  const teamup = scores => [0, 1].map(s => scores.filter(x => x.side === s)).filter(l => l.length).map(l => ({ ...l[0], key: l.map(x => x.key).sort().join('+'), name: l.map(x => x.name).join(' & '), guest: true }));

  // ---- keeping saved scores honest ----
  const int = (v, lo, hi) => Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : 0;
  // what one added card, die or train is worth; Ticket to Ride tickets are written k12 (finished) and m12 (missed)
  const value = (d, t) => ROLL(d.id) && /^\d{2,5}~[1-6]{1,6}$/.test(t) ? parseInt(t, 10) : d.id === 'tickets' && /^[km]\d{1,2}$/.test(t) ? (t[0] === 'k' ? 1 : -1) * +t.slice(1) : Object.hasOwn(d.worth, t) ? d.worth[t] : null;
  const trains = e => (e?.a || []).reduce((n, t) => n + (/^r\d$/.test(t) ? +t[1] : 0), 0);
  const count = (e, c) => (e?.a || []).filter(t => t[0] === c).length;
  // the games to a number of rounds have no score to reach
  const aim = g => of(g)?.span || of(g)?.low ? 0 : g.goal;
  // what a score needs to get on the leaderboard: the winning score that game was played to, or 0 when there isn't one
  // (low-score games, and games that end after so many rounds). Takes a game made by F7.summary.
  const reach = g => g.kind === 'flip7' || g.kind === 'liquid' ? g.goal || 200 : g.g && aim(g.g) || 0;
  const rack = (e, d) => e?.a ? e.a.reduce((s, t) => s + d.worth[t], 0) : e?.q ?? null;
  // Points lost for the third Farkle in a row. The amount can be changed as a game goes on: it is kept with the round it was
  // changed in (`pen`), and holds until it is changed again. Earlier rounds keep the amount they were played with.
  const penAt = (g, i) => { for (let j = Math.min(i, g.rounds.length - 1); j >= 0; j--) if (g.rounds[j].pen != null) return g.rounds[j].pen; return ROLL(g.kind) ? rule(of(g), 'pen') : 0; };
  // On December 25, 2026 High Stakes was a switch inside Farkle for a few hours. Games from then become High Stakes Farkle games, with the
  // same scores: hs is now hc, and ow (their own points, when typed) is now q
  const fromSwitch = g => {
    if (g?.kind !== 'farkle' || !(g.hr?.stakes ?? g.rs?.stakes) || !Array.isArray(g.rounds)) return g;
    const e2 = e => { if (!e || typeof e !== 'object') return e; const { hs, ow, hp, ...x } = e; return hs !== true ? x : { ...x, hc: true, ...(ow != null ? { q: ow } : {}), ...(hp ? { cy: hp } : {}) }; }, no = o => { if (!o) return o; const { stakes, ...x } = o; return x; };
    return { ...g, kind: 'stakes', ...(g.hr ? { hr: no(g.hr) } : {}), ...(g.rs ? { rs: no(g.rs) } : {}), rounds: g.rounds.map(r => ({ ...r, e: Object.fromEntries(Object.entries(r?.e || {}).map(([k, e]) => [k, e2(e)])) })),
      ...(Array.isArray(g.log) ? { log: g.log.map(l => l?.o ? { ...l, o: e2(l.o) } : l) } : {}), ...(Array.isArray(g.rec) ? { rec: g.rec.map(x => x ? { ...x, e: e2(x.e) } : x) } : {}) };
  };
  // how many Farkles in a row somebody is on: 0 to 3, then it starts again
  const streak = (g, id) => { let n = 0; for (const r of g.rounds) { const e = r.e[id]; if (has(e)) n = e.b ? n + 1 : 0; } return n ? (n - 1) % 3 + 1 : 0; };
  // turns a game's house rules into `hr`. A new amount for 3 Farkles counts from the round on screen
  const adopt = (g, hr) => {
    const c = cleanRules(g.kind || 'flip7', hr) || {};
    if (ROLL(g.kind)) {
      let base = rule(of(g), 'pen'); const want = c.pen ?? 0;
      if (want !== penAt(g, g.r)) { if (!g.r) { base = want; delete g.rounds[0].pen; } else { if (!base) { base = want; g.rounds[0].pen ??= 0; } g.rounds[g.r].pen = want; } }
      c.pen = base;
    }
    if (Object.keys(c).length) g.hr = c; else g.hr = null; g.rs = snap(g.kind || 'flip7', g.hr, g.spec); return g;
  };
  // High Stakes Farkle, one turn after another in seat order: visit(entry, player, round, what they could carry on from, how many carried on before them)
  const relay = (g, visit) => {
    const S = seats(g), open = opening(of(g)), on = new Set(open ? [] : S.map(p => p.id)); let prev = null, from = null, chain = 0;
    g.rounds.forEach((r, i) => { for (const p of S) {
      const e = r.e[p.id], inn = on.size === S.length, left = S.length > 1 && inn && has(prev) && !prev.b && prev.t > 0 ? prev.t : 0; visit(e, p, i, { left, inn, from, wait: S.filter(x => !on.has(x.id)), out: !!prev?.b, chain });
      if (has(e) && !e.b && !e.lo && e.t > 0) on.add(p.id); chain = e?.hc && left && has(e) && !e.b ? chain + 1 : 0; prev = e && !e.lo ? e : null; from = p;
    } });
  };
  // what the player whose turn it is could carry on from
  const offer = (g, i, id) => { let o = null; if (g.kind === 'stakes') relay(g, (e, p, j, x) => { if (j === i && p.id === id) o = x; }); return o; };
  // points that depend on somebody else's score, or on earlier rounds, are always worked out again
  const fix = g => {
    const d = G[g.kind] && of(g);
    if (g.kind === 'stakes') { const open = opening(d), on = new Set(); relay(g, (e, p, i, x) => { if (!e) return; delete e.lo; delete e.cy;
      if (e.hc) { if (e.a) e.q = e.a.reduce((s, t) => s + (value(d, t) || 0), 0); if (e.b) { delete e.q; e.t = null; if (x.left) e.cy = x.left; } else { e.cy = x.left; e.t = e.q == null ? null : e.q > 0 ? e.q + x.left : 0; } }
      if (has(e) && !e.b && e.t > 0 && !on.has(p.id)) { if (e.t >= open) on.add(p.id); else e.lo = open; } }); }
    else if (d) { const open = opening(d); for (const p of g.players) { let on = false; for (const r of g.rounds) { const e = r.e[p.id]; if (!e) continue; delete e.lo; if (!open || on || !has(e) || e.b || !(e.t > 0)) continue; if (e.t >= open) on = true; else e.lo = open; } } }
    if (ROLL(g.kind)) for (const p of g.players) { let n = 0; g.rounds.forEach((r, i) => { const e = r.e[p.id]; if (!e) return; delete e.pn; if (!has(e)) return; n = e.b ? n + 1 : 0; const pen = penAt(g, i); if (pen && n && n % 3 === 0) e.pn = pen; }); }
    if (g.kind === 'setback' && rule(d, 'cap')) for (const s of [0, 1]) { let sum = 0; for (const r of g.rounds) { const h = handOf(g, r); if (!whole(h)) continue; let t = handScore(g, h, s); if (side(g, h.by) !== s && t > 0 && sum + t > g.goal - 1) t = Math.max(0, g.goal - 1 - sum); sum += t; for (const p of g.players) if (side(g, p.id) === s) r.e[p.id].t = t; } }
    if (g.kind === 'pigs') for (const p of g.players) { let sum = 0; for (const r of g.rounds) { const e = r.e[p.id]; if (!e) continue; if (e.z) e.t = rule(d, 'oink') === 'turn' ? 0 : -sum; sum += e.b ? 0 : e.t || 0; } }
    // Skyjo: whoever ended the round pays double, unless they are the only lowest or have 0 or less. q = what was on the table
    if (g.kind === 'skyjo') for (const r of g.rounds) { const E = g.players.map(p => r.e[p.id]).filter(has); for (const e of E) { if (!rule(d, 'ender')) { if (e.q != null) { e.t = e.q; delete e.q; } delete e.en; continue; } if (e.a) e.q = rack(e, d); else e.q ??= e.t; e.t = e.q; } if (rule(d, 'ender') && E.length === g.players.length) { const e = E.find(e => e.en); if (e && e.q > 0 && E.some(x => x !== e && x.q <= e.q)) e.t = 2 * e.q; } }
    // Spades by bids: 10 a trick when the bid is made, 1 for each extra, and every tenth extra trick costs points
    if (g.kind === 'spades' && rule(d, 'bids')) for (const p of g.players) { let bags = 0; for (const r of g.rounds) { const e = r.e[p.id]; if (!e || e.bd == null) continue; if (e.tr == null) { e.t = null; continue; } const over = Math.max(0, e.tr - e.bd), was = Math.floor(bags / 10); bags += over; e.t = (e.tr >= e.bd ? 10 * e.bd + over : -10 * e.bd) + (e.a ? rack(e, d) : 0) - rule(d, 'bagpen') * (Math.floor(bags / 10) - was); } }
    if (g.kind === 'rummikub') for (const r of g.rounds) {
      const w = g.players.find(p => r.e[p.id]?.w), base = w ? rack(r.e[w.id], d) || 0 : 0; let sum = 0;
      for (const p of g.players) { const e = r.e[p.id]; if (!e || p === w) continue; const q = rack(e, d); if (e.a) e.q = q; e.t = q == null ? null : -Math.max(0, q - base) || 0; sum -= e.t || 0; }
      if (w) { const e = r.e[w.id]; if (e.a) e.q = rack(e, d); e.t = sum; }
    }
    return g;
  };
  const a0 = e => !!e.a?.length;
  const cleanEntry = (e, d) => {
    if (!e || typeof e !== 'object') return null;
    const o = { c: [], m: [], b: !!d.bust && e.b === true, t: Number.isFinite(e.t) ? int(e.t, d.min || 0, d.max) : null };
    if (d.cards) { const a = (Array.isArray(e.a) ? e.a : []).filter(x => value(d, String(x)) != null).map(String).slice(0, 80); if (a.length) { o.a = a; o.t = a.reduce((s, x) => s + value(d, x), 0); }
      if (d.id === 'pigs' && e.z === true) { o.z = true; o.b = false; delete o.a; o.t = 0; }
      if (d.id === 'rummikub') { if (e.w === true) o.w = true; o.q = a.length ? o.t : Number.isFinite(e.q) ? int(e.q, 0, 1000) : null; if (o.q == null) delete o.q; o.t = null; } if (d.id === 'phase10' && e.ph === true) o.ph = true;
      if (d.id === 'rummikub') for (const k of ['jd', 'jr']) { const n = int(e[k], 0, 20); if (n) o[k] = n; }
      if (d.id === 'stakes' && e.hc === true) { o.hc = true; const q = a.length ? o.t : Number.isFinite(e.q) ? int(e.q, 0, d.max) : null; if (o.b || q == null) o.t = null; else { o.q = q; o.cy = int(e.cy, 0, 1e6); o.t = q > 0 ? q + o.cy : 0; } } }
    if (d.id === 'skyjo' && rule(d, 'ender')) { if (e.en === true) o.en = true; o.q = a0(o) ? o.t : Number.isFinite(e.q) ? int(e.q, d.min, d.max) : o.t; if (o.q == null) delete o.q; }
    if (d.id === 'spades' && rule(d, 'bids')) for (const k of ['bd', 'tr']) if (Number.isInteger(e[k]) && e[k] >= 0 && e[k] <= 13) o[k] = e[k];
    if (d.id === 'yahtzee') { o.t = null; const y = {}; for (const c of CATS) if (choices(c).includes(e.y?.[c])) y[c] = e.y[c]; if (Object.keys(y).length) { if (y.yz === 50 && e.y.yb > 0) y.yb = int(e.y.yb, 0, 12); o.y = y; o.t = yTotal(y, d); } const un = Array.isArray(e.un) ? e.un.filter(k => CATS.includes(k) || k === 'yb') : []; if (un.length) o.un = un; }
    if (d.teams) { o.t = null; const h = {}, q = e.h || {}; if (/^[\w-]{1,60}$/.test(q.by || '')) h.by = q.by; if ([2, 3, 4].includes(q.bid)) h.bid = q.bid; for (const k of Object.keys(POINTS)) if (q[k] === 0 || q[k] === 1 || q[k] === 2 && (k === 'jk' || k === 'gm')) h[k] = q[k]; if (Object.keys(h).length) o.h = h; }
    if (d.id === 'catan') { o.t = null; if (e.k) { o.k = { s: int(e.k.s, 0, 5), c: int(e.k.c, 0, 4), v: int(e.k.v, 0, 5), road: e.k.road === true, army: e.k.army === true }; o.t = cTotal(o.k); } }
    if (o.b && e.o === true) o.o = true;           // somebody said this one should count in the statistics after all
    if (e.u) o.u = int(e.u, 0, 9e15);
    return o;
  };
  // everything about an entry that a person can change, in a fixed order
  const extra = e => [!!e?.en, e?.bd ?? null, e?.tr ?? null, !!e?.z, !!e?.w, e?.q ?? null, e?.a || [], !!e?.ph, e?.y ? [...CATS, 'yb'].map(c => e.y[c] ?? null) : 0, e?.k ? [e.k.s, e.k.c, e.k.v, !!e.k.road, !!e.k.army] : 0, e?.h ? [e.h.by || '', e.h.bid || 0, ...Object.keys(POINTS).map(k => e.h[k] ?? null)] : 0, !!e?.hc, e?.jd || 0, e?.jr || 0];

  // ---- a game ----
  const has = e => !!e && (e.b || e.t != null);
  const val = e => !has(e) ? 0 : e.b ? -(e.pn || 0) : e.lo ? 0 : e.t;
  // points somebody has to make in one turn before any of their points count, or 0
  const opening = d => rule(d, 'open') || d?.open || 0;
  // what this player still needs to get started, looking at the rounds before `upto`; 0 once they have
  const toOpen = (g, id, upto = g.rounds.length) => { const n = opening(of(g)); return n && !g.rounds.slice(0, upto).some(r => { const e = r.e[id]; return has(e) && !e.b && !e.lo && e.t > 0; }) ? n : 0; };
  // Canasta: the first cards a side lays down each round have to be worth this much, going by their score before it
  const meld = (g, id, i) => { const s = g.rounds.slice(0, i).reduce((a, r) => a + val(r.e[id]), 0); return s < 0 ? 15 : s < 1500 ? 50 : s < 3000 ? 90 : 120; };
  const total = (g, id) => g.rounds.reduce((a, r) => a + val(r.e[id]), 0);
  const phase = (g, id, upto = g.rounds.length) => Math.min(11, 1 + g.rounds.slice(0, upto).filter(r => r.e[id]?.ph).length);
  const filled = (g, id) => CATS.filter(c => g.rounds[0].e[id]?.y?.[c] != null).length;
  const seats = g => { const i = Math.max(0, g.players.findIndex(p => p.id === g.rounds[0].d)); return [...g.players.slice(i), ...g.players.slice(0, i)]; };
  const any = g => g.kind === 'catan' ? g.rounds[0] && g.players.some(p => (g.rounds[0].e[p.id]?.t ?? 2) !== 2) : g.rounds.some(r => g.players.some(p => has(r.e[p.id])));
  // everyone in order, best first, with shared ranks
  const standing = g => {
    const d = of(g), L = g.players.map(p => ({ p, s: total(g, p.id), ph: g.kind === 'phase10' ? phase(g, p.id) : 0, side: d.teams ? side(g, p.id) : null, tb: g.kind === 'tickets' ? (g.who ? 1e4 * count(g.rounds[0].e[p.id], 'k') + 10 * (g.rounds[0].e[p.id]?.a || []).filter(t => t === 'st').length : 100 * count(g.rounds[0].e[p.id], 'k')) + count(g.rounds[0].e[p.id], 'l') : 0, won: d.teams && g.winner && side(g, g.winner) === side(g, p.id) || g.winner === p.id && ['phase10', 'cribbage', 'catan'].includes(g.kind) ? 1 : 0 }));
    const cmp = (a, b) => b.won - a.won || b.ph - a.ph || (d.low ? a.s - b.s : b.s - a.s) || b.tb - a.tb; L.sort(cmp);
    return L.map(x => ({ ...x, rank: 1 + L.filter(y => cmp(y, x) < 0).length }));
  };
  // when low scores win, someone who hasn't scored yet would look like they're ahead: only count rounds everyone has finished
  const settled = g => of(g).low && g.status === 'live' ? { ...g, rounds: g.rounds.filter(r => g.players.every(p => has(r.e[p.id]))) } : g;
  const leaders = live => { const g = settled(live); if (!g.rounds.length) return { max: 0, ids: [] }; const L = standing(g); return { max: L[0].s, ids: any(g) && !(L[0].s === 0 && opening(of(g))) ? L.filter(x => x.rank === 1).map(x => x.p.id) : [] }; };
  // Cribbage: hands are counted starting with the player after the dealer, and the dealer counts last
  const counting = (g, i) => { const d = Math.max(0, g.players.findIndex(p => p.id === g.rounds[i].d)) + 1; return [...g.players.slice(d), ...g.players.slice(0, d)]; };
  // Phase 10: people who finished together with the same score play on, and only they can still win. Gives the round they tied in.
  const playoff = g => { if (g.kind !== 'phase10') return null; for (let i = 0; i < g.rounds.length; i++) { const h = { ...g, status: 'done', winner: null, rounds: g.rounds.slice(0, i + 1) }; if (!g.players.every(p => has(g.rounds[i].e[p.id]))) return null; const L = standing(h); if (L[0].ph <= 10) continue; const ids = L.filter(x => x.rank === 1).map(x => x.p.id); return ids.length > 1 ? { i, ids } : null; } return null; };
  // Farkle: the first turn that reached the goal. Everyone else then gets one last turn.
  const trigger = g => {
    let S = seats(g); const sum = {};
    for (let i = 0; i < g.rounds.length; i++) { if (g.kind === 'cribbage') S = counting(g, i); for (let j = 0; j < S.length; j++) { const id = S[j].id; sum[id] = (sum[id] || 0) + val(g.rounds[i].e[id]); if (sum[id] >= g.goal) return { i, j, id }; } }
    return null;
  };
  const needs = (g, i) => { if (g.kind === 'phase10') { const t = playoff(g); return t && i > t.i ? g.players.filter(p => t.ids.includes(p.id)) : g.players; } if (!ROLL(g.kind)) return g.players; const S = seats(g), t = trigger(g); return !t || i <= t.i ? S : i === t.i + 1 ? S.slice(0, t.j) : []; };
  // can somebody be made to push their luck in this game, because another player already has the winning score?
  // Not when reaching it ends the game on the spot, or when low scores win.
  const chase = d => !!d && !!d.bust && !!d.goal && !d.span && !d.low && !d.instant && d.end !== 'free';
  // who had already reached the winning score when this player lost a turn, or null. Farkle goes by turn order;
  // in other games it is anyone who got there in the same round. Those turns still score 0, but stay out of the statistics.
  const forced = (g, i, id) => {
    const d = of(g), e = g.rounds[i]?.e[id]; if (!e?.b || !chase(d)) return null;
    if (ROLL(g.kind)) { const t = trigger(g), j = seats(g).findIndex(p => p.id === id); return t && t.id !== id && (i > t.i || i === t.i && j > t.j) ? g.players.find(p => p.id === t.id) : null; }
    return g.players.find(p => p.id !== id && total({ ...g, rounds: g.rounds.slice(0, i + 1) }, p.id) >= g.goal) || null;
  };
  const finish = g => { const { ids } = leaders(g); return { k: 'finish', p: ids.length === 1 ? ids[0] : null, ids }; };
  const step = g => {
    const d = of(g), i = g.players.findIndex(p => p.id === g.p), order = [...g.players.slice(i + 1), ...g.players.slice(0, i)];
    if (g.kind === 'yahtzee') {
      const n = Math.min(...g.players.map(p => filled(g, p.id))); if (n === CATS.length) return finish(g);
      const u = seats(g).find(p => filled(g, p.id) === n); return u.id === g.p ? { k: 'need', p: g.p } : { k: 'next', p: u.id };
    }
    if (d.instant) { const t = trigger(g); if (t) {                                                    // first to get there wins on the spot
      // in Cribbage somebody who counts first may get there too, so ask for a score that could change it, and ask who was first when two made it
      if (g.kind === 'cribbage') { const R = g.rounds[t.i], S = counting(g, t.i), close = S.slice(0, t.j).find(p => !has(R.e[p.id]) && total(g, p.id) >= g.goal - 60), both = S.filter(p => total(g, p.id) >= g.goal).map(p => p.id); if (close) return t.i === g.r && close.id !== g.p ? { k: 'next', p: close.id } : t.i === g.r ? { k: 'need', p: g.p } : { k: 'gap', r: t.i, p: close.id }; if (both.length > 1) return { k: 'finish', p: t.id, ids: [t.id], ask: both }; }
      return { k: 'finish', p: t.id, ids: [t.id] }; } }
    if (g.kind === 'catan') {
      const { max, ids } = leaders(g); if (max < g.goal) return { k: 'need', p: g.p };
      return { k: 'finish', p: total(g, g.p) >= g.goal ? g.p : ids[0], ids };   // you can only win on your own turn, so whoever is picked goes first
    }
    const miss = r => needs(g, r).filter(p => !has(g.rounds[r].e[p.id])), m = miss(g.r), u = order.find(p => m.includes(p));
    if (of(g).one && m.length === g.players.length || of(g).teams && m.length) return { k: 'need', p: g.p };              // scored once for everybody
    if (u) return { k: 'next', p: u.id };
    if (m.length) return { k: 'need', p: g.p };
    const gap = g.rounds.findIndex((r, j) => miss(j).length); if (gap >= 0) return { k: 'gap', r: gap, p: miss(gap)[0].id };
    // only a side that bid, and made it, can go out
    if (g.kind === 'setback' && !rule(of(g), 'must')) { const [a, b] = sides(g).map(p => total(g, p.id)), w = Math.max(a, b) >= g.goal && a !== b ? sides(g)[a > b ? 0 : 1] : null; return w ? { k: 'finish', p: w.id, ids: g.players.filter(p => side(g, p.id) === side(g, w.id)).map(p => p.id) } : { k: 'round' }; }
    if (g.kind === 'setback') { const h = handOf(g, g.rounds.at(-1)), s = side(g, h.by); return handScore(g, h, s) > 0 && total(g, h.by) >= g.goal ? { k: 'finish', p: h.by, ids: g.players.filter(p => side(g, p.id) === s).map(p => p.id) } : { k: 'round' }; }
    if (g.kind === 'rummikub') { const o = g.rounds.findIndex(r => !g.players.some(p => r.e[p.id].w)); if (o >= 0) return o === g.r ? { k: 'need', p: g.p, out: true } : { k: 'gap', r: o, p: g.p }; }
    if (g.kind === 'tickets') return finish(g);
    if (of(g).span) return g.rounds.length >= g.goal ? finish(g) : { k: 'round' };
    if (d.instant) return { k: 'round' };
    if (d.end === 'free') return { k: 'round', free: true };
    if (d.simple) { const T = g.players.map(p => total(g, p.id)), f = finish(g); return Math.max(...T) < g.goal ? { k: 'round' } : f.p || d.low && g.kind !== 'hearts' ? f : { k: 'round', tied: Math.max(...T) }; }
    if (of(g).one) return leaders(g).max >= g.goal ? finish(g) : { k: 'round' };
    if (g.kind === 'crowns') return g.rounds.length >= 11 ? finish(g) : { k: 'round' };
    if (ROLL(g.kind)) { const t = trigger(g); return !t ? { k: 'round' } : t.j > 0 && g.rounds.length === t.i + 1 ? { k: 'round', last: true } : finish(g); }
    const L = standing(g); if (L[0].ph <= 10) return { k: 'round' };
    const tie = playoff(g); if (tie) { const T = L.filter(x => tie.ids.includes(x.p.id)), low = Math.min(...T.map(x => x.s)), W = T.filter(x => x.s === low); return W.length === 1 && g.rounds.length > tie.i + 1 ? { k: 'finish', p: W[0].p.id, ids: [W[0].p.id] } : { k: 'round', tied: low }; }
    const f = finish(g); return f.p ? f : { k: 'round', tied: L[0].s };                                  // Phase 10 ties play on
  };
  const START = () => ({ c: [], m: [], b: false, k: { s: 2, c: 0, v: 0, road: false, army: false }, t: 2 });
  const breakdown = (e, d) => {
    if (!has(e)) return ''; if (e.lo) return `${e.t.toLocaleString('en-US')} isn't enough yet. It takes ${e.lo.toLocaleString('en-US')} in one turn to get started, so this scores 0.`; if (e.b) return e.hc && e.cy && !e.pn ? `Went for ${e.cy.toLocaleString('en-US')} more, ${d.bust} = 0` : e.pn ? `${d.bust}, third in a row = −${e.pn.toLocaleString('en-US')}` : `${d.bust} = 0`; if (e.z) return rule(d, 'oink') === 'turn' ? 'Oinker! 0 this turn' : 'Oinker! Back to 0';
    const N = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US');
    if (d.id === 'rummikub') return e.w ? `Went out${e.q ? ` with ${e.q} left` : ''} = +${N(e.t)}` : `${e.a?.length > 1 ? e.a.map(x => d.worth[x]).join(' + ') + ' = ' : ''}${e.q} left on the rack`;
    if (d.id === 'spades' && e.bd != null && e.tr != null) return `Bid ${e.bd}, took ${e.tr}${e.a?.length ? ', plus nil' : ''} = ${N(e.t)}`;
    if (d.id === 'skyjo' && e.en) return e.t !== e.q ? `Ended the round without the only lowest score: ${N(e.q)} × 2 = ${N(e.t)}` : `${N(e.t)}, ended the round`;
    const ph = e.ph ? ', finished the phase' : '';
    if (e.hc && e.cy) return `${(e.a?.length ? e.a.map(x => value(d, x)) : [e.q]).map(N).join(' + ')} + ${N(e.cy)} picked up = ${N(e.t)}`;
    if (e.a?.length) { const v = e.a.map(x => value(d, x)); return (v.length > 1 ? `${v.map(N).join(' + ').replaceAll('+ −', '− ')} = ` : '') + N(e.t) + ph; }
    return e.t === 0 && d.wentOut ? 'Went out = 0' + ph : N(e.t) + ph;
  };
  // null when a typed score is fine. bad means it can't be saved; otherwise it is only worth a second look.
  const check = (kind, v) => {
    const d = typeof kind === 'string' ? G[kind] : kind, n = Number(v), k = d.id, N = x => (x < 0 ? '−' : '') + Math.abs(x).toLocaleString('en-US'), usual = !d.hr;
    const step = (by, what) => n % by ? { bad: false, msg: `${what}, so ${N(n)} can't be right. Did you mean ${N(Math.floor(n / by) * by)} or ${N(Math.ceil(n / by) * by)}?` } : null;
    if (Number.isNaN(n)) return { bad: true, msg: `"${String(v).slice(0, 12)}" isn't a number. Use digits only${d.neg ? ', with a minus sign in front for points lost' : ''}.` };
    if (!Number.isInteger(n)) return { bad: true, msg: `${n} has a decimal point. ${d.name} scores are whole numbers.` };
    if (n < 0 && !d.neg) return { bad: true, msg: `${N(n)} is below 0, and nobody can lose points this way in ${d.name}.` };
    if (n < (d.min || 0)) return { bad: true, msg: `${N(n)} is too low. The lowest this can be is ${N(d.min || 0)}.` };
    if (n > d.max) return { bad: true, msg: `${N(n)} is more than anyone can score in one ${d.turn || 'round'} of ${d.name}. The most it takes is ${N(d.max)}.` };
    if (k === 'skipbo' && usual && n && n < 25) return { bad: false, msg: `The winner gets 25 just for winning, so ${n} is too low.` };
    if (k === 'skipbo' && usual) return step(5, 'Every card left is worth 5');
    if (k === 'cornhole' && usual && n > 12) return { bad: false, msg: `Four bags in the hole is 12, so ${n} is more than one round can score.` };
    if (ROLL(k)) return step(50, 'Farkle scores go up by 50s');
    if (k === 'phase10' && usual) return step(5, 'Phase 10 scores go up by 5s');
    return null;
  };

  // ---- setups: scores are only compared between games played the same way ----
  // The same game, to the same score or number of rounds, with the same scoring rules. Rules that only remind people of something don't count.
  const REMIND = ['lay', 'must', 'pen', 'only1'];
  const setup = (kind, goal, g) => {
    const d = G[kind], diff = g?.spec ? [] : fixed(kind).filter(x => !REMIND.includes(x.k)).map(x => [x.k, g?.rs?.[x.k] ?? g?.hr?.[x.k] ?? x.v, x.v]).filter(x => x[1] !== x[2]), n = Number(goal).toLocaleString('en-US'), long = !d || d.goal;
    const parts = [long ? kind === 'golf' ? `${n} hole${goal === 1 ? '' : 's'}` : d?.span ? `${n} round${goal === 1 ? '' : 's'}` : d?.low ? `ends at ${n}` : `to ${n}` : '', ...diff.filter(x => x[0] === 'open').map(x => `${x[1].toLocaleString('en-US')} to start`), diff.some(x => x[0] !== 'open') ? 'house rules' : ''].filter(Boolean);
    return { set: kind + '|' + (long ? goal : 0) + '|' + diff.map(x => x[0] + '=' + x[1]).sort().join(), setn: parts.join(', ') || 'usual rules' };
  };
  // the low end of the range a win percentage could really be in (80% sure), so 3 wins of 3 isn't ranked above 40 of 50
  const surely = (w, n) => { if (!n) return 0; const z = 1.28, p = w / n; return (p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n); };
  // the round in which somebody first had the winning score. From there on people have to push their luck, so nobody's turns count in bust rates
  const pushing = g => { const d = of(g); if (!chase(d)) return Infinity; if (ROLL(g.kind)) return trigger(g)?.i ?? Infinity; const sum = {}; for (let i = 0; i < g.rounds.length; i++) for (const p of g.players) if ((sum[p.id] = (sum[p.id] || 0) + val(g.rounds[i].e[p.id])) >= g.goal) return i; return Infinity; };
  const least = l => { let b = Infinity; for (const v of l) if (v < b) b = v; return b; }, most = l => { let b = -Infinity; for (const v of l) if (v > b) b = v; return b; };

  // ---- statistics for one kind of game ----
  // `set`: only games played this way count for scores, averages and records. Wins, streaks and what people did count from every game.
  const FAST = ['uno', 'farkle', 'stakes', 'phase10', 'setback', 'pigs', 'skipbo', ...Object.keys(SIMPLE).filter(k => SIMPLE[k].end === 'goal')];                              // games of no fixed length
  const stats = (list, kind, set) => {
    const d = G[kind], M = new Map(), games = [...list].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)), done = games.filter(g => g.done), fame = [], R = { best: [], close: [], heart: [], fast: [], big: [], one: [], stuck: [], pair: [], hole: [], loss: [], tix: [], pick: [], chain: [], miss: [], went: [] }, pairs = {};
    const get = s => { if (!M.has(s.key)) M.set(s.key, { key: s.key, name: s.name, guest: s.guest, games: 0, fin: 0, wins: 0, sum: 0, best: null, bestAt: 0, second: 0, run: 0, streak: 0, streakAt: 0, turns: 0, outs: 0, farkles: 0, phases: 0, yz: 0, bonus: 0, zeros: 0, road: 0, army: 0, cities: 0, cards: 0, bids: 0, made: 0, sets: 0, bidSum: 0, fours: 0, br: 0, bb: 0, vs: 0, sn: 0, oinks: 0, paths: 0, tickets: 0, missed: 0, sixes: 0, pens: 0, offers: 0, conts: 0, contOk: 0, got: 0, fresh: 0, freshB: 0, jd: 0, jr: 0 }); return M.get(s.key); };
    const better = (a, b) => b == null || (d.low ? a < b : a > b); let high = null;
    for (const g of games) {
      const many = d.teams || g.scores.length > 1, inn = !set || g.set === set, isW = s => many && g.winners.includes(s.key);
      for (const s of g.scores) { const x = get(s); x.games++; if (!g.done) continue; x.fin++; if (many) x.vs++; if (inn) { x.sn++; x.sum += s.s; } if (inn && (kind !== 'phase10' || isW(s)) && better(s.s, x.best)) { x.best = s.s; x.bestAt = g.at; } if (inn && (kind !== 'phase10' || isW(s)) && (!reach(g) || s.s >= reach(g)) && better(s.s, x.high ?? null)) x.high = s.s; if (isW(s)) { x.wins++; if (++x.run > x.streak) { x.streak = x.run; x.streakAt = g.at; } } else if (many) x.run = 0; }
      if (!g.done) continue;
      const all = [...g.scores].sort((a, b) => a.rank - b.rank), t = d.teams ? teamup(all) : all, w = d.teams ? t.find(x => x.rank === 1) : t.find(x => x.key === g.winner), firsts = t.filter(x => x.rank === 1);
      if (inn) for (const s of kind === 'phase10' || d.teams ? firsts : t) R.best.push({ v: s.s, who: s.name, at: g.at });
      if (inn && (!reach(g) || t[0].s >= reach(g)) && better(t[0].s, high)) { high = t[0].s; fame.unshift({ s: high, who: firsts.map(x => x.name), at: g.at }); }
      if (t.length > 1) {
        if (inn && w && (kind !== 'phase10' || t[0].ph === t[1].ph)) R.close.push({ v: Math.abs(t[0].s - t[1].s), who: w.name, note: `${t[0].s.toLocaleString('en-US')} to ${t[1].s.toLocaleString('en-US')}`, at: g.at });
        const rest = d.teams ? t.filter(x => x !== w) : t.filter(x => x.key !== g.winner), r2 = Math.min(...rest.map(x => x.rank)); if (w) for (const x of rest.filter(x => x.rank === r2)) { if (!d.teams) get(x).second++; if (!d.low && inn) R.heart.push({ v: x.s, who: x.name, at: g.at }); }
      }
      if (d.teams && w) { const q = pairs[w.key] ??= { v: 0, who: w.name, at: g.at }; q.v++; }
      if (inn && w && many && FAST.includes(kind)) R.fast.push({ v: g.rounds, who: w.name, at: g.at });
      const tries = {}, push = pushing(g.g), OFF = new Map(); if (kind === 'stakes') relay(g.g, (e, p, i, x) => { if (x.left && has(e)) OFF.set(i + '|' + p.id, x); });
      g.g.rounds.forEach((r, i) => { for (const s of g.scores) { const e = r.e[s.pid], x = get(s); if (!has(e)) continue; const v = val(e), at = { who: s.name, at: g.at };
        if (i < push || e.o) { x.br++; if (e.b) x.bb++; }
        if (forced(g.g, i, s.pid) && !e.o) continue;
        x.turns++; if (inn && d.cards && v > 0) R.big.push({ v, ...at, note: d.solo ? undefined : `${d.turn || 'round'} ${i + 1}` });
        if (kind === 'rummikub') { x.jd += e.jd || 0; x.jr += e.jr || 0; }
        if (d.one ? v > 0 : kind === 'rummikub' ? e.w : d.wentOut && v === 0) x.outs++;
        if (e.z) x.oinks++; if (inn && kind === 'golf') R.hole.push({ v, ...at, note: `hole ${i + 1}` }); if (inn && kind === 'rummikub' && v < 0) R.loss.push({ v: -v, ...at, note: `round ${i + 1}` });
        if (kind === 'tickets') { const k = count(e, 'k'); x.tickets += k; x.missed += count(e, 'm'); x.paths += count(e, 'l'); x.sixes += (e.a || []).filter(t => t === 'r6' || t === 'r8').length; if (k) R.tix.push({ v: k, ...at }); }
        if (e.b) x.farkles++; if (e.pn) x.pens++;
        { const o = OFF.get(i + '|' + s.pid); if (o) { x.offers++; if (e.hc) { x.conts++; if (e.b) R.miss.push({ v: o.left, ...at, note: `round ${i + 1}` }); else { x.contOk++; x.got += o.left; R.went.push({ v, ...at, note: `round ${i + 1}` }); R.pick.push({ v: o.left, ...at, note: `round ${i + 1}` }); if (o.chain) R.chain.push({ v: o.chain + 1, ...at, note: `round ${i + 1}` }); } } } if (kind === 'stakes' && !(e.hc && o)) { x.fresh++; if (e.b) x.freshB++; } }
        if (kind === 'phase10') { const q = phase(g.g, s.pid, i); if (q <= 10) { tries[s.pid] = (tries[s.pid] || 0) + 1; if (tries[s.pid] > 1) R.stuck.push({ v: tries[s.pid], ...at, note: `Phase ${q}` }); } if (e.ph) { x.phases++; tries[s.pid] = 0; } }
        if (e.y) { const n = (e.y.yz === 50 ? 1 : 0) + (e.y.yb || 0), up = upper(e.y); x.yz += n; if (n > 1) R.one.push({ v: n, ...at }); if (up >= 63) x.bonus++; if (up) R.big.push({ v: up, ...at }); x.zeros += CATS.filter(c => e.y[c] === 0).length; }
        if (e.h && e.h.by === s.pid) { x.bids++; x.bidSum += e.h.bid; if (v > 0) { x.made++; if (e.h.bid === 4) x.fours++; } else x.sets++; }
        if (e.k) { if (e.k.road) x.road++; if (e.k.army) x.army++; x.cities += e.k.c; x.cards += e.k.v; if (e.k.c) R.big.push({ v: e.k.c, ...at }); }
      } });
    }
    R.pair = Object.values(pairs);
    const players = [...M.values()].map(x => ({ ...x, mrate: x.bids ? 100 * x.made / x.bids : 0, bidAvg: x.bids ? x.bidSum / x.bids : 0, avg: x.sn ? x.sum / x.sn : 0, pct: x.vs ? 100 * x.wins / x.vs : 0, sure: 100 * surely(x.wins, x.vs), phs: x.fin ? x.phases / x.fin : 0, frate: x.br ? 100 * x.bb / x.br : 0, crate: x.conts ? 100 * x.contOk / x.conts : 0, orate: x.offers ? 100 * x.conts / x.offers : 0 })).filter(x => !x.guest);
    const pick = (l, v = x => x.v, low) => { const vals = l.map(v); if (!vals.length) return null; const b = low ? least(vals) : most(vals), w = l.filter(x => v(x) === b); return { v: b, who: [...new Set(w.map(x => x.who ?? x.name))], at: w[0].at, note: w.length === 1 ? w[0].note : undefined }; };
    const pos = k => pick(players.filter(x => x[k] > 0), x => x[k]), min = players.some(x => x.sn >= 3) ? 3 : 1, few = min > 1 ? `at least ${min} games` : '', sure = pick(players.filter(x => x.vs >= 10 && x.wins), x => x.sure); if (sure) sure.v = players.find(x => x.name === sure.who[0]).pct;
    const rated = players.filter(x => x.sn >= min), turny = 10, often = players.filter(x => x.br >= turny);
    const P = 'pts', T = 'time', main = [['Most wins', pos('wins')], [d.best, pick(R.best, undefined, d.low), P], ...(kind === 'phase10' ? [['Most phases in a game', pick(players.filter(x => x.fin >= min), x => Math.round(x.phs * 10) / 10), 'avg', 'Finishes the most phases, on average.', few]] : [['Best average', pick(rated, x => x.avg, d.low), 'avg', d.low ? 'Usually scores the least, and low is good here.' : 'Usually scores the most in a game.', few]]), ['Most games played', pos('games')], ['Best win percentage', sure, 'pct', 'Wins the most often. It takes 10 games to count.', '']];
    const fun = [['Longest winning streak', pos('streak')], ['On a winning streak now', pos('run'), 'win'], ['Closest game', pick(R.close, undefined, true), P], ...(d.low ? [] : [['Heartbreaker', pick(R.heart), P, 'The biggest score that still lost.']]), ...(d.teams ? [] : [['Always second', pos('second'), T]]), ...(FAST.includes(kind) ? [['Fastest win', pick(R.fast, undefined, true), d.teams ? 'hand' : 'round']] : [])];
    const minB = players.some(x => x.bids >= 5) ? 5 : 1, bidders = players.filter(x => x.bids >= minB), fewB = minB > 1 ? `at least ${minB} bids` : '';
    const total1 = k => players.reduce((a, x) => a + x[k], 0), tally = (a, b) => total1(a) - total1(b);
    const farkles = [['Biggest turn', pick(R.big), P], ['Most Farkles', pos('farkles'), T, 'Rolled nothing and lost the points.'], ['Riskiest roller', pick(often.filter(x => x.frate > 0), x => x.frate), 'pct', 'Farkles the most often.', turny > 1 ? `at least ${turny} turns` : ''], ['Safest roller', pick(often, x => x.frate, true), 'pct', 'Farkles the least often.', turny > 1 ? `at least ${turny} turns` : ''], ['3 Farkles in a row', pos('pens'), T, 'Lost points for it.']];
    const own = {
      pigs: [['Biggest turn', pick(R.big), P], ['Most Pig Outs', pos('farkles'), T, 'Lost the turn when the pigs landed on opposite sides.'], ['Most Oinkers', pos('oinks'), T, 'Pigs touched, so they went back to 0!'], ['Riskiest roller', pick(often.filter(x => x.frate > 0), x => x.frate), 'pct', 'Pigs Out the most often.', turny > 1 ? `at least ${turny} turns` : ''], ['Safest roller', pick(often, x => x.frate, true), 'pct', 'Pigs Out the least often.', turny > 1 ? `at least ${turny} turns` : '']],
      skipbo: [['Won the most rounds', pos('outs'), T], ['Biggest round', pick(R.big), P]],
      tickets: [['Most tickets finished', pos('tickets'), 'ticket'], ['Most tickets in one game', pick(R.tix), 'ticket'], ['Longest path', pos('paths'), T, 'Got the 10 point bonus the most.'], ['Missed the train', pos('missed'), 'ticket', 'Has the most tickets they couldn\'t finish.'], ['Long hauler', pos('sixes'), 'route', 'Built the most routes with 6 or more trains.']],
      golf: [['Best hole', pick(R.hole, undefined, true), P], ['Ouch!', pick(R.big), P, 'The most points anyone got stuck with on one hole.']],
      rummikub: [['Went out the most', pos('outs'), T, 'Got rid of all their tiles first.'], ['Biggest round', pick(R.big), P], ['Ouch!', pick(R.loss), P, 'The most points anyone lost in one round.'], ['Drew the most jokers', pos('jd'), 'joker'], ['Replaced the most jokers', pos('jr'), 'joker', 'Swapped a tile for a joker on the table.']],
      setback: [['Best partners', pick(R.pair), 'win', 'The two who win the most together.'], ['Set the most', pos('sets'), T, 'Bid too much and lost the points.'], ['Most bids won', pos('bids'), T, 'Got to pick trump the most.'], ['Best bidder', pick(bidders.filter(x => x.made), x => x.mrate), 'pct', 'Makes their bid the most often.', fewB], ['Bravest bidder', pick(bidders, x => x.bidAvg), 'avg', 'Bids the highest, on average.', fewB], ['Made a 4 bid', pos('fours'), T, 'Bid all four points and got them.']],
      uno: [['Went out the most', pos('outs'), T, 'Got rid of all their cards first.'], ['Biggest round', pick(R.big), P]],
      crowns: [['Went out the most', pos('outs'), T, 'Finished a round with 0 points.'], ['Ouch!', pick(R.big), P, 'The most points anyone got stuck with in one round.']],
      stakes: [...farkles, ['Continues the most', pos('conts'), T, 'Picked up the last player\'s dice.'], ['Boldest', pick(players.filter(x => x.offers >= 5 && x.conts), x => x.orate), 'pct', 'Continues the most often when they can.', 'at least 5 chances'], ['Best at continuing', pick(players.filter(x => x.conts >= 5), x => x.crate), 'pct', 'Scores the most often after picking up the dice.', 'at least 5 times'],
        ['Farkles when continuing', (c => c ? { v: 100 * tally('conts', 'contOk') / c, who: ['Everyone together'], note: `${Math.round(100 * total1('freshB') / (total1('fresh') || 1))}% with fresh dice` } : null)(total1('conts')), 'pct', 'Is it riskier than starting fresh?'], ['Most points picked up', pos('got'), P, 'By continuing, all games added up.'], ['Biggest pick-up', pick(R.pick), P, 'The most points taken over in one turn.'], ['Biggest continued turn', pick(R.went), P], ['Biggest miss', pick(R.miss), P, 'Went for this many points, then Farkled.'], ['Longest chain', pick(R.chain), 'turn', 'Turns in a row that all continued and scored. This person was last.']],
      farkle: farkles,
      phase10: [['Most phases finished', pos('phases')], ['Went out the most', pos('outs'), T, 'Finished a round with 0 points.'], ['Stuck!', pick(R.stuck), 'try', 'The most tries it took on one phase.'], ['Ouch!', pick(R.big), P, 'The most points anyone got stuck with in one round.']],
      yahtzee: [['Most Yahtzees', pos('yz')], ['Most Yahtzees in one game', pick(R.one)], ['Top bonus', pos('bonus'), T, 'Got 63 or more on the top half for 35 extra points.'], ['Best top half', pick(R.big), P, 'Most points from Ones through Sixes.'], ['Most zeros', pos('zeros'), '', 'Had to put a 0 in a box.']],
      catan: [['Longest road', pos('road'), 'game', 'Ended the most games holding it.'], ['Largest army', pos('army'), 'game', 'Ended the most games holding it.'], ['City builder', pos('cities'), '', 'Has built the most cities, all games added up.'], ['Most cities in one game', pick(R.big)], ['Secret points', pos('cards'), '', 'Got the most victory point cards.']]
    }[kind] || [...(d.one ? [['Won the most rounds', pos('outs'), T]] : []), ...(d.low ? [['Ouch!', pick(R.big), P, 'The most points anyone got stuck with in one round.']] : [[`Biggest ${d.turn || 'round'}`, pick(R.big), P]]), ...(d.bust ? [[`Most times: ${d.bust}`, pos('farkles'), T]] : [])];
    return { players, min, fame, finished: done.length, inset: done.filter(x => !set || x.set === set).length, saved: games.length, sections: [['All-time records', main], ['Fun stats', fun], [`Just for ${d.name}`, own]] };
  };
  // the best scores ever for one kind of game
  const top = (list, kind, n) => { const d = G[kind], L = list.filter(g => g.done).flatMap(g => (d.teams ? teamup(g.scores).filter(x => x.rank === 1) : g.scores).filter(x => d.teams ? true : kind === 'phase10' ? x.key === g.winner : d.low || x.s > 0).filter(x => !reach(g) || x.s >= reach(g)).map(x => ({ ...x, at: g.at, gid: g.id }))).sort((a, b) => (d.low ? a.s - b.s : b.s - a.s) || a.at - b.at); return L.map(x => ({ ...x, rank: 1 + L.filter(y => d.low ? y.s < x.s : y.s > x.s).length })).slice(0, n); };

  return { fromSwitch, rolls: ROLL, penAt, streak, adopt, relay, offer, changed, plain, setup, surely, pushing, least, most, playoff, counting, snap, moved, starters, opening, toOpen, meld, reach, chase, forced, of, rule, options, cleanRules, cleanSpec, learn, farkle, yAllowed, SIMPLE, value, trains, count, aim, fix, POINTS, side, sides, took, whole, setHand, handOf, settle, teamup, defs: G, PHASES, RANKS, UP, LOW, CATS, CAT, LIMIT, choices, upper, yTotal, yScore, cTotal, cleanEntry, extra, has, total, phase, filled, any, standing, settled, leaders, trigger, needs, step, START, breakdown, check, stats, top };
})();
if (typeof module !== 'undefined') module.exports = GAMES;
