import * as E from '../../chestnut-tree/engine.js';
import { LESSONS } from '../../chestnut-tree/lessons.js';
for (const l of LESSONS){ E.parseFEN(l.fen); const lm=E.legalMoves(E.parseFEN(l.fen)); if(!lm.length) console.log('NO MOVES',l.id);
 if(!l.puzzle) continue; const r=E.search(l.puzzle.fen,{depth:5,timeMs:4000});
 const s=E.parseFEN(l.puzzle.fen); const m=E.moveFromUCI(s,l.puzzle.solution[0]);
 console.log(l.id, 'engine', r.uci, 'score', r.score, 'sol', l.puzzle.solution[0], E.toSAN(s,m), r.uci===l.puzzle.solution[0]?'OK':'MISMATCH');
 // list other moves that are mate-in-1 too
 const mates=E.legalMoves(s).filter(x=>E.toSAN(s,x).endsWith('#')).map(x=>E.toUCI(x)); if(mates.length) console.log('  mates in 1:',mates);
}
