# Rock–Paper–Scissors–Lizard–Spock – The Card Game

A browser-based strategic card game that translates the extended hand game **Rock–Paper–Scissors–Lizard–Spock** into an eleven-trick card duel against a strategic computer opponent.

This project was developed as a technical work sample for software development (Fachinformatiker für Anwendungsentwicklung / FIAE), focusing on clean modular vanilla JavaScript, consistent game state management, and a custom Minimax game AI without external frameworks or libraries.

> **Live Demo (GitHub Pages):** _Link will be added here once GitHub Pages is enabled (e.g. `https://<username>.github.io/<repository>/`)._

### Game Interface
![Game Interface](screenshot1.png)

---

## Project Goal

This project demonstrates core software engineering concepts in a self-contained client-side web application:

- Modeling multi-level game rules (trick → round → match)
- Building a strategic game AI with Minimax search, memoization, dynamic depth, and controlled difficulty levels
- Managing asynchronous UI transitions safely with explicit timeout tracking and session guards
- Separating game logic, AI evaluation, UI rendering, and website layout cleanly across ES modules and stylesheets
- Providing a clear, user-centered rules guide (`about.html`) alongside the playable desktop application

---

## Game Concept

This card game is inspired by the Rock-Paper-Scissors-Lizard-Spock variant created by Sam Kass and Karen Bryla. Its card-based gameplay, trick-taking mechanics and computer opponent were developed independently for this project.

Each match is played between a human player and a computer opponent across three hierarchical levels: **trick**, **round**, and **match**.

1. **Initiative Duel:** At the start of each round, the player chooses one of the five symbols against a random computer choice. The winner plays the first card of Trick 1. Ties are repeated.
2. **Random Card Generation & Preview:** Unlike fixed-deck card games, 22 cards are randomly generated from the five card types at the beginning of every round. Any symbol may appear multiple times or not at all. All 22 cards are displayed face up during an untimed preview phase before being assigned.
3. **Shuffle & Deal:** Pressing **Next** shuffles all 22 cards together and deals 11 visible cards to the player and 11 hidden cards to the computer.
4. **Playing Tricks:** Both sides play one card per trick according to standard Rock–Paper–Scissors–Lizard–Spock rules (identical cards tie). The starting player alternates after every trick, regardless of who won the previous trick. All played cards remain visible on the board until the round ends.
5. **Winning Rounds & the Match:** After 11 tricks, the side with more trick wins takes the round (rounds can also end in a draw). The first side to win **three rounds** wins the match.

| Card | Beats | Loses to |
| :--- | :--- | :--- |
| **Rock** | Scissors, Lizard | Paper, Spock |
| **Paper** | Rock, Spock | Scissors, Lizard |
| **Scissors** | Paper, Lizard | Rock, Spock |
| **Lizard** | Paper, Spock | Rock, Scissors |
| **Spock** | Rock, Scissors | Paper, Lizard |

---

## Strategic Game AI

The computer opponent in `scripts/gameAI.js` evaluates moves strategically rather than playing randomly:

- **121-Entry Pairing Matrix:** At the start of each round, all 11 × 11 possible card pairings between both hands are mapped with individual card IDs, card types, and outcomes (win/loss/tie). Per-card opportunity profiles are derived from this matrix, which is updated after every played card.
- **Information Model:** The AI operates on a complete internal representation of both hands, while the human player sees only their own hand and the cards already played after the preview phase.
- **Recursive Minimax Search:** Simulates future trick sequences for both leading and responding positions, using a heuristic state evaluation when search depth is reached and exact outcome evaluation in the endgame.
- **Dynamic Search Depth:**
  - 10–11 tricks remaining: depth of 2 complete tricks
  - 7–9 tricks remaining: depth of 3 complete tricks
  - 1–6 tricks remaining: full endgame calculation
- **Performance Optimizations:** Memoization caches previously evaluated game states, and strategically identical card types in a hand are grouped so duplicate branches are only explored once.
- **Weighted Per-Round Difficulty:** At the start of each round, the AI's playing strength is randomly selected using weighted probabilities (**Easy 20%**, **Normal 40%**, **Hard 30%**, **Expert 10%**). Controlled suboptimal choices are applied only after Minimax evaluation.
- **Tactical Safeguard Filter:** When responding to a card already played by the human player, the AI excludes difficulty-based alternatives that would produce a worse immediate trick outcome than the Minimax-recommended move.

