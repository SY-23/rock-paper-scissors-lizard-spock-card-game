const DEBUG_GAME_AI = false;

// Konfiguration der zufälligen Spielstärke und der kontrollierten Fehlentscheidungen.
// Die Gewichte sind Prozentwerte und müssen zusammen genau 100 ergeben.
const DIFFICULTY_WEIGHTS = Object.freeze({
    easy: 20,
    normal: 40,
    hard: 30,
    expert: 10
});

// Fehlerhäufigkeit = Chance pro Computerzug, einen echten schlechteren Zug zu wählen.
// maxHeuristicLoss gilt nur innerhalb derselben Bewertungsart. Übergänge zwischen
// heuristischem Wert und sicherem Rundenergebnis werden separat über maxOutcomeDrop
// begrenzt, damit die +/-1000-Sicherheitsboni nicht wie normale Stichpunkte wirken.
const MOVE_QUALITY_CONFIG = Object.freeze({
    easy: Object.freeze({
        mistakeChance: 0.65,
        equivalentMoveChance: 0.70,
        equivalentScoreTolerance: 0.05,
        maxHeuristicLoss: 10,
        maxOutcomeDrop: 2
    }),
    normal: Object.freeze({
        mistakeChance: 0.30,
        equivalentMoveChance: 0.40,
        equivalentScoreTolerance: 0.05,
        maxHeuristicLoss: 3,
        maxOutcomeDrop: 1
    }),
    hard: Object.freeze({
        mistakeChance: 0.10,
        equivalentMoveChance: 0.20,
        equivalentScoreTolerance: 0.05,
        maxHeuristicLoss: 0.65,
        maxOutcomeDrop: 0
    })
});

function validateDifficultyWeights() {
    const entries = Object.entries(DIFFICULTY_WEIGHTS);
    const validEntries = entries.length > 0 && entries.every(([, weight]) =>
        Number.isFinite(weight) && weight >= 0
    );
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);

    if (!validEntries || total !== 100) {
        throw new Error(
            "Game-AI: DIFFICULTY_WEIGHTS muss aus nichtnegativen Zahlen bestehen und genau 100 ergeben."
        );
    }
}

validateDifficultyWeights();

function drawRoundDifficulty() {
    const roll = Math.random() * 100;
    let cumulativeWeight = 0;

    for (const [difficulty, weight] of Object.entries(DIFFICULTY_WEIGHTS)) {
        cumulativeWeight += weight;
        if (roll < cumulativeWeight) return difficulty;
    }

    // Durch die Validierung nur ein Sicherheitsfallback für Rundungsrandfälle.
    return "expert";
}

function getScoreBand(score) {
    // evaluateMatrix kennzeichnet sichere Rundenergebnisse mit +/-1000.
    // Zwischenwerte bleiben bewusst heuristisch und werden nicht als Garantien gelesen.
    if (score >= 900) return "guaranteed-win";
    if (score <= -900) return "guaranteed-loss";
    return "heuristic";
}

function getScoreBandRank(band) {
    if (band === "guaranteed-win") return 2;
    if (band === "heuristic") return 1;
    return 0;
}

function isAllowedSuboptimalMove(bestScore, candidateScore, config) {
    const bestBand = getScoreBand(bestScore);
    const candidateBand = getScoreBand(candidateScore);

    if (bestBand === candidateBand) {
        return bestScore - candidateScore <= config.maxHeuristicLoss;
    }

    const outcomeDrop = getScoreBandRank(bestBand) - getScoreBandRank(candidateBand);
    return outcomeDrop > 0 && outcomeDrop <= config.maxOutcomeDrop;
}

function chooseRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
}

function chooseWeightedSuboptimalMove(candidates, bestScore, config) {
    const weightedCandidates = candidates.map(candidate => {
        const sameBand = getScoreBand(candidate.score) === getScoreBand(bestScore);
        const outcomeDrop = getScoreBandRank(getScoreBand(bestScore)) -
            getScoreBandRank(getScoreBand(candidate.score));
        // Übergänge zwischen Sicherheitsklassen werden absichtlich stärker bestraft
        // als kleine Punktverluste innerhalb derselben Klasse.
        const severity = sameBand
            ? bestScore - candidate.score
            : config.maxHeuristicLoss + Math.max(1, outcomeDrop);
        return { candidate, weight: 1 / (1 + severity) };
    });

    const totalWeight = weightedCandidates.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const item of weightedCandidates) {
        roll -= item.weight;
        if (roll < 0) return item.candidate.move;
    }

    return weightedCandidates.at(-1).candidate.move;
}

