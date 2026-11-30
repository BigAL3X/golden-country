/*
  Oldspeak tests. Run: node scripts/oldspeak-tests/oldspeak-tests.cjs
  Each case is a sentence and what Oldspeak should, or should not, find in it.
  Run this after any change to oldspeak/lexicon.js or oldspeak/read.js.
*/
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// Load the two files exactly as the browser does: plain scripts sharing one window.
const win = {};
vm.createContext(win);
for (const f of ["lexicon.js", "read.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", "oldspeak", f), "utf8"), win, { filename: f });
}
const OS = win.OS.read;
const LEX = win.OS.lexicon;

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; return; }
  fail++;
  console.log("FAIL  " + name + (detail ? "\n      " + detail : ""));
}
function kinds(text) { return OS.analyse(text).marks.map(m => m.kind + ":" + m.text); }
function has(text, kind, word) {
  const ks = kinds(text);
  check(`"${text}" has ${kind}${word ? " " + word : ""}`, ks.some(k => k.startsWith(kind + ":") && (!word || k.toLowerCase().includes(word.toLowerCase()))), ks.join(" | "));
}
function hasNot(text, kind, word) {
  const ks = kinds(text);
  check(`"${text}" has no ${kind}${word ? " " + word : ""}`, !ks.some(k => k.startsWith(kind + ":") && (!word || k.toLowerCase().includes(word.toLowerCase()))), ks.join(" | "));
}
function plain(text, want) {
  const got = OS.analyse(text).plain;
  check(`plain of "${text}"`, got === want, `want: ${want}\n      got:  ${got}`);
}

/* Frame */
has("Minister slams chaotic migrant surge", "loaded", "slams");
has("Minister slams chaotic migrant surge", "motion", "surge");
plain("Minister slams chaotic migrant surge", "Minister criticises disorganised migrant rise");
plain("Minister Slams Chaotic Migrant Surge", "Minister Criticises Disorganised Migrant Rise");
plain("MINISTER SLAMS MIGRANT SURGE", "MINISTER CRITICISES MIGRANT RISE");
plain("An outrageous decision by the council.", "A decision by the council.");
plain("Shocking new figures show prices soared.", "New figures show prices rose sharply.");
plain("Prices rose dramatically.", "Prices rose.");
plain("It was a very shocking claim.", "It was a claim.");
plain("Soaring prices hit families.", "Rising prices hit families.");
plain("The plan sparked fury among residents.", "The plan drew criticism among residents.");
has("Some collateral damage was reported.", "euphemism", "collateral damage");
plain("The strike caused collateral damage.", "The strike caused harm to civilians.");
has("Critics called it a fiasco.", "loaded", "fiasco");
hasNot("The tax regime is complex.", "label", "regime");
has("The regime jailed its critics.", "label", "regime");
hasNot("Theresa May said she would stay.", "hedge");
hasNot("The vote is in May.", "hedge");
has("Prices may rise next year.", "hedge", "may");
has("Prices May Rise Again", "hedge", "May");
hasNot("He was admitted to hospital.", "loaded", "admitted");
has("The minister admitted the error.", "loaded", "admitted");
has("Could your savings vanish?", "question");
hasNot("Could your savings vanish? Here is what we found after a long investigation into the banks and their lending over many years of records.", "question");

/* Even-handed: every side's words */
const ps = LEX.entries.map(e => e.p);
[["far-right", "far-left"], ["woke", "anti-woke"], ["gammon", "snowflake;snowflakes"], ["remoaner;remoaners", "brextremist;brextremists"],
 ["illegals", "undocumented migrants"], ["pro-life", "pro-choice"], ["fat cats", "scroungers"], ["benefit cheats", "price gouging"]]
  .forEach(([a, b]) => check(`both sides listed: ${a} / ${b}`, a.split(";").some(x => ps.includes(x)) && b.split(";").some(x => ps.includes(x))));
has("Far-right mob descends on town hall", "label", "far-right");
has("Far-left mob descends on town hall", "label", "far-left");

/* Facts */
has("Sources close to the Ministry say casualties were up to 40.", "vague", "sources close to");
has("Sources close to the Ministry say casualties were up to 40.", "ceiling", "up to 40");
has("Experts warn the crisis could spiral.", "vague", "experts warn");
has("Treasury officials said the figures were wrong.", "named", "treasury");
hasNot("Treasury officials said the figures were wrong.", "vague");
has("Jane Smith, the council leader, said the road would reopen.", "named", "jane smith");
has("A spokesperson for the Home Office said it would respond.", "named", "home office");
has("A spokesperson said it would respond.", "vague", "spokesperson");
has("Police said 12 people were arrested.", "named", "police");
has("Prices soared 300% this year.", "number", "300%");
hasNot("Prices rose 3% from last year.", "number");
has("It is understood the deal is close.", "vague", "it is understood");
has("Inflation hit record highs.", "record", "record highs");

/* Missing */
has("Mistakes were made.", "passive", "were made");
hasNot("Mistakes were made by the minister.", "passive");
hasNot("She was interested in the role.", "passive");
hasNot("The deal is set to collapse.", "passive");
has("Three people were killed in the strike.", "passive", "were killed");

/* Scare quotes */
has("Critics branded the plans “dangerous” this week.", "scare");
hasNot("“We will win,” said the minister.", "scare");

/* Heat goes up with loaded words, and down in plain words */
const hot = OS.analyse("Minister slams chaotic migrant surge as experts warn crisis could spiral out of control");
const cool = OS.analyse("The minister said the number of migrants arriving rose by 4% from last year, according to Home Office figures published on Tuesday.");
check("hot headline is hot", hot.stats.heat >= 70, "heat " + hot.stats.heat);
check("calm sentence is cool", cool.stats.heat < 15, "heat " + cool.stats.heat + " " + cool.marks.map(m => m.kind + ":" + m.text).join(" | "));
check("plain heat drops", hot.stats.plainHeat < hot.stats.heat - 30, hot.stats.heat + " -> " + hot.stats.plainHeat);

/* Questions */
const qs = OS.analyse("Mistakes were made, a senior source said.").questions.map(q => q.text);
check("asks by whom", qs.some(q => /By whom/.test(q)), qs.join(" | "));

/* Compare */
const c = OS.compare("Brave officers foil violent mob in city centre.", "Peaceful protesters brutally dispersed by riot police.");
check("compare finds words only A uses", c.lines.some(l => /Only A says/.test(l)), c.lines.join(" | "));

/* House style: no em dashes anywhere in Oldspeak */
const dir = path.join(__dirname, "..", "..", "oldspeak");
fs.readdirSync(dir).forEach(f => {
  const body = fs.readFileSync(path.join(dir, f), "utf8");
  check("no em dash in " + f, body.indexOf("—") === -1);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
