# Rock–Paper–Scissors–Lizard–Spock – The Card Game

A strategic browser card game that transforms the extended Rock–Paper–Scissors–Lizard–Spock hand game into an eleven-trick card duel against a custom Minimax computer opponent.

## [▶ PLAY THE LIVE GAME](https://sy-23.github.io/rock-paper-scissors-lizard-spock-card-game/)

**Available now on GitHub Pages — no installation, account or build process required.**  
Designed for desktop browsers. [Read the illustrated game guide](https://sy-23.github.io/rock-paper-scissors-lizard-spock-card-game/about.html).

**Vanilla JavaScript (ES modules) · HTML5 · CSS3 · Minimax · GitHub Pages**

### Game Interface

![Game interface before starting a match](screenshot1.png)

## Technical Highlights

- **Strategic game AI:** custom Minimax search, a dynamic pairing matrix, memoization and adaptive search depth.
- **Controlled difficulty:** weighted per-round difficulty and a tactical safeguard against inferior immediate responses.
- **Game state management:** multi-level scoring, alternating initiative and session-safe asynchronous transitions.
- **Modular architecture:** separate responsibilities for the interface, round preparation, main game and AI.
- **Complete web application:** illustrated rules, desktop interface and public deployment without external runtime dependencies.

---

## Project Goal & Evolution

I started this project as a JavaScript learning exercise and technical work sample for application development (Fachinformatiker für Anwendungsentwicklung / FIAE). My initial goal was to translate a complex set of card game rules into a consistent program structure, with distinct states for tricks, rounds and matches.

Once the basic game logic was working, I extended the original rule-based prototype into a strategic game. The computer's random card selection in the main game was replaced with Minimax-based decision-making. I then integrated the game into a standalone website, developed an illustrated game guide and addressed state-management issues before publishing the finished desktop application on GitHub Pages.

The project evolved from an exercise in implementing rules into an exploration of algorithm design, computational trade-offs, software architecture and the process of turning a prototype into a usable application.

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

The computer opponent in [`scripts/gameAI.js`](scripts/gameAI.js) evaluates moves strategically rather than playing randomly:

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


### Adaptive search: balancing computational cost and playing strength

A full search at the beginning of a round would be computationally expensive for a browser game: both players have eleven cards, and each simulated trick introduces further choices. As the hands shrink, the search space becomes smaller, allowing a deeper look ahead and eventually an exact endgame search.

```mermaid
flowchart TB
    subgraph EARLY["Early game · 10–11 tricks left"]
        direction TB
        E0["Current state"] --> E1((·))
        E0 --> E2((·))
        E1 --> E3((·))
        E1 --> E4((·))
        E2 --> E5((·))
        E3 --> EH["Heuristic evaluation · depth 2"]
        E4 --> EH["Heuristic evaluation · depth 2"]
        E5 --> EH["Heuristic evaluation · depth 2"]
    end
    subgraph MID["Midgame · 7–9 tricks left"]
        direction TB
        M0["Current state"] --> M1((·))
        M0 --> M2((·))
        M1 --> M3((·))
        M1 --> M4((·))
        M2 --> M5((·))
        M3 --> M6((·))
        M3 --> M7((·))
        M4 --> M8((·))
        M5 --> M9((·))
        M6 --> MH["Heuristic evaluation · depth 3"]
        M7 --> MH["Heuristic evaluation · depth 3"]
        M8 --> MH["Heuristic evaluation · depth 3"]
        M9 --> MH["Heuristic evaluation · depth 3"]
    end
    subgraph ENDGAME["Endgame · 1–6 tricks left"]
        direction TB
        F0["Current state"] --> F1((·))
        F0 --> F2((·))
        F1 --> F3((·))
        F1 --> F4((·))
        F2 --> F5((·))
        F3 --> F6((·))
        F3 --> F7((·))
        F4 --> F8((·))
        F5 --> F9((·))
        F6 --> F10((·))
        F7 --> F12((·))
        F8 --> F14((·))
        F9 --> F13((·))
        F10 --> FT["Exact terminal evaluation"]
        F12 --> FT["Exact terminal evaluation"]
        F13 --> FT["Exact terminal evaluation"]
        F14 --> FT["Exact terminal evaluation"]
    end
    classDef heuristic fill:#e9dfc6,stroke:#8b7443,color:#302819;
    classDef terminal fill:#23483a,stroke:#19382e,color:#ffffff;
    class EH,MH heuristic;
    class FT terminal;
```

*Conceptual search trees. Each step from the current state to a circular node, or between circular nodes, represents a complete simulated trick, including both players' decisions; branches are illustrative rather than exhaustive. Evaluation boxes summarize how leaf states are scored, not additional game states. The endgame panel illustrates four remaining tricks, with a forced final trick on each branch; the actual full-search depth depends on how many tricks remain. A mathematically decided round can be evaluated earlier.*

### Difficulty design: strategic decisions before randomness

Simply introducing random moves to make the AI weaker produced implausible responses in early experiments. I therefore moved the difficulty adjustment after Minimax evaluation. Rather than replacing strategic reasoning with randomness, the AI selects among evaluated candidates and applies a tactical safeguard when responding to a card. This allows variation in playing strength without deliberately choosing a worse immediate outcome than the recommended response.

---

## Technical Architecture & Features

- **Zero Dependencies:** Implemented exclusively with Vanilla JavaScript (ES Modules), HTML5, and CSS3 — runs completely client-side and is published on GitHub Pages.
- **Modular Structure:** Clear separation of concerns across `ui.js`, `prelimgame.js`, `maingame.js`, and `gameAI.js`, plus separate stylesheets for the game board (`cardgame.css`) and website shell (`website.css`).
- **Asynchronous State Control:** All delayed transitions (initiative duel reveals, temporary info messages, trick evaluations, round transitions, and state checks) are tracked via explicit timeout IDs (`clearTimeout()`) and protected with generation/session counters (`prelimSessionId`, `gameSessionId`). Confirming **New Game** mid-transition cleanly aborts pending callbacks and restores a consistent initial state.
- **Input Safeguards:** Prevents premature or duplicate user actions during timed pauses and game phase transitions, including protection against repeated premature clicks on **Next**.
- **Desktop-Focused Layout & Illustrated Guide:** The card table is mounted inside a dedicated `#game-root` container within a classic felt-and-ivory desktop website shell. An illustrated English game guide (`about.html`) opens in a separate tab so players can check rules and inspect the high-resolution card artwork without losing match progress.
- **Legal Information Pages:** A German legal notice (`impressum.html`) and privacy policy (`datenschutz.html`) are linked from the game and guide. Links from the game open in separate tabs to preserve match progress.

The restart safeguards were introduced after reproducing a case in which a delayed callback from an abandoned match affected the next match. Restarting during a transition and completing a full match were subsequently checked manually, including after deployment.

### Module responsibilities

```mermaid
flowchart LR
    subgraph APP["Game application"]
        U["ui.js · interface and controls"]
        P["prelimgame.js · initiative and round preparation"]
        M["maingame.js · game flow and state"]
        U --- P
        U --- M
        P -->|Round preparation| M
    end
    subgraph AI["Strategic decision-making"]
        A["gameAI.js · pairing matrix and Minimax"]
    end
    M -->|Game state and cards| A
    A -->|Selected move| M
```

*Conceptual separation of responsibilities and data flow; not a complete import or function-call graph.*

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
- Git, GitHub & GitHub Pages

---

## Running Locally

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

Serkan Yanilmaz · [GitHub profile](https://github.com/SY-23)