function chooseMoveForDifficulty(scoredMoves, bestMove, bestScore, state) {
    const difficulty = currentDifficulty;
    const config = MOVE_QUALITY_CONFIG[difficulty];

    // Expert (sowie ein noch nicht gestarteter AI-Zustand) behält exakt die bisherige
    // Auswahl: erster Zug mit dem höchsten Score, Gleichstände bleiben unverändert.
    if (!config) return bestMove;

    // Vorauswahl taktisch zulässiger Karten.
    let eligibleMoves = scoredMoves;

    // Filter nur anwenden, wenn der Spieler vorgelegt hat.
    if (state.pendingCard?.player === "player") {
        const resultRanks = {
            computer: 2,
            draw: 1,
            player: 0
        };

        // Unmittelbares Stichresultat einer Computerkarte ermitteln.
        function getTrickRank(move) {
            const pairing = state.matrix.find(entry =>
                entry.computerId === move.id &&
                entry.playerId === state.pendingCard.id
            );

            return resultRanks[pairing.result];
        }

        // Stichresultat des von Minimax empfohlenen Zuges.
        const bestTrickRank = getTrickRank(bestMove);

        // Alternativen mit schlechterem Stichresultat ausschließen.
        eligibleMoves = scoredMoves.filter(candidate =>
            getTrickRank(candidate.move) >= bestTrickRank
        );
    }

    const worseMoves = eligibleMoves.filter(candidate =>
        candidate.score < bestScore - config.equivalentScoreTolerance &&
        isAllowedSuboptimalMove(bestScore, candidate.score, config)
    );

    if (
        worseMoves.length > 0 &&
        Math.random() < config.mistakeChance
    ) {
        return chooseWeightedSuboptimalMove(worseMoves, bestScore, config);
    }

    const equivalentMoves = eligibleMoves.filter(candidate =>
        bestScore - candidate.score <= config.equivalentScoreTolerance
    );

    if (
        equivalentMoves.length > 1 &&
        Math.random() < config.equivalentMoveChance
    ) {
        return chooseRandom(equivalentMoves).move;
    }

    return bestMove;
}

let currentDifficulty = null;
let currentPairingMatrix = [];

export function setPairingMatrix(matrix) {
  minimaxMemo.clear();
  currentPairingMatrix = Array.isArray(matrix) ? [...matrix] : [];

  if (currentPairingMatrix.length > 0) {
    currentDifficulty = drawRoundDifficulty();
    if (DEBUG_GAME_AI) {
      console.info("Game-AI: Schwierigkeitsgrad für diese Runde:", currentDifficulty);
    }
  } else {
    currentDifficulty = null;
  }

  analyzeMatrix(currentPairingMatrix);
}

export function removePlayedCardFromMatrix({ playedComputerId = null, playedPlayerId = null }) {
  currentPairingMatrix = currentPairingMatrix.filter((entry) => {
    if (playedComputerId !== null && entry.computerId === playedComputerId) {
      return false;
    }
    if (playedPlayerId !== null && entry.playerId === playedPlayerId) {
      return false;
    }
    return true;
  });

  analyzeMatrix(currentPairingMatrix);
  return currentPairingMatrix;
}

export function getPairingMatrix() {
  return currentPairingMatrix;
}

// gameAI.js
// Dieses Modul analysiert die Paarungsmatrix,
// ohne die Spielkarten zu verändern.

let aiMatrix = [];

// Zählt die Ergebnisse aus Sicht des Computers.
function countResults(entries) {
  const counts = {
    computerWins: 0,
    playerWins: 0,
    draws: 0
  };

  for (const entry of entries) {
    if (entry.result === "computer") {
      counts.computerWins++;
    } else if (entry.result === "player") {
      counts.playerWins++;
    } else if (entry.result === "draw") {
      counts.draws++;
    }
  }

  return counts;
}