---

## Technical Architecture & Features

- **Zero Dependencies:** Implemented exclusively with Vanilla JavaScript (ES Modules), HTML5, and CSS3 — runs completely client-side and is ready for GitHub Pages.
- **Modular Structure:** Clear separation of concerns across `ui.js`, `prelimgame.js`, `maingame.js`, and `gameAI.js`, plus separate stylesheets for the game board (`cardgame.css`) and website shell (`website.css`).
- **Hardened Asynchronous State Control:** All delayed transitions (initiative duel reveals, temporary info messages, trick evaluations, round transitions, and state checks) are tracked via explicit timeout IDs (`clearTimeout()`) and protected with generation/session counters (`prelimSessionId`, `gameSessionId`). Confirming **New Game** mid-transition cleanly aborts pending callbacks and restores a consistent initial state.
- **Input Safeguards:** Prevents premature or duplicate user actions during timed pauses and game phase transitions, including protection against repeated premature clicks on **Next**.
- **Desktop-Focused Layout & Illustrated Guide:** The card table is mounted inside a dedicated `#game-root` container within a classic felt-and-ivory desktop website shell. An illustrated English game guide (`about.html`) opens in a separate tab so players can check rules and inspect the high-resolution card artwork without losing match progress.

- **Legal Information Pages:** A German legal notice (`impressum.html`) and privacy policy (`datenschutz.html`) are linked from the game and guide. Links from the game open in separate tabs to preserve match progress.

### User Interface & Controls

- **Centralized Instruction Board:** Displays context-sensitive game instructions that guide the player through every phase of a match.
- **Detailed Scoreboard:** Tracks wins, losses, and ties separately for both tricks and rounds.
- **Controlled Match Restart:** A **New Game** button with a confirmation dialog allows players to cancel a running match and restart cleanly at any time.
- **Phase-Specific Initiative Controls:** The five initiative duel buttons are automatically shown only during the initiative phase and hidden once cards are in play.

---

## Technologies

- Vanilla JavaScript (ES Modules)
- HTML5
- CSS3
- Git & GitHub (prepared for GitHub Pages)

---

## Installation / Running Locally

1. Clone the repository or download it as a ZIP archive.
2. Open the project folder in a code editor such as VS Code.
3. Start a local web server (for example with the VS Code **Live Server** extension, or `python3 -m http.server`) — ES modules require serving over HTTP rather than opening `index.html` via `file://`.
4. Open the local URL in a desktop browser.

---

## Project Structure

```text
rock-paper-scissors-lizard-spock-card-game/
├── images/
│   ├── about/
│   │   ├── card-back.png      # High-resolution card artwork for about.html
│   │   ├── lizard.png
│   │   ├── paper.png
│   │   ├── rock.png
│   │   ├── scissors.png
│   │   └── spock.png
│   ├── favicon.png            # Website favicon (32 × 32 px)
│   ├── card-back.png          # 80 × 100 px card assets used on the game board
│   ├── lizard.png
│   ├── paper.png
│   ├── rock.png
│   ├── scissors.png
│   └── spock.png
├── scripts/
│   ├── gameAI.js              # Pairing matrix, Minimax search, difficulty & tactical filter
│   ├── maingame.js            # Dealing, trick/round/match flow, scorekeeping, full reset
│   ├── prelimgame.js          # Initiative duel, 22-card generation, preview phase
│   └── ui.js                  # Game UI template (#game-root), DOM rendering & controls
├── styles/
│   ├── cardgame.css           # Fixed desktop card table layout & color variables
│   └── website.css            # Website shell (index.html) & information pages (about.html)
├── about.html                 # Illustrated English game guide
├── index.html                 # Main playable game page
├── impressum.html             # German legal notice
├── datenschutz.html           # German privacy policy
├── README.md
├── screenshot1.png
├── screenshot2.png
└── screenshot3.png
```

---

## Screenshots

### Initiative Duel
![Initiative Duel](screenshot2.png)

### Gameboard
![Gameboard](screenshot3.png)

---

## Possible Future Improvements

- Optional sound effects
- Extended match statistics

---

## Author

Serkan Yanilmaz
