// حالة التطبيق (State)
let tournamentState = {
  isActive: false,
  type: "single",
  size: 16,
  pendingPlayers: [], // القائمة الجديدة الخاصة بالقرعة
  winnersBracket: [],
  losersBracket: [],
  grandFinal: [],
  champion: null,
  history: [],
};

// تحميل البيانات عند فتح الصفحة
window.onload = () => {
  const savedData = localStorage.getItem("tournamentState");
  if (savedData) {
    tournamentState = JSON.parse(savedData);
    if (tournamentState.isActive) {
      renderAllBrackets();
    }
  }
};

// حفظ البيانات
function saveState() {
  localStorage.setItem("tournamentState", JSON.stringify(tournamentState));
}

// مسح البطولة
function clearTournament() {
  if (confirm("هل أنت متأكد من مسح البطولة الحالية؟")) {
    localStorage.removeItem("tournamentState");
    location.reload();
  }
}

// إنشاء بطولة جديدة
function generateTournament() {
  const size = parseInt(document.getElementById("bracket-size").value);
  const type = document.getElementById("bracket-type").value;
  const rawNames = document.getElementById("participants").value.split("\n");

  let players = rawNames
    .map((name) => name.trim())
    .filter((name) => name !== "");

  if (players.length === 0) return alert("أدخل الأسماء أولاً!");
  if (players.length > size)
    return alert(`الأسماء (${players.length}) أكثر من حجم البطولة (${size})`);

  // === تصفير الحالة بالكامل قبل بدء بطولة جديدة ===
  tournamentState = {
    isActive: false,
    type: type,
    size: size,
    pendingPlayers: [],
    winnersBracket: [],
    losersBracket: [],
    grandFinal: [],
    champion: null, // تصفير البطل السابق
    history: [], // تصفير خطوات التراجع السابقة
  };
  // ================================================

  // إكمال العدد بـ BYE
  while (players.length < size) {
    players.push("BYE");
  }

  // نحتفظ بالأسماء في قائمة الانتظار للسحب العشوائي لاحقاً
  tournamentState.pendingPlayers = [...players];

  // بناء الهياكل بناءً على نوع البطولة وحجمها وتكون البداية فارغة
  buildWinnersBracket(size);
  if (type === "double") {
    buildLosersBracket(size);
    buildGrandFinal();
  }

  // تفعيل البطولة
  tournamentState.isActive = true;

  // حفظ في Local Storage ورسم الواجهة
  saveState();
  renderAllBrackets();
}

function buildWinnersBracket(size) {
  let bracket = [];
  const totalRounds = Math.log2(size);

  let firstRound = [];
  for (let i = 0; i < size; i += 2) {
    firstRound.push({
      p1: null, // تبدأ فارغة لتعبئتها من القرعة
      p2: null,
      winner: null,
      loser: null,
    });
  }
  bracket.push(firstRound);

  for (let r = 1; r < totalRounds; r++) {
    let round = [];
    for (let m = 0; m < size / Math.pow(2, r + 1); m++) {
      round.push({ p1: null, p2: null, winner: null, loser: null });
    }
    bracket.push(round);
  }
  tournamentState.winnersBracket = bracket;
}

function buildLosersBracket(size) {
  let bracket = [];
  const winnerRounds = Math.log2(size);
  const loserRounds = (winnerRounds - 1) * 2;

  let matchesCount = size / 4;

  for (let r = 0; r < loserRounds; r++) {
    let round = [];
    for (let m = 0; m < matchesCount; m++) {
      round.push({ p1: null, p2: null, winner: null, loser: null });
    }
    bracket.push(round);

    // في شجرة الخاسرين، عدد المباريات يقل كل دورين وليس كل دور
    if (r % 2 !== 0) {
      matchesCount /= 2;
    }
  }
  tournamentState.losersBracket = bracket;
}

function buildGrandFinal() {
  tournamentState.grandFinal = [
    [{ p1: null, p2: null, winner: null, loser: null, isReset: false }],
  ];
}