// Erstellt ein Chancenprofil für jede Computerkarte.
function createComputerCardProfiles(entries) {
  const groups = new Map();

  // Paarungen nach der individuellen Karten-ID gruppieren.
  for (const entry of entries) {
    if (!groups.has(entry.computerId)) {
      groups.set(entry.computerId, []);
    }

    groups.get(entry.computerId).push(entry);
  }

  const profiles = [];

  // Jede Gruppe einzeln auswerten.
  for (const [computerId, pairings] of groups) {
    const counts = countResults(pairings);

    profiles.push({
      computerId,
      computerType: pairings[0].computerType,
      wins: counts.computerWins,
      losses: counts.playerWins,
      draws: counts.draws,
      balance: counts.computerWins - counts.playerWins,
      pairings: pairings.length
    });
  }

  return profiles;
}

// Einstiegspunkt: maingame.js ruft diese Funktion auf.
export function analyzeMatrix(matrix) {
  if (!Array.isArray(matrix)) {
    console.error("Game-AI: Erwartet wurde ein Array.");
    return null;
  }

  // Unabhängige Kopie der Paarungsdaten erstellen.
  aiMatrix = matrix.map(entry => ({ ...entry }));

  // Ungültige Vergleichsergebnisse erkennen.
  const invalid = aiMatrix.filter(entry =>
    !["computer", "player", "draw"].includes(entry.result)
  );

  if (invalid.length > 0) {
    console.error(
      "Game-AI: Ungültige Paarungsergebnisse:",
      invalid
    );
    return null;
  }

  // Gesamtergebnis berechnen.
  const counts = countResults(aiMatrix);

  const summary = {
    pairings: aiMatrix.length,
    computerWins: counts.computerWins,
    playerWins: counts.playerWins,
    draws: counts.draws
  };

  // Einzelprofile berechnen.
  const profiles = createComputerCardProfiles(aiMatrix);

  // Ergebnisse in der Konsole anzeigen.
  if (DEBUG_GAME_AI) {
    console.group("Game-AI: Analyse der Paarungsmatrix");

    console.log("Gesamtauswertung:");
    console.table([summary]);

    console.log("Chancenprofile der Computerkarten:");
    console.table(profiles);

    console.groupEnd();
  }

  return { summary, profiles };
}


const state = {
    matrix: [],
    computerScore: 0,
    playerScore: 0,
    startingPlayer: "computer",
    pendingCard: null
};

// Bewertungsfunktion für Minimax:
function evaluateMatrix(matrix, computerScore, playerScore) {
    const scoreDifference = computerScore - playerScore;

    // Keine Karten mehr: endgültiges Rundenergebnis
    if (matrix.length === 0) {
        if (scoreDifference > 0) return 1000 + scoreDifference;
        if (scoreDifference < 0) return -1000 + scoreDifference;
        return 0;
    }

    // Verbleibende Karten zählen
    const computerCards = new Set(
        matrix.map(entry => entry.computerId)
    );

    const playerCards = new Set(
        matrix.map(entry => entry.playerId)
    );

    // Bewertung nur nach vollständig beendeten Stichen
    if (computerCards.size !== playerCards.size) {
        throw new Error("Unvollständiger Stich im Bewertungszustand");
    }

    const remainingTricks = computerCards.size;

    // Bereits mathematisch entschiedene Runde
    if (scoreDifference > remainingTricks) {
        return 1000 + scoreDifference;
    }

    if (scoreDifference < -remainingTricks) {
        return -1000 + scoreDifference;
    }

    // Chancen der verbleibenden Karten auswerten
    const counts = countResults(matrix);

    const averageBalance =
        (counts.computerWins - counts.playerWins) / matrix.length;

    const futureValue = averageBalance * remainingTricks;

    return scoreDifference + futureValue;
}



