// 14-1 計算部分(画面とは切り離す)
const RULE = { breakFoul: -2, foul: -1, threeFoul: -15 };

function createGame({ names, targets, first = 0 }) {
  return {
    players: names.map((name, i) => ({ name, target: targets[i], score: 0, fouls: 0 })),
    turn: first,
    start: 15,     // このイニング開始時の残り球
    added: 0,      // 再ラックで追加した球
    racks: 0,      // このイニングで組み直した回数
    left: 15,      // いまの残り球
    opening: true, // オープニングブレイク待ち
    winner: null,
    history: [],
  };
}

// 得点 = 開始時 + 追加 - 残り
const points = (g) => g.start + g.added - g.left;

function record(g, sym, pts, penalty) {
  const p = g.players[g.turn];
  p.score += pts + penalty;
  g.history.push({ player: g.turn, sym, pts, penalty, left: g.left,
                   racks: g.racks, start: g.start, added: g.added, total: p.score });
}

function checkWin(g) {
  const p = g.players[g.turn];
  if (p.score + points(g) < p.target) return;
  record(g, "WIN", points(g), 0);
  g.winner = g.turn;
}

// 残り1個(ブレイクボール)か0個になったら、自動で15個に組み直す
function autoRack(g) {
  if (g.winner !== null || g.left > 1) return;
  g.added += 15 - g.left;
  g.racks += 1;
  g.left = 15;
}

function apply(prev, a) {
  if (prev.winner !== null) return prev;
  const g = structuredClone(prev);
  const max = g.added ? 15 : g.start;

  if (a.type === "left") {            // 残り球数を入力(+1連打もこれ)
    if (!Number.isInteger(a.value) || a.value < 0 || a.value > max || a.value === g.left) return prev;
    g.left = a.value;
    checkWin(g);
    autoRack(g);
  } else if (a.type === "pocketed") { // 取った数を直接入力
    const n = a.value;
    if (!Number.isInteger(n) || n < 0 || n > 999 || n === points(g)) return prev;
    const extra = Math.max(0, n - (g.start - 1));
    g.racks = Math.ceil(extra / 14);
    g.added = g.racks * 14;
    g.left = g.start + g.added - n;
    checkWin(g);
    autoRack(g);
  } else if (a.type === "end") {
    const p = g.players[g.turn];
    const pts = points(g);
    let penalty = 0, sym = a.sym, samePlayer = false;

    if (sym === "×") {                // ブレイク失敗
      if (!g.opening || pts !== 0) return prev;
      penalty = RULE.breakFoul;
      samePlayer = a.rebreak === true;
    } else if (sym === "F") {
      p.fouls = pts > 0 ? 1 : p.fouls + 1;
      penalty = RULE.foul;
      if (p.fouls === 3) {
        if (typeof a.rebreak !== "boolean") return prev; // 画面で選んでもらう
        penalty += RULE.threeFoul;
        sym = "3F";
        p.fouls = 0;
        samePlayer = a.rebreak;
      }
    } else if (sym === "－" || sym === "S") {
      p.fouls = 0;
    } else {
      return prev;
    }

    record(g, sym, pts, penalty);
    const reBreak = samePlayer;       // 再ブレイクする人がそのまま撞く
    const nextStart = reBreak ? 15 : g.left;
    if (!reBreak) g.turn = 1 - g.turn;
    g.start = g.left = nextStart;
    g.added = g.racks = 0;
    g.opening = reBreak;
  } else {
    return prev;
  }
  return g;
}

// 保存するのは「設定」と「操作の列」だけ。取り消し=最後の1件を消す
const replay = (setup, actions) => actions.reduce(apply, createGame(setup));

if (typeof module !== "undefined") module.exports = { createGame, apply, replay, points };
