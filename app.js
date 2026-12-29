// 画面の操作・保存・表示(計算は score.js)
const KEY = "charo-141";
const $ = (s) => document.querySelector(s);
const fresh = () => ({ setup: { names: ["ちゃろ", "相手"], targets: [50, 50], first: 0 }, actions: [] });

let data, game;
try {
  data = JSON.parse(localStorage.getItem(KEY)) || fresh();
  game = replay(data.setup, data.actions);
} catch {
  data = fresh();
  game = replay(data.setup, data.actions);
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { alert("保存できませんでした。このまま使えますが、閉じると消えます。"); }
}

// 要素を作る(textContentを使うので、名前に記号があっても安全)
function el(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  return e;
}

function send(action) {
  const next = apply(game, action);
  if (next === game) return;
  game = next;
  data.actions.push(action);
  save();
  render();
  if (game.winner !== null) celebrate();
}

function undo() {
  if (!data.actions.length) return;
  data.actions.pop();
  game = replay(data.setup, data.actions);
  closeWin();
  save();
  render();
}

function formula(start, added, left) {
  return `開始${start}${added ? `＋追加${added}` : ""}−残${left}＝${start + added - left}点`;
}

function render() {
  const over = game.winner !== null;
  // 勝った後は、得点がすでに合計へ入っている
  const run = over ? 0 : points(game);

  $("#scores").replaceChildren(...game.players.map((p, i) => {
    const total = p.score + (i === game.turn ? run : 0);
    const card = el("div", undefined, "player" + (i === game.turn ? " active" : ""));
    card.append(
      el("span", p.name, "name"),
      el("strong", total),
      el("span", `目標${p.target}・あと${Math.max(0, p.target - total)}`, "sub"));
    if (p.fouls) card.append(el("span", `ファウル${p.fouls}回連続`, "warn"));
    return card;
  }));

  $("#pts").textContent = points(game);
  $("#left").textContent = game.left;
  $("#formula").textContent = formula(game.start, game.added, game.left);
  $("#balls").replaceChildren(...Array.from({ length: 15 }, (_, i) =>
    el("i", undefined, i < game.left ? "on" : "")));

  const max = game.added ? 15 : game.start;
  [...$("#pad").children].forEach((b, n) => {
    b.disabled = over || n > max;
    b.classList.toggle("selected", n === game.left);
  });
  $("#plusBtn").disabled = over || game.left === 0;
  $("#rackBtn").disabled = over || game.left > 1;
  $("#rackBtn").classList.toggle("ready", !over && game.left <= 1);
  $("#directForm button").disabled = over;
  document.querySelectorAll("#symbols button").forEach((b) => {
    b.disabled = over || (b.dataset.sym === "×" && !(game.opening && points(game) === 0));
  });
  $("#undoBtn").disabled = !data.actions.length;

  $("#count").textContent = game.history.length;
  $("#history").replaceChildren(...game.history.map((h, i) => {
    const li = el("li");
    const head = el("div", undefined, "row");
    head.append(
      el("span", `${i + 1}. ${game.players[h.player].name}`),
      el("b", h.sym, "sym"),
      el("span", `計 ${h.total}`));
    let text = formula(h.start, h.added, h.left);
    if (h.racks) text += `（組み直し${h.racks}回）`;
    if (h.penalty) text += `　減点${h.penalty}`;
    li.append(head, el("div", text, "sub"));
    return li;
  }).reverse());
}

// ×と3回目のファウルは、次に撞く人を選ぶ
function endTurn(sym) {
  const p = game.players[game.turn];
  const third = sym === "F" && points(game) === 0 && p.fouls === 2;
  if (sym !== "×" && !third) return send({ type: "end", sym });

  const other = game.players[1 - game.turn].name;
  $("#choiceTitle").textContent = third ? "3回連続ファウル（−16点）" : "ブレイク失敗（−2点）";
  $("#choiceSame").textContent = `${p.name}が15個でブレイクし直す`;
  $("#choiceOther").textContent = third
    ? `${other}が現状のまま撞く（日本ルール）`
    : `${other}が現状のまま撞く`;
  const pick = (rebreak) => { $("#choice").close(); send({ type: "end", sym, rebreak }); };
  $("#choiceSame").onclick = () => pick(true);
  $("#choiceOther").onclick = () => pick(false);
  $("#choice").showModal();
}

function celebrate() {
  const box = $("#win");
  const w = game.players[game.winner];
  box.querySelector(".winner").textContent = `${w.name} の勝ち`;
  $("#final").textContent = game.players.map((p) => `${p.name} ${p.score}`).join("　－　");
  box.hidden = false;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#d4af37", "#fff3c4", "#c0392b", "#2e86de", "#27ae60"];
  for (let i = 0; i < 120; i++) {
    const s = el("i", undefined, "confetti");
    s.style.left = Math.random() * 100 + "vw";
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = Math.random() * 1.5 + "s";
    box.append(s);
    setTimeout(() => s.remove(), 5000);
  }
}
function closeWin() {
  $("#win").hidden = true;
  document.querySelectorAll(".confetti").forEach((c) => c.remove());
}

function openSettings() {
  [0, 1].forEach((i) => {
    $("#name" + i).value = data.setup.names[i];
    $("#target" + i).value = data.setup.targets[i];
  });
  $("#first").value = data.setup.first;
  $("#settings").showModal();
}
const readNames = () => [0, 1].map((i) => $("#name" + i).value.trim() || `プレイヤー${i + 1}`);

function newGame(setup) {
  data = { setup, actions: [] };
  game = replay(setup, []);
  closeWin();
  save();
  render();
}

// ボタンの準備
for (let n = 0; n <= 15; n++) {
  const b = el("button", n);
  b.onclick = () => send({ type: "left", value: n });
  $("#pad").append(b);
}
$("#plusBtn").onclick = () => send({ type: "left", value: game.left - 1 });
$("#rackBtn").onclick = () => send({ type: "rack" });
$("#directForm").onsubmit = (e) => {
  e.preventDefault();
  const v = $("#direct").value;
  if (v !== "") send({ type: "pocketed", value: Number(v) });
  $("#direct").value = "";
  $("#direct").blur();
};
document.querySelectorAll("#symbols button").forEach((b) => {
  b.onclick = () => endTurn(b.dataset.sym);
});
$("#undoBtn").onclick = undo;
$("#helpBtn").onclick = () => {
  const open = $("#help").hidden;
  $("#help").hidden = !open;
  $("#helpBtn").setAttribute("aria-expanded", open);
};
$("#setBtn").onclick = openSettings;
$("#choiceCancel").onclick = () => $("#choice").close();
$("#closeBtn").onclick = () => $("#settings").close();
$("#renameBtn").onclick = () => {
  data.setup.names = readNames();
  game = replay(data.setup, data.actions);
  save();
  render();
  $("#settings").close();
};
$("#newBtn").onclick = () => {
  if (data.actions.length && game.winner === null && !confirm("今の試合を消して、新しく始めますか？")) return;
  const targets = [0, 1].map((i) => Math.min(999, Math.max(1, Math.floor(Number($("#target" + i).value)) || 50)));
  newGame({ names: readNames(), targets, first: Number($("#first").value) });
  $("#settings").close();
};
$("#againBtn").onclick = () => newGame(data.setup);
$("#winUndo").onclick = undo;
$("#winClose").onclick = () => {
  closeWin();
  $("details").open = true;
  $("details").scrollIntoView();
};

render();
if (game.winner !== null) celebrate();