export function simulateTrick(state, computerId, playerId) {

    const {
        matrix,
        computerScore,
        playerScore,
        startingPlayer
    } = state;

    if (!Array.isArray(matrix)) {
        throw new Error("Simulation: Ungültige Matrix.");
    }

    if (!["computer", "player"].includes(startingPlayer)) {
        throw new Error("Simulation: Ungültiger Startspieler.");
    }

    // Die Simulation beginnt nur vor einem vollständigen Stich.
    const computerCount = new Set(
        matrix.map(entry => entry.computerId)
    ).size;

    const playerCount = new Set(
        matrix.map(entry => entry.playerId)
    ).size;

    if (
        computerCount !== playerCount ||
        matrix.length !== computerCount * playerCount
    ) {
        throw new Error(
            "Simulation benötigt eine vollständige Paarungsmatrix."
        );
    }

    // Ergebnis der gewählten Kartenpaarung suchen.
    const pairing = matrix.find(entry =>
        entry.computerId === computerId &&
        entry.playerId === playerId
    );

    if (!pairing) {
        throw new Error(
            "Simulation: Gewählte Kartenpaarung existiert nicht."
        );
    }

    // Beide ausgespielten Karten aus der Matrix entfernen.
    const newMatrix = matrix.filter(entry =>
        entry.computerId !== computerId &&
        entry.playerId !== playerId
    );

    // Stichresultat berücksichtigen.
    const newComputerScore =
        computerScore + (pairing.result === "computer" ? 1 : 0);

    const newPlayerScore =
        playerScore + (pairing.result === "player" ? 1 : 0);

    // Nach jedem Stich wechselt der Startspieler.
    const nextStartingPlayer =
        startingPlayer === "computer" ? "player" : "computer";

    // Neuen, unabhängigen Spielzustand zurückgeben.
    return {
        matrix: newMatrix,
        computerScore: newComputerScore,
        playerScore: newPlayerScore,
        startingPlayer: nextStartingPlayer
    };
}


export function simulateMove(state, player, cardId) {

    if (!state || !Array.isArray(state.matrix)) {
        throw new Error("Simulation: Ungültiger Spielzustand.");
    }

    if (player !== "computer" && player !== "player") {
        throw new Error("Simulation: Ungültiger Spieler.");
    }

    if (!["computer", "player"].includes(state.startingPlayer)) {
        throw new Error("Simulation: Ungültiger Startspieler.");
    }

    // Prüfen, ob die gewählte Karte verfügbar ist.
    const possibleMoves = generatePossibleMoves(player, state.matrix);

    const selectedCard = possibleMoves.find(
        move => move.id === cardId
    );

    if (!selectedCard) {
        throw new Error(
            `Simulation: Karte ${cardId} ist für "${player}" nicht verfügbar.`
        );
    }

    const pendingCard = state.pendingCard ?? null;

    // FALL 1: Erste Karte eines Stichs
    if (pendingCard === null) {

        if (player !== state.startingPlayer) {
            throw new Error(
                `Simulation: "${state.startingPlayer}" muss beginnen.`
            );
        }

        return {
            ...state,
            pendingCard: {
                player,
                id: selectedCard.id,
                type: selectedCard.type
            }
        };
    }

    // FALL 2: Zweite Karte eines Stichs
    if (pendingCard.player !== state.startingPlayer) {
        throw new Error(
            "Simulation: Die vorgelegte Karte stammt nicht vom Startspieler."
        );
    }

    if (pendingCard.player === player) {
        throw new Error(
            `Simulation: "${player}" hat bereits eine Karte gespielt.`
        );
    }

    // Bestimmen, welche Karte zu welchem Spieler gehört.
    const computerId = player === "computer"
        ? cardId
        : pendingCard.id;

    const playerId = player === "player"
        ? cardId
        : pendingCard.id;

    // Vollständigen Stich simulieren.
    const nextState = simulateTrick(
        state,
        computerId,
        playerId
    );

    return {
        ...nextState,
        pendingCard: null
    };
}


export function generatePossibleMoves(player, matrix) {

    if (player !== "computer" && player !== "player") {
        throw new Error("Ungültiger Spieler.");
    }

    if (!Array.isArray(matrix)) {
        throw new Error("Ungültige Paarungsmatrix.");
    }

    const possibleMoves = [];
    const knownIds = new Set();

    for (const entry of matrix) {

        const id = player === "computer"
            ? entry.computerId
            : entry.playerId;

        const type = player === "computer"
            ? entry.computerType
            : entry.playerType;

        // Jede physische Karte nur einmal aufnehmen.
        if (!knownIds.has(id)) {

            possibleMoves.push({ id, type });
            knownIds.add(id);

        }
    }

    return possibleMoves;
}

// Beginn minimax algorythmus:


 // Beginn Minimax-Algorithmus:

const minimaxMemo = new Map();