function startGrandFinalReset(firstMatch) {
  if (!tournamentState.grandFinal[1]) {
    tournamentState.grandFinal.push([
      {
        p1: firstMatch.p1,
        p2: firstMatch.p2,
        winner: null,
        loser: null,
        isReset: true,
      },
    ]);
  } else {
    const resetMatch = tournamentState.grandFinal[1][0];
    resetMatch.p1 = firstMatch.p1;
    resetMatch.p2 = firstMatch.p2;
    resetMatch.winner = null;
    resetMatch.loser = null;
    resetMatch.isReset = true;
  }
}

// ----------------------------------------------------
// دوال عجلة القرعة (Spin)
// ----------------------------------------------------
let spinInterval;
let selectedPendingIndex = -1;

function startSpin() {
  if (!tournamentState.pendingPlayers || tournamentState.pendingPlayers.length === 0) return;
  
  const spinBtn = document.getElementById("spin-btn");
  const confirmBtn = document.getElementById("confirm-spin-btn");
  const spinResult = document.getElementById("spin-result");

  spinBtn.disabled = true;
  confirmBtn.classList.add("hidden");

  let ticks = 0;
  // تأثير تقليب الأسماء
  spinInterval = setInterval(() => {
      const randomIndex = Math.floor(Math.random() * tournamentState.pendingPlayers.length);
      spinResult.textContent = tournamentState.pendingPlayers[randomIndex];
      ticks++;

      if (ticks > 15) { // إيقاف الـ Spin بعد 15 لفة سريعة
          clearInterval(spinInterval);
          selectedPendingIndex = randomIndex;
          confirmBtn.classList.remove("hidden");
      }
  }, 100);
}

function confirmSpin() {
  // سحب اللاعب من القائمة وحذفه منها حتى لا يظهر مجدداً
  const player = tournamentState.pendingPlayers.splice(selectedPendingIndex, 1)[0];
  
  // إعادة ضبط الواجهة
  document.getElementById("spin-result").textContent = "؟";
  document.getElementById("confirm-spin-btn").classList.add("hidden");
  document.getElementById("spin-btn").disabled = false;

  // وضع اللاعب في أول مكان فارغ
  placePlayerInBracket(player);

  // التحقق مما إذا انتهت القرعة
  if (tournamentState.pendingPlayers.length === 0) {
      document.getElementById("spin-section").classList.add("hidden");
      // بعد نزول جميع الأسماء، نقوم بمعالجة الـ BYE تلقائياً
      processByesInWinners();
  }

  saveState();
  renderAllBrackets();
}

function placePlayerInBracket(playerName) {
  const firstRound = tournamentState.winnersBracket[0];
  for (let i = 0; i < firstRound.length; i++) {
      if (!firstRound[i].p1) {
          firstRound[i].p1 = playerName;
          return;
      }
      if (!firstRound[i].p2) {
          firstRound[i].p2 = playerName;
          return;
      }
  }
}
// ----------------------------------------------------

function processByesInWinners() {
  tournamentState.winnersBracket[0].forEach((match, matchIndex) => {
    if (match.p1 === "BYE" && match.p2 !== "BYE")
      advancePlayer("winners", 0, matchIndex, match.p2, match.p1);
    else if (match.p2 === "BYE" && match.p1 !== "BYE")
      advancePlayer("winners", 0, matchIndex, match.p1, match.p2);
    else if (match.p1 === "BYE" && match.p2 === "BYE")
      advancePlayer("winners", 0, matchIndex, "BYE", "BYE");
  });
}

function undoLastAction() {
  if (tournamentState.history && tournamentState.history.length > 0) {
    // استرجاع آخر حالة محفوظة
    let previousState = tournamentState.history.pop();

    // الاحتفاظ بباقي التاريخ حتى نتمكن من التراجع أكثر من مرة
    previousState.history = tournamentState.history;

    tournamentState = previousState; // تطبيق الحالة القديمة
    saveState();
    renderAllBrackets();
  } else {
    alert("لا يوجد خطوات سابقة للتراجع عنها!");
  }
}

