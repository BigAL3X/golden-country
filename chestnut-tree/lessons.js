// The Academy. Each lesson: a chess principle, a game theory lens, a real world parallel.
// Puzzles are verified against the engine before shipping (see tests/verify-puzzles.mjs).

export const TIERS = [
  { id: 'genesis', name: 'Genesis', sub: 'Foundations. The rules of the territory.' },
  { id: 'consensus', name: 'Consensus', sub: 'Middlegame. Tactics, threats and leverage.' },
  { id: 'sovereign', name: 'Sovereign', sub: 'Mastery. Patience, structure and the long game.' },
];

export const LESSONS = [
  // ---------------- GENESIS ----------------
  {
    id: 'centre',
    tier: 'genesis',
    title: 'The Centre Is the High Ground',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    highlight: ['d4', 'e4', 'd5', 'e5'],
    chess: [
      'The four central squares are the most valuable real estate on the board. A knight in the centre controls eight squares. The same knight in a corner controls two.',
      'Pieces placed centrally can swing to either flank quickly. Pieces on the edge arrive late to every fight.',
    ],
    theory: {
      title: 'Focal points',
      text: 'Thomas Schelling showed that when players cannot coordinate directly, they converge on obvious focal points. The centre is chess’s focal point. Both sides know it matters, so contesting it is the first real negotiation of the game.',
    },
    world: {
      title: 'Hubs, chokepoints, high ground',
      text: 'Armies fight for high ground and river crossings. Trade routes fight for straits like Hormuz and Malacca. Businesses fight for the distribution channel. Whoever holds the hub dictates the tempo for everyone else.',
    },
    takeaway: 'Control the squares everything else must pass through.',
  },
  {
    id: 'material',
    tier: 'genesis',
    title: 'Scarcity and Value',
    fen: '4k3/8/8/8/8/8/8/RNBQKBNR w - - 0 1',
    highlight: [],
    chess: [
      'Rough values: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is priceless because losing it ends the game.',
      'You start with a fixed supply. Pawns can promote, but no new pieces are ever minted. Every trade should be judged by what you give up against what you get.',
    ],
    theory: {
      title: 'Payoffs and utility',
      text: 'Game theory starts by putting numbers on outcomes. Piece values are a payoff table. But value is contextual: a knight that delivers mate is worth more than a queen that sits idle. Price is what the table says. Value is what the position says.',
    },
    world: {
      title: 'Hard money thinking',
      text: 'Your pieces behave like a fixed supply asset. Nobody can print you a second queen. That discipline is the point: when supply is fixed, every allocation decision carries real weight, and sloppy spending is punished. Fiat thinking assumes more is always coming. Chess assumes nothing is.',
    },
    takeaway: 'You cannot print more pieces. Spend them like it.',
  },
  {
    id: 'tempo',
    tier: 'genesis',
    title: 'Development and Tempo',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    highlight: ['f7', 'h5', 'c4'],
    chess: [
      'Get your knights and bishops off the back rank early, castle, and connect your rooks. Each move spent shuffling one piece is a move your opponent spends developing.',
      'A tempo is a unit of time. Gaining a tempo means making a useful move while forcing your opponent to make a useless one.',
    ],
    theory: {
      title: 'First mover advantage',
      text: 'White moves first and scores better at every level of play. A head start compounds. But first mover advantage only lasts if you use it. Waste your early moves and the initiative transfers.',
    },
    world: {
      title: 'The OODA loop',
      text: 'John Boyd’s Observe, Orient, Decide, Act cycle explains why the faster decision maker wins dogfights, business wars and emergencies. Speed is not panic. It is having your resources positioned before the crisis so action is immediate.',
    },
    puzzle: {
      fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
      prompt: 'Black developed a knight but ignored the threat on f7. Punish it.',
      solution: ['h5f7'],
      explain: 'Qxf7 is checkmate. Queen and bishop combine on the weakest square in Black’s camp, defended only by the king. Black spent a tempo on a natural move and never looked at the threat.',
    },
    takeaway: 'Time is a resource. Unused, it belongs to the other side.',
  },
  {
    id: 'king-safety',
    tier: 'genesis',
    title: 'King Safety: Not Your Keys',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    highlight: ['g8', 'f7', 'g7', 'h7', 'd8'],
    chess: [
      'Castle early. Keep a few pawns in front of the king. Every pawn you push near your king is a door you cannot close again.',
      'The classic trap is the back rank. A king locked behind its own pawns has no escape square.',
    ],
    theory: {
      title: 'Minimax: plan for the worst case',
      text: 'The minimax principle says choose the move whose worst outcome is least bad. When the downside is total loss, you do not gamble on the opponent missing it. You remove the possibility.',
    },
    world: {
      title: 'Operational security',
      text: 'Your king is your private key. Everything else on the board can be lost and recovered. The key cannot. Self custody, backups, a hardware wallet and knowing who can reach your attack surface are the castling of the real world. Hope is not a security model.',
    },
    puzzle: {
      fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
      prompt: 'Black’s king is boxed in by its own pawns. Find the finish.',
      solution: ['d1d8'],
      explain: 'Rd8 is mate. The pawns that were meant to shield the king became the walls of its cell. One luft move like ...h6 earlier would have saved it.',
    },
    takeaway: 'Protect the one thing you cannot replace.',
  },
  {
    id: 'perfect-info',
    tier: 'genesis',
    title: 'Perfect Information',
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    highlight: [],
    chess: [
      'In chess nothing is hidden. No dice, no cards, no secret moves. Both players see every piece, every time.',
      'That means every loss is self inflicted. You had all the information. You just did not process it.',
    ],
    theory: {
      title: 'Zermelo’s theorem',
      text: 'In 1913 Ernst Zermelo proved that in a finite game of perfect information, one side has a guaranteed win or both can force a draw. Chess is, in principle, solved. We just cannot compute it. The gap between solvable and solved is where all the skill lives.',
    },
    world: {
      title: 'Most games hide the board',
      text: 'Real conflicts are imperfect information games. Central banks, governments and counterparties all hold cards you cannot see. That is why verification beats trust. Bitcoin turned money into a perfect information game: every node can see every coin. Don’t trust, verify.',
    },
    takeaway: 'When you can see the whole board, there are no excuses. Seek boards you can see.',
  },

  // ---------------- CONSENSUS ----------------
  {
    id: 'forks',
    tier: 'consensus',
    title: 'The Fork: Two Threats, One Move',
    fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
    highlight: ['b5', 'c7', 'a8', 'e8'],
    chess: [
      'A fork attacks two targets at once. Your opponent can only answer one. Knights are the natural forking piece because their jumps are hard to see coming.',
      'Look for enemy pieces that are a knight’s jump from the same square, especially the king plus anything valuable.',
    ],
    theory: {
      title: 'Forced dilemmas',
      text: 'A fork converts the opponent’s decision into a choice between two losses. Whatever they pick, you collect a payoff. In game theory terms you have created a position where every strategy available to them is dominated.',
    },
    world: {
      title: 'Two front pressure',
      text: 'Generals avoid two front wars because they are forks. Negotiators open with two asks so the other side must concede one. Bitcoin presents states with a fork too: ban it and lose the industry to a neighbour, or allow it and lose control of money. Either choice costs them.',
    },
    puzzle: {
      fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
      prompt: 'A knight against a rook. Make the knight win.',
      solution: ['b5c7'],
      explain: 'Nc7+ checks the king and attacks the rook in the same move. The king must step away and Nxa8 collects the rook.',
    },
    takeaway: 'Make every choice available to your opponent a bad one.',
  },
  {
    id: 'pins',
    tier: 'consensus',
    title: 'Pins and Skewers: Leverage',
    fen: '4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1',
    highlight: ['e1', 'e5', 'e8'],
    chess: [
      'A pin freezes a piece because moving it would expose something more valuable behind it. A skewer is the reverse: you attack the valuable piece, it must move, and you take what was hiding behind.',
      'Both come from lining up enemy pieces on the same file, rank or diagonal.',
    ],
    theory: {
      title: 'Hold up problems',
      text: 'A pinned piece is still on the board but its freedom is gone. Economists call this hold up: once one side is locked into a dependency, the other side captures the surplus. Leverage is not about force. It is about what the other side cannot afford to move.',
    },
    world: {
      title: 'Dependencies are pins',
      text: 'A company built on a single platform is pinned to it. A nation that holds its reserves in another nation’s currency is pinned to that nation’s policy, and in 2022 the world watched a nuclear power\u2019s central bank reserves get frozen overnight. Sovereignty means removing the pins before someone tightens them.',
    },
    puzzle: {
      fen: '4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1',
      prompt: 'The king and queen are on the same file. Line up the skewer.',
      solution: ['a1e1'],
      explain: 'Re1+ checks the king. It must step off the e-file, and Rxe8 wins the queen that was standing behind it.',
    },
    takeaway: 'Find what your opponent cannot afford to move. Then lean on it.',
  },
  {
    id: 'forcing',
    tier: 'consensus',
    title: 'Forcing Moves and Backward Induction',
    fen: '3qr1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    highlight: ['e8', 'e2', 'e1'],
    chess: [
      'Checks, captures and threats. Always examine them first, for both sides. Forcing moves narrow your opponent’s options to one or two replies, which means you can calculate further with certainty.',
      'Strong players do not calculate everything. They calculate forcing lines deeply and judge quiet positions by feel.',
    ],
    theory: {
      title: 'Backward induction',
      text: 'Solve a sequential game by starting at the end. If I know the final position is mate, I can work backwards: what forces it, what forces that. Forcing moves turn a branching tree into a straight line you can reason along.',
    },
    world: {
      title: 'Credible threats',
      text: 'A threat only works if the other side believes you will carry it out. Deterrence, ultimatums and contract penalties all rely on making the forcing line credible. Code is the most credible enforcer of all: a script that releases funds only with a valid signature cannot be bluffed or bribed.',
    },
    puzzle: {
      fen: '3qr1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
      prompt: 'Two white heavy pieces on the e-file. Force mate in two.',
      solution: ['e2e8'],
      explain: 'Qxe8+! Qxe8 is forced, then Rxe8 is mate. Give up the queen, remove the only defender of the back rank, and the forcing sequence does the rest. Work backwards from the mate and the sacrifice is obvious.',
    },
    takeaway: 'Look at checks, captures and threats first. Reason back from the end.',
  },
  {
    id: 'pawns',
    tier: 'consensus',
    title: 'Pawn Structure: Irreversible Decisions',
    fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQKB1R w KQ - 0 8',
    highlight: ['c4', 'd4', 'd5', 'e6'],
    chess: [
      'Pawns are the only pieces that cannot move backwards. Every pawn move permanently changes the shape of the position: which squares are strong, which are weak, where the pieces belong.',
      'Before you push a pawn, ask which squares it will stop guarding forever.',
    ],
    theory: {
      title: 'Commitment devices',
      text: 'Game theory has a counterintuitive result: limiting your own options can make you stronger, because it makes your intentions credible. A pawn advance is a commitment. It tells the opponent where you will fight and that you cannot retreat.',
    },
    world: {
      title: 'Burning the boats',
      text: 'Cortés burned his ships so retreat was impossible. A protocol with fixed rules does the same. Bitcoin’s 21 million cap is a commitment device: because it cannot be changed, people can plan around it for decades. Flexible money is weaker money precisely because it can be bent.',
    },
    takeaway: 'Some moves cannot be undone. Make those ones deliberately.',
  },
  {
    id: 'sacrifice',
    tier: 'consensus',
    title: 'Sacrifice and Asymmetric Bets',
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    highlight: ['g5', 'f7', 'h8'],
    chess: [
      'A sacrifice gives up material for something worth more: time, open lines, a weakened king, or mate. Material is the scoreboard during the game. Checkmate is the only score at the end.',
      'Smothered mate is the purest example. The defender’s own pieces become the trap.',
    ],
    theory: {
      title: 'Expected value',
      text: 'A good bet is not one that always wins. It is one where the payoff when right outweighs the cost when wrong, weighted by the odds. Sound sacrifices have a capped downside and an uncapped upside.',
    },
    world: {
      title: 'Convex positions',
      text: 'Nassim Taleb calls this convexity: small, survivable losses in exchange for exposure to large gains. Early Bitcoin buyers risked a few hundred pounds against a potential monetary revolution. The key is that the sacrifice never risks the king. Asymmetry, never ruin.',
    },
    puzzle: {
      fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
      prompt: 'Black’s king is surrounded by its own army. Deliver the smothered mate.',
      solution: ['g5f7'],
      explain: 'Nf7 is mate. The rook and pawns that were supposed to protect the king leave it with nowhere to go. Over defence is its own weakness.',
    },
    takeaway: 'Risk what you can afford to lose for what you cannot afford to miss.',
  },

  // ---------------- SOVEREIGN ----------------
  {
    id: 'prophylaxis',
    tier: 'sovereign',
    title: 'Prophylaxis: Play Their Move First',
    fen: 'r2q1rk1/pp1nbppp/2p1pn2/3p4/2PP4/1PN1PN2/PB3PPP/R2QKB1R w KQ - 0 9',
    highlight: [],
    chess: [
      'Aron Nimzowitsch taught players to ask a different question each move: not what do I want, but what does my opponent want? Then stop it before it starts.',
      'Prophylactic moves look quiet. They take away the opponent’s best plan, and the position slowly tilts.',
    ],
    theory: {
      title: 'Nash equilibrium',
      text: 'A Nash equilibrium is a set of strategies where no player gains by changing theirs alone. Thinking about the opponent’s best response, then choosing yours with that in mind, is the habit that finds equilibria. Players who only think about their own plan are playing against an imaginary opponent.',
    },
    world: {
      title: 'Red teaming',
      text: 'Militaries and security teams assign people to attack their own plans. Fire services plan escape routes before entering a building. Good founders write down how a competitor would kill them. The best risk management is unglamorous and looks like nothing happened, which is exactly the point.',
    },
    takeaway: 'Before every move, ask: what does my opponent want right now?',
  },
  {
    id: 'zugzwang',
    tier: 'sovereign',
    title: 'Zugzwang: When Moving Hurts',
    fen: '8/8/8/3k4/8/3K4/3P4/8 w - - 0 1',
    highlight: ['d3', 'd5'],
    chess: [
      'Zugzwang is a position where any move makes things worse, but passing is not allowed. It appears mostly in endgames, where every tempo matters.',
      'The opposition is its everyday form. When two kings face each other with one square between, the side that must move has to give ground.',
    ],
    theory: {
      title: 'The value of not moving',
      text: 'In most games having the move is an advantage. Zugzwang is the exception that proves the rule: sometimes the strongest position is to have no obligation to act. Options have value, and being forced to exercise them early destroys it.',
    },
    world: {
      title: 'Low time preference',
      text: 'Austrian economists describe time preference as how much you value now over later. Markets put impatient players in zugzwang constantly: forced sellers, margin calls, deadlines. The one who can wait is the one who sets the price. Sound money pays you to wait. Inflation forces you to move.',
    },
    takeaway: 'Arrange your life so you are never forced to move.',
  },
  {
    id: 'endgame',
    tier: 'sovereign',
    title: 'Endgames and Compounding',
    fen: '8/5k2/8/8/8/8/1P3K2/8 w - - 0 1',
    highlight: ['b2', 'b8'],
    chess: [
      'In the endgame the king becomes a fighting piece and a single extra pawn can decide everything. Small advantages accumulated earlier finally cash out.',
      'Count tempi precisely. Can the pawn queen before the enemy king catches it? Draw the square from the pawn to its promotion rank: if the king is inside, it catches up.',
    ],
    theory: {
      title: 'Parity and counting',
      text: 'Many endgames reduce to parity: who runs out of useful moves first. Combinatorial game theory, developed by John Conway, treats these positions like numbers that can be added and compared. Precision replaces intuition.',
    },
    world: {
      title: 'The long game',
      text: 'Compounding is invisible early and decisive late. A one pawn edge in the opening is nothing. The same edge in an empty board is a queen. Savings, skills, health and reputation all behave this way. Most people quit in the middlegame, just before the advantage converts.',
    },
    takeaway: 'Small edges, kept long enough, become decisive.',
  },
  {
    id: 'repeated',
    tier: 'sovereign',
    title: 'Repeated Games and Reputation',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    highlight: [],
    chess: [
      'One game is a contest. A thousand games against the same rivals is a relationship. Opening choices, styles and even sportsmanship become known and get priced in.',
      'Strong players build a repertoire they understand deeply instead of chasing tricks that only work once.',
    ],
    theory: {
      title: 'The iterated Prisoner’s Dilemma',
      text: 'Robert Axelrod ran tournaments of strategies for the repeated Prisoner’s Dilemma. The winner was Tit for Tat: cooperate first, then mirror the other side. Be nice, retaliate, forgive, be clear. In repeated games, reputation is the asset.',
    },
    world: {
      title: 'Proof of work as reputation',
      text: 'Bitcoin’s blockchain is a repeated game with no referee. Miners could cheat, but honest mining pays more over time than attacking a network that would then lose its value. Satoshi aligned incentives so that cooperation is the selfish move. Good systems do not need good people. They make goodness profitable.',
    },
    takeaway: 'Play every game as if it is one of many. It is.',
  },
  {
    id: 'asymmetry',
    tier: 'sovereign',
    title: 'Asymmetric Strategy',
    fen: 'r1bq1rk1/pp3ppp/2n1pn2/2bp4/2P5/2N1PN2/PP1B1PPP/R2QKB1R w KQ - 0 8',
    highlight: [],
    chess: [
      'Balanced positions favour the stronger player. If you are the underdog, create imbalance: opposite side castling, unusual pawn structures, positions where calculation matters more than knowledge.',
      'Bishop against knight, rook against two minors, space against counterplay. Imbalances give both sides something to play for.',
    ],
    theory: {
      title: 'Changing the game',
      text: 'When you cannot win the game as defined, redefine it. Game theorists call this changing the payoff structure. The weaker side rarely wins by playing the stronger side’s game better. It wins by forcing a different game.',
    },
    world: {
      title: 'Exit over voice',
      text: 'Albert Hirschman described two responses to a failing system: voice, which means arguing for change, and exit, which means leaving. The cypherpunks chose exit. They did not lobby for better money. They wrote code and made it optional to ask permission. Cypherpunks write code.',
    },
    takeaway: 'If the board is rigged, change the game.',
  },
];

// The Library: core strategic ideas, quick reference
export const PRINCIPLES = [
  ['Control the centre', 'Pieces in the middle do more work.'],
  ['Develop with purpose', 'Every opening move should bring a new piece into play.'],
  ['Castle early', 'Hide the king, connect the rooks.'],
  ['Checks, captures, threats', 'Look at forcing moves first, for both sides.'],
  ['Ask what they want', 'Prophylaxis beats reaction.'],
  ['Trade when ahead', 'Simplify a winning position. Complicate a losing one.'],
  ['Rooks on open files', 'Long range pieces need open lines.'],
  ['Activate the king', 'In the endgame the king is a fighter.'],
  ['Push yours, blockade theirs', 'Nimzowitsch called a passed pawn a criminal to be kept under lock and key.'],
  ['Do not hurry', 'If you see a good move, look for a better one.'],
];