function getActingPlayer(state) {
    if (state.pendingCard) {
        return state.pendingCard.player === "computer"
            ? "player" : "computer";
    }
    return state.startingPlayer;
}


// Dynamische Suchtiefe in vollständigen Stichen.
function getSearchDepth(remainingTricks) {
    if (remainingTricks <= 6) return remainingTricks;
    if (remainingTricks <= 9) return 3;
    return 2;
}


// Strategisch identische Karten nur einmal untersuchen.
function getStrategicMoves(player, matrix) {
    const moves = generatePossibleMoves(player, matrix);
    const knownTypes = new Set();

    return moves.filter(move => {
        if (knownTypes.has(move.type)) return false;

        knownTypes.add(move.type);
        return true;
    });
}


// Eindeutigen Schlüssel für einen Spielzustand erstellen.
function createMemoKey(state, depth) {
    const computerTypes = generatePossibleMoves(
        "computer", state.matrix
    ).map(move => move.type).sort();

    const playerTypes = generatePossibleMoves(
        "player", state.matrix
    ).map(move => move.type).sort();

    return JSON.stringify([
        computerTypes,
        playerTypes,
        state.computerScore - state.playerScore,
        state.startingPlayer,
        state.pendingCard?.player ?? null,
        state.pendingCard?.type ?? null,
        depth
    ]);
}


// Rekursiver Minimax-Algorithmus.
function minimax(state, depth) {

    // Nur abgeschlossene Stiche bewerten.
    if (
        state.matrix.length === 0 ||
        (depth <= 0 && !state.pendingCard)
    ) {
        return evaluateMatrix(
            state.matrix,
            state.computerScore,
            state.playerScore
        );
    }

    // Prüfen, ob der Zustand bereits berechnet wurde.
    const key = createMemoKey(state, depth);

    if (minimaxMemo.has(key)) {
        return minimaxMemo.get(key);
    }

    // Den tatsächlich handelnden Spieler bestimmen.
    const actor = getActingPlayer(state);
    const maximizing = actor === "computer";

    const moves = getStrategicMoves(actor, state.matrix);

    let bestScore = maximizing ? -Infinity : Infinity;

    for (const move of moves) {

        const nextState = simulateMove(
            state, actor, move.id
        );

        // Tiefe nur nach einem vollständigen Stich reduzieren.
        const nextDepth = depth - (state.pendingCard ? 1 : 0);

        const score = minimax(nextState, nextDepth);

        bestScore = maximizing
            ? Math.max(bestScore, score)
            : Math.min(bestScore, score);
    }

    // Ergebnis für spätere Berechnungen speichern.
    minimaxMemo.set(key, bestScore);

    return bestScore;
}


// Schnittstelle zur tatsächlichen GameEngine.
export function chooseBestComputerMove(state) {

    if (state.matrix.length === 0) return null;

    if (getActingPlayer(state) !== "computer") {
        throw new Error("Game-AI: Der Computer ist nicht am Zug.");
    }

    const remainingTricks = generatePossibleMoves(
        "computer", state.matrix
    ).length;

    const depth = getSearchDepth(remainingTricks);
    const moves = getStrategicMoves("computer", state.matrix);

    let bestMove = null;
    let bestScore = -Infinity;
    const scoredMoves = [];

    const startTime = performance.now();

    for (const move of moves) {

        const nextState = simulateMove(
            state, "computer", move.id
        );

        const nextDepth = depth - (state.pendingCard ? 1 : 0);
        const score = minimax(nextState, nextDepth);
        scoredMoves.push({ move, score });

        // Striktes > erhält für Expert das bisherige Tie-Breaking-Verhalten:
        // bei identischen Bewertungen bleibt der zuerst untersuchte Zug gewählt.
        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }

    const selectedMove = chooseMoveForDifficulty(
        scoredMoves,
        bestMove,
        bestScore,
        state
    );
    const selectedScore = scoredMoves.find(item => item.move === selectedMove)?.score;

    if (DEBUG_GAME_AI) {
        console.log("Game-AI: Minimax", {
            remainingTricks,
            depth,
            difficulty: currentDifficulty ?? "expert",
            bestMove,
            bestScore,
            selectedMove,
            selectedScore,
            cachedStates: minimaxMemo.size,
            durationMs: Math.round(performance.now() - startTime)
        });
    }

    return selectedMove;
}