// دالة متقدمة للتعامل مع الفوز والخسارة وتوجيه اللاعبين
function advancePlayer(
  bracketType,
  roundIndex,
  matchIndex,
  winnerName,
  loserName,
) {
  // 1. تسجيل الحالة الحالية (Snapshot) من أجل ميزة التراجع (Undo)
  let currentStateCopy = JSON.parse(JSON.stringify(tournamentState));
  currentStateCopy.history = []; // تفريغ التاريخ لتجنب تضخم حجم البيانات (Memory Leak)
  tournamentState.history.push(currentStateCopy);

  // 2. تحديد الشجرة المستهدفة والمباراة الحالية
  let bracket =
    bracketType === "grandFinal"
      ? tournamentState.grandFinal
      : tournamentState[
          bracketType === "winners" ? "winnersBracket" : "losersBracket"
        ];

  let match = bracket[roundIndex][matchIndex];
  match.winner = winnerName;
  match.loser = loserName;

  // 3. معالجة التصعيد بناءً على المرحلة
  if (bracketType === "grandFinal") {
    if (!match.isReset) {
      if (winnerName === match.p1) {
        tournamentState.champion = winnerName;
      } else if (winnerName === match.p2) {
        startGrandFinalReset(match);
        tournamentState.champion = null;
      }
    } else {
      tournamentState.champion = winnerName;
    }
  } else {
    const nextRoundIndex = roundIndex + 1;

    if (nextRoundIndex < bracket.length) {
      // ب) لا يزال هناك أدوار متبقية في الشجرة الحالية
      const nextMatchIndex = Math.floor(matchIndex / 2);
      const isPlayer1 = matchIndex % 2 === 0;

      // حساب مكان اللاعب في الدور القادم (الخوارزمية تختلف قليلاً في شجرة الخاسرين)
      let targetMatchIndex =
        bracketType === "losers" && roundIndex % 2 === 0
          ? matchIndex
          : nextMatchIndex;
      let targetSlot =
        isPlayer1 || (bracketType === "losers" && roundIndex % 2 === 0)
          ? "p1"
          : "p2";

      // نقل الفائز للمكان الجديد
      bracket[nextRoundIndex][targetMatchIndex][targetSlot] = winnerName;

      // فحص أوتوماتيكي للمباراة القادمة (إذا واجه الفائز BYE يتم تصعيده فوراً)
      setTimeout(
        () => checkAutoAdvance(bracketType, nextRoundIndex, targetMatchIndex),
        50,
      );
    } else {
      // ج) وصلنا لنهاية الشجرة الحالية (نهائي الفائزين أو نهائي الخاسرين)
      if (tournamentState.type === "single" && bracketType === "winners") {
        // في نظام خروج المغلوب: بطل الفائزين هو بطل البطولة
        tournamentState.champion = winnerName;
      } else if (tournamentState.type === "double") {
        // في نظام الفرصتين: الفائز يذهب للنهائي الكبير (Grand Final)
        let slot = bracketType === "winners" ? "p1" : "p2";
        tournamentState.grandFinal[0][0][slot] = winnerName;
      }
    }

    // 4. توجيه الخاسر لشجرة الخاسرين (فقط في نظام Double Elimination ومن شجرة Winners)
    // لاحظ أننا نسمح للـ "BYE" بالنزول كخاسر لكي يتم حله أوتوماتيكياً في شجرة الخاسرين
    if (tournamentState.type === "double" && bracketType === "winners") {
      dropLoserToBracket(roundIndex, matchIndex, loserName);
    }
  }

  // 5. حفظ البيانات في الـ Local Storage وتحديث واجهة المستخدم
  saveState();
  renderAllBrackets();
}

function checkAutoAdvance(bracketType, roundIndex, matchIndex) {
  let bracket =
    tournamentState[
      bracketType === "winners" ? "winnersBracket" : "losersBracket"
    ];
  let match = bracket[roundIndex][matchIndex];

  // لو الماتش فيه طرفين ومفيش فائز لسه
  if (match && match.p1 && match.p2 && !match.winner) {
    if (match.p1 === "BYE" && match.p2 !== "BYE") {
      advancePlayer(bracketType, roundIndex, matchIndex, match.p2, "BYE");
    } else if (match.p2 === "BYE" && match.p1 !== "BYE") {
      advancePlayer(bracketType, roundIndex, matchIndex, match.p1, "BYE");
    } else if (match.p1 === "BYE" && match.p2 === "BYE") {
      advancePlayer(bracketType, roundIndex, matchIndex, "BYE", "BYE");
    }
  }
}

