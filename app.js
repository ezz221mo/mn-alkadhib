/* من الكاذب: لعبة تمرير الموبايل. بدون حسابات، بدون تخزين، كل الحالة في الذاكرة. */
(function () {
  "use strict";

  var BANK = window.WORD_BANK || [];
  var app = document.getElementById("app");
  var TEAM_LABELS = ["الفريق الأول", "الفريق الثاني", "الفريق الثالث"];
  function toAr(n) {
    return String(n);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  var MASK_SVG =
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linejoin="round">' +
    '<path d="M4 8.2C6.6 6.9 9.3 6.2 12 6.2s5.4.7 8 2c-.3 5.2-2.4 9-4.6 9-1.6 0-2.3-1.4-3.4-1.4S10.2 17.2 8.6 17.2c-2.2 0-4.3-3.8-4.6-9Z"/>' +
    '<circle cx="9.2" cy="10.4" r="1.15" fill="currentColor" stroke="none"/>' +
    '<circle cx="14.8" cy="10.4" r="1.15" fill="currentColor" stroke="none"/>' +
    '</svg>';
  var TROPHY_SVG =
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M8 4h8v4.2a4 4 0 0 1-8 0V4Z"/>' +
    '<path d="M8 5.2H5.6v1.3A3.4 3.4 0 0 0 9 10"/>' +
    '<path d="M16 5.2h2.4v1.3A3.4 3.4 0 0 1 15 10"/>' +
    '<path d="M12 12.4V16"/><path d="M9.5 20h5"/><path d="M10 16h4l.6 4H9.4l.6-4Z"/>' +
    '</svg>';

  function buzz(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 12); } catch (e) {} }
  }

  var state = {
    phase: "setup",
    teamCount: 2,
    playersPerTeam: 3,
    names: [],
    showNames: false,
    teams: [],
    order: [],
    turn: 0,
    round: 1,
    votes: [],
    voteIndex: 0,
    results: [],
    scores: [],
    usedWords: [],
    lock: 0
  };

  function locked() {
    return Date.now() < state.lock;
  }
  function lockFor(ms) {
    state.lock = Date.now() + (ms || 320);
  }

  /* ---------- إعداد الأسماء ---------- */

  function ensureNames() {
    var next = [];
    for (var t = 0; t < state.teamCount; t++) {
      next[t] = [];
      for (var i = 0; i < state.playersPerTeam; i++) {
        next[t][i] = (state.names[t] && state.names[t][i]) || "";
      }
    }
    state.names = next;
  }

  function playerLabel(teamIndex, playerIndex) {
    var typed = (state.names[teamIndex] || [])[playerIndex];
    if (typed && typed.trim()) return typed.trim();
    return "لاعب " + toAr(playerIndex + 1);
  }

  /* ---------- الكلمات ---------- */

  function pickWords(count) {
    var pool = BANK.filter(function (w) { return state.usedWords.indexOf(w.w) === -1; });
    if (pool.length < count) { state.usedWords = []; pool = BANK.slice(); }
    var picked = shuffle(pool.slice()).slice(0, count);
    picked.forEach(function (p) { state.usedWords.push(p.w); });
    return picked;
  }

  /* ---------- دورة اللعب ---------- */

  function startGame() {
    var words = pickWords(state.teamCount);
    state.teams = [];
    state.scores = [];
    state.round = 1;
    for (var t = 0; t < state.teamCount; t++) {
      var players = [];
      for (var i = 0; i < state.playersPerTeam; i++) {
        players.push({ name: playerLabel(t, i) });
      }
      state.teams.push({
        name: TEAM_LABELS[t],
        players: players,
        word: words[t],
        liarIndex: Math.floor(Math.random() * state.playersPerTeam)
      });
      state.scores.push(0);
    }
    beginRound();
  }

  function beginRound() {
    var order = [];
    for (var t = 0; t < state.teams.length; t++) {
      for (var i = 0; i < state.teams[t].players.length; i++) {
        order.push({ team: t, player: i });
      }
    }
    state.order = order;
    state.turn = 0;
    state.votes = state.teams.map(function () { return null; });
    state.voteIndex = 0;
    state.results = [];
    state.phase = "handoff";
    render();
  }

  function newRound() {
    if (locked()) return;
    lockFor(500);
    state.round += 1;
    var words = pickWords(state.teams.length);
    state.teams.forEach(function (team, t) {
      team.word = words[t];
      team.liarIndex = Math.floor(Math.random() * team.players.length);
    });
    beginRound();
  }

  function current() {
    var slot = state.order[state.turn];
    var team = state.teams[slot.team];
    return {
      team: team,
      teamIndex: slot.team,
      player: team.players[slot.player],
      playerIndex: slot.player,
      isLiar: slot.player === team.liarIndex
    };
  }

  function showCard() {
    if (locked()) return;
    lockFor();
    state.phase = "reveal";
    buzz(15);
    render();
  }

  function hideCard() {
    if (locked()) return;
    lockFor();
    state.turn += 1;
    if (state.turn >= state.order.length) {
      state.phase = "vote";
      state.voteIndex = 0;
    } else {
      state.phase = "handoff";
    }
    render();
  }

  function pickVote(index) {
    state.votes[state.voteIndex] = index;
    render();
  }

  function confirmVote() {
    if (locked()) return;
    if (state.votes[state.voteIndex] === null) return;
    lockFor();
    if (state.voteIndex + 1 < state.teams.length) {
      state.voteIndex += 1;
      render();
      return;
    }
    // حساب النتيجة مرة واحدة
    state.results = state.teams.map(function (team, t) {
      var vote = state.votes[t];
      var correct = vote === team.liarIndex;
      if (correct) state.scores[t] += 1;
      return { vote: vote, correct: correct };
    });
    state.phase = "result";
    render();
  }

  function endGame() {
    state.phase = "final";
    render();
  }

  function restart() {
    state.phase = "setup";
    state.teams = [];
    state.scores = [];
    state.round = 1;
    state.usedWords = [];
    render();
  }

  /* ---------- الشاشات ---------- */

  function render() {
    var screens = {
      setup: renderSetup,
      handoff: renderHandoff,
      reveal: renderReveal,
      vote: renderVote,
      result: renderResult,
      final: renderFinal
    };
    (screens[state.phase] || renderSetup)();
    window.scrollTo(0, 0);
  }

  function renderSetup() {
    ensureNames();
    var namesBlock = "";
    if (state.showNames) {
      var groups = [];
      for (var t = 0; t < state.teamCount; t++) {
        var inputs = [];
        for (var i = 0; i < state.playersPerTeam; i++) {
          inputs.push(
            '<input class="name-input" type="text" autocomplete="off" maxlength="14" ' +
            'data-team="' + t + '" data-player="' + i + '" ' +
            'placeholder="لاعب ' + toAr(i + 1) + '" value="' + esc(state.names[t][i]) + '" />'
          );
        }
        groups.push(
          '<div class="names-team"><h3>' + TEAM_LABELS[t] + "</h3>" + inputs.join("") + "</div>"
        );
      }
      namesBlock = '<div class="names" id="namesWrap">' + groups.join("") + "</div>";
    }

    app.innerHTML =
      '<section class="screen enter setup">' +
        '<header class="brand">' +
          '<div class="logo">' + MASK_SVG + '</div>' +
          "<h1>من الكاذب</h1>" +
          '<p class="sub">كل فريق ليه كلمة… وفيه كاذب واحد مش عارفها</p>' +
        "</header>" +

        '<div class="card">' +
          '<p class="field-label">عدد الفرق</p>' +
          '<div class="segmented">' +
            '<button data-action="teams" data-value="2" class="' + (state.teamCount === 2 ? "on" : "") + '">فريقين</button>' +
            '<button data-action="teams" data-value="3" class="' + (state.teamCount === 3 ? "on" : "") + '">تلات فرق</button>' +
          "</div>" +

          '<p class="field-label">عدد اللاعبين في كل فريق</p>' +
          '<div class="stepper">' +
            '<button data-action="minus" aria-label="أقل">−</button>' +
            "<output>" + toAr(state.playersPerTeam) + "</output>" +
            '<button data-action="plus" aria-label="أكتر">+</button>' +
          "</div>" +

          '<button class="ghost-toggle" data-action="toggle-names">' +
            (state.showNames ? "إخفاء الأسماء" : "أسماء اللاعبين (اختياري)") +
          "</button>" +
          namesBlock +
        "</div>" +

        '<button class="btn btn-primary" data-action="start">ابدأ اللعب</button>' +
        '<p class="foot">من غير حسابات ولا تسجيل، اللعبة كلها على الموبايل ده.</p>' +
      "</section>";
  }

  function renderHandoff() {
    var c = current();
    app.innerHTML =
      '<section class="screen enter handoff">' +
        '<div class="topbar">' +
          '<span class="pill">' + esc(c.team.name) + "</span>" +
          '<span class="pill ghost">جولة ' + toAr(state.round) + "</span>" +
        "</div>" +

        '<div class="handoff-body">' +
          '<p class="eyebrow">مرّر الموبايل لـ</p>' +
          '<h2 class="player-name">' + esc(c.player.name) + "</h2>" +
          '<p class="hint">محدش غير ' + esc(c.player.name) + " يبص على الشاشة.</p>" +
        "</div>" +

        '<button class="btn btn-primary" data-action="show">أنا ' + esc(c.player.name) + "، افتح</button>" +
        '<p class="foot">لاعب ' + toAr(state.turn + 1) + " من " + toAr(state.order.length) + "</p>" +
      "</section>";
  }

  function renderReveal() {
    var c = current();
    var body, cls, btnCls;
    if (c.isLiar) {
      cls = "reveal reveal-liar";
      btnCls = "btn btn-danger";
      body =
        '<div class="reveal-body">' +
          '<div class="liar-badge">' + MASK_SVG + '</div>' +
          '<h2 class="big-title">أنت الكاذب</h2>' +
          '<p class="lead">إنت الوحيد في فريقك اللي مش عارف الكلمة. خليك طبيعي، اسأل وأجاوب من غير ما حد يشك فيك.</p>' +
        "</div>";
    } else {
      cls = "reveal reveal-word";
      btnCls = "btn btn-primary";
      body =
        '<div class="reveal-body">' +
          '<p class="eyebrow">كلمة فريقك</p>' +
          '<h2 class="word">' + esc(c.team.word.w) + "</h2>" +
          '<p class="cat">' + esc(c.team.word.c) + "</p>" +
          '<div class="liar-box">' +
            '<span class="liar-box-label">الكاذب في فريقك هو</span>' +
            "<strong>" + esc(c.team.players[c.team.liarIndex].name) + "</strong>" +
          "</div>" +
        "</div>";
    }

    app.innerHTML =
      '<section class="screen enter ' + cls + '">' +
        '<div class="topbar">' +
          '<span class="pill">' + esc(c.team.name) + "</span>" +
          '<span class="pill ghost">' + esc(c.player.name) + "</span>" +
        "</div>" +
        body +
        '<button class="' + btnCls + '" data-action="hide">تمام، اخفي الشاشة</button>' +
        '<p class="foot">اقفل الشاشة قبل ما تمرّر الموبايل.</p>' +
      "</section>";
  }

  function renderVote() {
    var team = state.teams[state.voteIndex];
    var picked = state.votes[state.voteIndex];
    var options = team.players.map(function (p, i) {
      return (
        '<button class="option' + (picked === i ? " selected" : "") + '" ' +
        'data-action="pick" data-index="' + i + '">' + esc(p.name) + "</button>"
      );
    }).join("");

    var last = state.voteIndex + 1 === state.teams.length;
    app.innerHTML =
      '<section class="screen enter vote">' +
        '<div class="topbar">' +
          '<span class="pill">' + esc(team.name) + "</span>" +
          '<span class="pill ghost">فريق ' + toAr(state.voteIndex + 1) + " من " + toAr(state.teams.length) + "</span>" +
        "</div>" +

        '<div class="vote-body">' +
          '<h2 class="vote-title">مين الكاذب في ' + esc(team.name) + "؟</h2>" +
          '<p class="hint">اختاروا اسم واحد بعد ما كل الفريق خلص أسئلته.</p>' +
          '<div class="options">' + options + "</div>" +
        "</div>" +

        '<button class="btn btn-primary" data-action="confirm-vote"' + (picked === null ? " disabled" : "") + ">" +
          (last ? "شوف النتيجة" : "الفريق اللي بعده") +
        "</button>" +
      "</section>";
  }

  function renderResult() {
    var cards = state.teams.map(function (team, t) {
      var r = state.results[t];
      var voted = r.vote === null ? "بدون تصويت" : team.players[r.vote].name;
      return (
        '<div class="team-card ' + (r.correct ? "ok" : "no") + '">' +
          '<div class="team-card-head">' +
            '<span class="pill">' + esc(team.name) + "</span>" +
            '<span class="score">' + (r.correct ? "+١" : "+٠") + "</span>" +
          "</div>" +
          '<p class="kv"><span>الكلمة</span><strong>' + esc(team.word.w) + "</strong></p>" +
          '<p class="kv"><span>الكاذب</span><strong>' + esc(team.players[team.liarIndex].name) + "</strong></p>" +
          '<p class="kv"><span>تصويت الفريق</span><strong>' + esc(voted) + "</strong></p>" +
          '<p class="verdict">' + (r.correct ? "الفريق كشف الكاذب ✓" : "الفريق غلط ✗") + "</p>" +
        "</div>"
      );
    }).join("");

    var totals = state.teams.map(function (team, t) {
      return (
        '<div class="total">' +
          "<span>" + esc(team.name) + "</span>" +
          "<strong>" + toAr(state.scores[t]) + "</strong>" +
        "</div>"
      );
    }).join("");

    app.innerHTML =
      '<section class="screen enter result">' +
        '<div class="topbar">' +
          '<span class="pill">نتيجة جولة ' + toAr(state.round) + "</span>" +
        "</div>" +
        '<div class="cards">' + cards + "</div>" +
        '<div class="scoreboard"><p class="field-label">النقاط</p>' + totals + "</div>" +
        '<div class="actions">' +
          '<button class="btn btn-primary" data-action="next-round">جولة جديدة</button>' +
          '<button class="btn btn-ghost" data-action="end">إنهاء اللعبة</button>' +
        "</div>" +
      "</section>";
  }

  function renderFinal() {
    var ranked = state.teams
      .map(function (team, t) { return { name: team.name, score: state.scores[t] }; })
      .sort(function (a, b) { return b.score - a.score; });

    var top = ranked[0] ? ranked[0].score : 0;
    var winners = ranked.filter(function (r) { return r.score === top; });
    var rows = ranked.map(function (r, i) {
      return (
        '<div class="total' + (r.score === top ? " win" : "") + '">' +
          '<span class="rank">' + toAr(i + 1) + "</span>" +
          '<span class="name">' + esc(r.name) + "</span>" +
          "<strong>" + toAr(r.score) + "</strong>" +
        "</div>"
      );
    }).join("");

    var label = winners.length > 1 ? "تعادل" : "الفريق الفايز";
    var names = winners.map(function (w) { return w.name; }).join(" و ");

    app.innerHTML =
      '<section class="screen enter final">' +
        '<header class="brand">' +
          '<div class="logo">' + TROPHY_SVG + "</div>" +
          '<p class="eyebrow">' + label + "</p>" +
          '<h1 class="final-title">' + esc(names) + "</h1>" +
          '<p class="sub">' + toAr(state.round) + " جولة</p>" +
        "</header>" +
        '<div class="scoreboard">' + rows + "</div>" +
        '<button class="btn btn-primary" data-action="restart">لعبة جديدة</button>' +
      "</section>";
  }

  /* ---------- الأحداث ---------- */

  app.addEventListener("click", function (e) {
    var el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    if (locked() && el.getAttribute("data-action") !== "pick") return;
    var action = el.getAttribute("data-action");

    if (action === "teams") {
      state.teamCount = parseInt(el.getAttribute("data-value"), 10);
      render();
    } else if (action === "minus") {
      state.playersPerTeam = Math.max(2, state.playersPerTeam - 1);
      render();
    } else if (action === "plus") {
      state.playersPerTeam = Math.min(10, state.playersPerTeam + 1);
      render();
    } else if (action === "toggle-names") {
      state.showNames = !state.showNames;
      render();
    } else if (action === "start") {
      startGame();
    } else if (action === "show") {
      showCard();
    } else if (action === "hide") {
      hideCard();
    } else if (action === "pick") {
      pickVote(parseInt(el.getAttribute("data-index"), 10));
    } else if (action === "confirm-vote") {
      confirmVote();
    } else if (action === "next-round") {
      newRound();
    } else if (action === "end") {
      endGame();
    } else if (action === "restart") {
      restart();
    }
  });

  app.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.classList || !el.classList.contains("name-input")) return;
    var t = parseInt(el.getAttribute("data-team"), 10);
    var p = parseInt(el.getAttribute("data-player"), 10);
    if (!state.names[t]) state.names[t] = [];
    state.names[t][p] = el.value;
  });

  // منع تكبير الصفحة بالضغط المزدوج أثناء تمرير الموبايل
  document.addEventListener("dblclick", function (e) { e.preventDefault(); }, { passive: false });

  render();
})();
