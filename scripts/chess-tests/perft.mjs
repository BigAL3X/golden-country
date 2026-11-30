import * as E from '../../chestnut-tree/engine.js';
function perft(s,d){ if(d===0) return 1; let n=0; for(const m of E.legalMoves(s)){ n+= d===1?1:perft(E.makeMove(s,m),d-1);} return n;}
const cases=[
 [E.START_FEN,[20,400,8902,197281]],
 ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',[48,2039,97862]],
 ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',[14,191,2812,43238]],
 ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',[6,264,9467]],
 ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',[44,1486,62379]],
];
for(const [fen,exp] of cases){ const s=E.parseFEN(fen); exp.forEach((e,i)=>{const got=perft(s,i+1); console.log(got===e?'OK ':'FAIL',fen.slice(0,20),i+1,got,e);}); }
console.log(E.toFEN(E.parseFEN(cases[1][0]))===cases[1][0]);
let t=Date.now(); console.log(E.search(E.START_FEN,{depth:5,timeMs:1500}), Date.now()-t);
t=Date.now(); console.log(E.search('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',{depth:3}).uci, Date.now()-t);