function dropLoserToBracket(winnerRoundIndex, matchIndex, loserName) {
  let targetLoserRound = winnerRoundIndex === 0 ? 0 : winnerRoundIndex * 2 - 1;
  let bracket = tournamentState.losersBracket;

  if (winnerRoundIndex === 0) {
    let targetMatchIndex = Math.floor(matchIndex / 2);
    let targetSlot = matchIndex % 2 === 0 ? "p1" : "p2";
    bracket[targetLoserRound][targetMatchIndex][targetSlot] = loserName;

    setTimeout(
      () => checkAutoAdvance("losers", targetLoserRound, targetMatchIndex),
      50,
    );
  } else {
    let targetMatchIndex = matchIndex;
    bracket[targetLoserRound][targetMatchIndex].p2 = loserName;

    setTimeout(
      () => checkAutoAdvance("losers", targetLoserRound, targetMatchIndex),
      50,
    );
  }
}

// دوال الرسم (Rendering)
function renderAllBrackets() {
  // إظهار أو إخفاء قسم القرعة بناءً على وجود لاعبين في الانتظار
  const spinSection = document.getElementById("spin-section");
  if (spinSection) {
      if (tournamentState.pendingPlayers && tournamentState.pendingPlayers.length > 0) {
          spinSection.classList.remove("hidden");
      } else {
          spinSection.classList.add("hidden");
      }
  }

  renderBracketDOM(
    tournamentState.winnersBracket,
    "winners-bracket",
    "winners",
  );

  if (tournamentState.type === "double") {
    document.getElementById("losers-section").classList.remove("hidden");
    document.getElementById("grand-final-section").classList.remove("hidden");
    renderBracketDOM(tournamentState.losersBracket, "losers-bracket", "losers");
    renderBracketDOM(
      tournamentState.grandFinal,
      "grand-final-bracket",
      "grandFinal",
    );
  } else {
    document.getElementById("losers-section").classList.add("hidden");
    document.getElementById("grand-final-section").classList.add("hidden");
  }

  // رسم البطل إذا كان موجوداً
  renderChampion();
}

// دالة جديدة لرسم البطل
function renderChampion() {
  const championSection = document.getElementById("champion-section");
  const championContainer = document.getElementById("champion-container");

  if (tournamentState.champion) {
    championSection.classList.remove("hidden");
    championContainer.innerHTML = `
            <div class="champion-box">
                <span class="champion-tag">Winner</span>
                ${tournamentState.champion}
            </div>
        `;
  } else {
    championSection.classList.add("hidden");
    championContainer.innerHTML = "";
  }
}

function renderBracketDOM(bracketData, containerId, bracketType) {
  const container = document.getElementById(containerId);
  container.innerHTML = "";

  bracketData.forEach((round, roundIndex) => {
    const roundDiv = document.createElement("div");
    roundDiv.className = "round";

    round.forEach((match, matchIndex) => {
      const matchDiv = document.createElement("div");
      matchDiv.className = "match";

      const p1Div = createPlayerElement(
        match.p1,
        match,
        roundIndex,
        matchIndex,
        bracketType,
      );
      const p2Div = createPlayerElement(
        match.p2,
        match,
        roundIndex,
        matchIndex,
        bracketType,
      );

      matchDiv.appendChild(p1Div);
      matchDiv.appendChild(p2Div);
      roundDiv.appendChild(matchDiv);
    });

    container.appendChild(roundDiv);
  });
}

function createPlayerElement(
  playerName,
  match,
  roundIndex,
  matchIndex,
  bracketType,
) {
  const div = document.createElement("div");
  div.className = "player";

  if (!playerName) {
    div.textContent = "---";
    div.classList.add("empty");
  } else {
    div.textContent = playerName;
    if (playerName === "BYE") {
      div.classList.add("bye");
    } else if (playerName === match.winner) {
      div.classList.add("winner");
    } else if (match.winner !== null) {
      div.classList.add("loser"); // الخاسر يأخذ التنسيق الباهت
    }

    // إمكانية الضغط إذا لم تكن المباراة قد انتهت
    if (playerName !== "BYE" && !match.winner && match.p1 && match.p2) {
      div.onclick = () => {
        const loserName = playerName === match.p1 ? match.p2 : match.p1;
        advancePlayer(
          bracketType,
          roundIndex,
          matchIndex,
          playerName,
          loserName,
        );
      };
    }
  }
  return div;
}