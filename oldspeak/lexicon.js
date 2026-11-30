/*
  Oldspeak rulebook.
  Every word and phrase Oldspeak marks is listed here, in plain sight.
  Disagree with an entry? Change it. That is the point of an open rulebook.

  Each entry has:
    p      The pattern. Matched as whole words, in any case. A space matches any run of spaces.
    plain  The plain word to use instead. "" means cut it. null means mark it, but leave it alone.
    note   One line on why it pulls.
  Optional extras:
    notAfter   Skip it when the word before is one of these.
    notBefore  Skip it when the word after is one of these.
    adv        An adverb. It can be cut from the end of a phrase as well as the middle.
    guard      A custom check. Return false to skip.
    ask        The question to ask about it, if the default does not fit.

  The lists cover every side on purpose. Oldspeak reads language, never people.
*/
(function (root) {
  "use strict";

  // What each kind of mark means. lens is the layer it belongs to. weight feeds the heat gauge.
  var KINDS = {
    loaded:      { lens: "frame",   label: "Loaded",           weight: 1,    why: "A loaded word. It tells you how to feel before it tells you what happened." },
    label:       { lens: "frame",   label: "Label",            weight: 1,    why: "A label. It puts people on a side instead of saying what they did." },
    reaction:    { lens: "frame",   label: "Borrowed outrage", weight: 1,    why: "Reaction sold as news. A handful of angry posts can become fury. Whose, and how many?" },
    euphemism:   { lens: "frame",   label: "Newspeak",         weight: 1,    why: "A soft word for a hard thing. Newspeak worked by making some thoughts harder to say." },
    intensifier: { lens: "frame",   label: "Intensifier",      weight: 0.5,  why: "It adds heat, not information. Take it out and nothing true is lost." },
    motion:      { lens: "frame",   label: "Drama",            weight: 0.75, why: "Numbers rise and fall. The verb decides how that feels." },
    hedge:       { lens: "frame",   label: "Hedge",            weight: 0.5,  why: "Might is not did. A hedge lets a story alarm you about something that has not happened." },
    scare:       { lens: "frame",   label: "Scare quotes",     weight: 1,    why: "Quote marks used to sneer. They cast doubt without making an argument." },
    question:    { lens: "frame",   label: "Question headline", weight: 1,   why: "If the answer were yes, the headline would say so." },
    named:       { lens: "fact",    label: "Named source",     weight: 0,    why: "A named source. You can check who they are and what else they have said." },
    vague:       { lens: "fact",    label: "Vague source",     weight: 0,    why: "Nobody is named. You cannot check them, and they cannot be held to it." },
    number:      { lens: "fact",    label: "No baseline",      weight: 0,    why: "A number with nothing to compare it to. Three hundred per cent of very little is still very little." },
    ceiling:     { lens: "fact",    label: "Ceiling",          weight: 0,    why: "This is the most it could be, not what it is. The real figure could be anywhere below." },
    record:      { lens: "fact",    label: "Record",           weight: 0,    why: "A record since when? Records depend on when the counting began." },
    passive:     { lens: "missing", label: "Who did it?",      weight: 0,    why: "The sentence says what happened, and hides who did it." }
  };

  var E = [];

  function add(kind, p, plain, note, opt) {
    var e = { kind: kind, p: p, plain: plain === undefined ? null : plain, note: note || "" };
    if (opt) { for (var k in opt) { if (Object.prototype.hasOwnProperty.call(opt, k)) e[k] = opt[k]; } }
    E.push(e);
  }

  // One entry per form. Forms and plains are lists split by ";", in the same order.
  function forms(kind, ps, plains, note, opt) {
    var a = ps.split(";");
    var b = plains === null ? null : plains.split(";");
    a.forEach(function (p, i) {
      add(kind, p.trim(), b ? (b[i] === undefined ? b[b.length - 1] : b[i]).trim() : null, note, opt);
    });
  }

  // Several patterns, one treatment.
  function each(kind, ps, plain, note, opt) {
    ps.split(";").forEach(function (p) { add(kind, p.trim(), plain, note, opt); });
  }

  /* ---------- Loaded verbs ---------- */

  forms("loaded", "slams;slammed;slamming;slam", "criticises;criticised;criticising;criticise", "A fight verb for a disagreement.");
  forms("loaded", "lashes out at;lashed out at;lashing out at;lash out at", "criticises;criticised;criticising;criticise", "Makes a comment sound like an attack.");
  forms("loaded", "lashes out;lashed out;lashing out;lash out", "speaks out;spoke out;speaking out;speak out", "Makes a comment sound like an attack.");
  forms("loaded", "hits out at;hit out at;hitting out at", "criticises;criticised;criticising", "Makes a comment sound like a punch.");
  forms("loaded", "rips into;ripped into;ripping into;rip into", "criticises;criticised;criticising;criticise", "Makes a comment sound like violence.");
  forms("loaded", "tears into;tore into;tearing into;tear into", "criticises;criticised;criticising;criticise", "Makes a comment sound like violence.");
  forms("loaded", "savages;savaged;savaging", "criticises;criticised;criticising", "Makes a comment sound like an animal attack.");
  forms("loaded", "eviscerates;eviscerated;eviscerating;eviscerate", "criticises;criticised;criticising;criticise", "Makes a comment sound like surgery.");
  forms("loaded", "blasted;blasting", "criticised;criticising", "Makes a comment sound like an explosion.", { notBefore: ["music", "out"] });
  forms("loaded", "admits;admitted;admitting", "says;said;saying", "Admits implies guilt. Said lets you decide.", { notBefore: ["to", "into", "that"] });
  forms("loaded", "concedes;conceded;conceding", "says;said;saying", "Concedes implies defeat. Said lets you decide.", { notBefore: ["defeat", "a", "the"] });
  forms("loaded", "insists;insisted;insisting", "says;said;saying", "Insists hints they are protesting too much.", { notBefore: ["on", "upon"] });
  forms("loaded", "vows;vowed;vowing", "promises;promised;promising", "A vow is heroic. A promise is checkable.");
  forms("loaded", "scrambles to;scrambled to;scrambling to", "moves to;moved to;moving to", "Implies panic.");
  forms("loaded", "caves to;caved to;caving to;cave to", "gives way to;gave way to;giving way to;give way to", "Implies weakness.");
  forms("loaded", "caves in;caved in;caving in", "gives way;gave way;giving way", "Implies weakness.");
  forms("loaded", "backtracks;backtracked;backtracking", "changes position;changed position;changing position", "Implies retreat.");
  forms("loaded", "u-turn;u-turns", "change of course;changes of course", "Implies humiliation. People are allowed to change their minds.");
  forms("loaded", "cracks down on;cracked down on;cracking down on;crack down on", "takes action against;took action against;taking action against;take action against", "Sounds tough, or brutal, depending on the reader.");
  forms("loaded", "crackdown;crackdowns", "enforcement action;enforcement actions", "Sounds tough, or brutal, depending on the reader.");
  forms("loaded", "descends on;descended on;descending on;descend on", "gathers at;gathered at;gathering at;gather at", "Makes people sound like an invading force.");
  forms("loaded", "foils;foiled;foiling;foil", "stops;stopped;stopping;stop", "Hero language. It casts one side as villains.", { notAfter: ["tin", "aluminium", "aluminum", "kitchen", "gold", "silver", "baking"] });
  forms("loaded", "storms out;stormed out;storming out", "leaves;left;leaving", "Turns leaving into a tantrum.");
  forms("loaded", "fuels;fuelled;fueled;fuelling;fueling", "adds to;added to;added to;adding to;adding to", "Fire language. Something added to something else.");
  forms("loaded", "sparks;sparked;sparking", "prompts;prompted;prompting", "Fire language. One thing followed another.", { notBefore: ["fly", "flew"] });
  forms("loaded", "erupts;erupted;erupting", "begins;began;beginning", "Volcano language for an argument.", { notAfter: ["volcano", "volcanoes", "mount"] });
  forms("loaded", "pockets;pocketed;pocketing", "receives;received;receiving", "Implies something taken, not earned.", { notBefore: ["of"] });
  forms("loaded", "hammers;hammered;hammering", "affects;affected;affecting", "Violence language for a cost.");
  forms("loaded", "spiral out of control;spirals out of control;spiralled out of control;spiraling out of control;spiralling out of control", "grow;grows;grew;growing;growing", "Panic language for growth.");
  forms("loaded", "spiralling;spiraling", "rising;rising", "Panic language for growth.");
  forms("loaded", "wiped out", "reduced", "Total loss language. How much, really?");
  forms("loaded", "squeeze", "strain", "Physical pain language for a cost.");
  forms("loaded", "slashes;slashed;slashing", "cuts;cut;cutting", "Knife language for a cut.");
  forms("loaded", "axed;axing", "cut;cutting", "Executioner language for a cut.");

  /* ---------- Drama: numbers in motion ---------- */

  forms("motion", "soars;soared;soaring;soar", "rises sharply;rose sharply;rising;rise sharply", "Flight language for a rise.");
  forms("motion", "skyrockets;skyrocketed;skyrocketing;skyrocket", "rises sharply;rose sharply;rising;rise sharply", "Rocket language for a rise.");
  forms("motion", "rocketed;rocketing", "rose sharply;rising", "Rocket language for a rise.");
  forms("motion", "surges;surged;surging;surge", "rises;rose;rising;rise", "Wave language for a rise.");
  forms("motion", "spikes;spiked;spiking;spike", "rises;rose;rising;rise", "Makes a rise sound sudden and sharp.");
  forms("motion", "plunges;plunged;plunging;plunge", "falls sharply;fell sharply;falling;fall sharply", "Falling off a cliff, for a fall.");
  forms("motion", "plummets;plummeted;plummeting;plummet", "falls sharply;fell sharply;falling;fall sharply", "Falling off a cliff, for a fall.");
  forms("motion", "nosedives;nosedived;nosediving;nosedive", "falls sharply;fell sharply;falling;fall sharply", "Plane crash language for a fall.");
  forms("motion", "tumbles;tumbled;tumbling", "falls;fell;falling", "Makes a fall sound out of control.");
  forms("motion", "slumps;slumped;slumping;slump", "falls;fell;falling;fall", "Makes a fall sound like collapse.");
  forms("motion", "explosion in", "sharp rise in", "Bomb language for a rise.");
  forms("motion", "flood of;floods of", "large number of;large numbers of", "Disaster language for people or things arriving.");
  forms("motion", "flooding into;flooding in", "arriving in;arriving", "Disaster language for people or things arriving.");
  forms("motion", "influx", "arrival", "Makes arrivals sound like a flood.");

  /* ---------- Loaded nouns and adjectives ---------- */

  each("loaded", "chaos", "disruption", "How much disruption, and to whom?");
  each("loaded", "chaotic", "disorganised", "How disorganised, and by what measure?");
  each("loaded", "carnage", "damage", "Slaughter language. What actually happened?");
  each("loaded", "bloodbath", "heavy losses", "Slaughter language, often for a bad day in the markets.");
  each("loaded", "meltdown", "trouble", "Nuclear disaster language.");
  each("loaded", "onslaught", "attack", "Battle language.");
  forms("loaded", "horde;hordes", "group;groups", "Barbarian language for people.");
  forms("loaded", "swarm of;swarms of", "crowd of;crowds of", "Insect language for people.");
  forms("loaded", "mob;mobs", "crowd;crowds", "Says the crowd is lawless before you know what it did.");
  forms("loaded", "thug;thugs", "attacker;attackers", "A verdict before the facts.");
  each("loaded", "fiasco;debacle;farce", "failure", "Ridicule in place of a measure. What failed, and how badly?");
  each("loaded", "shambles;omnishambles", "disorder", "Ridicule in place of a measure.");
  each("loaded", "car-crash", "poor", "Ridicule in place of a measure.");
  forms("loaded", "crisis;crises", null, "Is it a crisis, or a problem? Sometimes it really is a crisis.");
  each("loaded", "catastrophe", null, "Sometimes true. Often a problem with the volume turned up.");
  each("loaded", "catastrophic", "serious", "Sometimes true. Often a problem with the volume turned up.");
  each("loaded", "disastrous", "poor", "How poor, and by what measure?");
  each("loaded", "humiliating", "", "Tells you how someone should feel.");
  each("loaded", "humiliation", "defeat", "Tells you how someone should feel.");
  forms("loaded", "row over;rows over", "dispute over;disputes over", "Pub fight language for a disagreement.");
  each("loaded", "bombshell", "new", "Bomb language for a document.");
  each("loaded", "damning", "critical", "A verdict before you have read it.");
  each("loaded", "shocking;outrageous;disgraceful;scandalous;appalling;horrifying;sickening;chilling;terrifying;devastating;jaw-dropping;mind-boggling;staggering;whopping",
    "", "Tells you how to feel. The facts should be able to do that on their own.");
  each("loaded", "vile;evil;cowardly;greedy;heroic;brave;courageous", "", "A moral verdict, handed to you ready made.");
  each("loaded", "embattled;beleaguered;under-fire;notorious", "", "Puts the subject on the back foot before the story starts.");
  each("loaded", "controversial", "", "Controversial to whom?");
  each("loaded", "eye-watering", "large", "Pain language for a big number.");
  each("loaded", "brutal", "severe", "Violence language.");
  each("loaded", "crippling;punishing", "heavy", "Injury language for a cost.");
  each("loaded", "swingeing", "large", "Makes a cut sound like a blow.");
  each("loaded", "draconian", "strict", "Named after an ancient lawmaker whose penalty for almost everything was death.");
  each("loaded", "hardline;hard-line", "strict", "Strict for whom?");
  each("loaded", "radical", "major", "Radical to whom?");
  each("loaded", "under fire", "criticised", "Battle language for criticism.");
  each("loaded", "embroiled in", "involved in", "Implies guilt by being nearby.");
  each("loaded", "mired in", "facing", "Implies they are stuck and sinking.");
  each("loaded", "rocked by", "affected by", "Earthquake language.");
  each("loaded", "plagued by", "affected by", "Disease language.");
  each("loaded", "riddled with", "with many", "Bullet language.");
  each("loaded", "awash with", "with a lot of", "Flood language.");
  add("loaded", "violent(?=\\s+(?:mobs?|protests?|protesters|crowds?|thugs|scenes|clashes))", null, "A judgement of the crowd. Who made it, and what did they see?");
  add("label", "peaceful(?=\\s+(?:protests?|protesters|crowds?|demonstrations?|demonstrators|march|marchers))", null, "A judgement of the crowd. Who made it, and what did they see?");
  add("intensifier", "shock(?=\\s+(?:new|poll|report|figures|result|results|move|decision|announcement|claims?|study|data|rise|fall|exit|resignation|defeat|win|victory|plan|plans))", "", "Tells you to be shocked before you know why.");
  each("intensifier", "massive;huge;enormous", "large", "How large? A number would say.");

  /* ---------- Borrowed outrage ---------- */

  add("reaction", "sparks (?:fury|outrage|anger|uproar|a backlash|backlash|a furious backlash|a storm)", "draws criticism", "How many people, and who?");
  add("reaction", "sparked (?:fury|outrage|anger|uproar|a backlash|backlash|a furious backlash|a storm)", "drew criticism", "How many people, and who?");
  add("reaction", "sparking (?:fury|outrage|anger|uproar|a backlash|backlash|a furious backlash|a storm)", "drawing criticism", "How many people, and who?");
  each("reaction", "fury;outrage;uproar;backlash;firestorm;furore;furor", "criticism", "How many people, and who?");
  each("reaction", "storm of protest", "protests", "How many people, and who?");
  each("reaction", "furious;livid;fuming;outraged;incensed", "critical", "Whose feelings, and how do we know?");
  forms("hedge", "sparks fears;sparked fears;sparking fears", "raises concerns;raised concerns;raising concerns", "Whose fears?");

  /* ---------- Labels. Every side's. ---------- */

  forms("label", "regime;regimes", "government;governments", "Used for governments the writer wants you to distrust.",
    { notAfter: ["tax", "sanctions", "fitness", "training", "treatment", "exercise", "diet", "visa", "planning", "regulatory", "testing", "drug", "medication", "inspection", "safety", "pension", "pensions", "dosing", "licensing", "reporting", "trade", "tariff", "accounting"] });
  each("label", "junta", "military government", "Makes a government sound illegitimate. Sometimes it is.");
  each("label", "strongman", "leader", "Admiring or alarming, depending on the reader.");
  forms("label", "dictator;dictators", null, "Sometimes accurate. Always a judgement.");
  each("label", "far-right;hard-right;extreme right;radical right;far right", "right-wing", "How far, and who decided?");
  each("label", "far-left;hard-left;extreme left;radical left;loony left;far left", "left-wing", "How far, and who decided?");
  each("label", "ultra-conservative", "conservative", "Ultra by whose measure?");
  each("label", "ultra-liberal", "liberal", "Ultra by whose measure?");
  each("label", "woke", "progressive", "A sneer from one side, a badge from the other. What is the actual view?");
  each("label", "anti-woke", "socially conservative", "A badge from one side, a sneer from the other. What is the actual view?");
  forms("label", "snowflake;snowflakes", "critic;critics", "A sneer that skips the argument.");
  forms("label", "lefty;lefties", "left-winger;left-wingers", "A sneer that skips the argument.");
  each("label", "gammon", "older conservative voters", "A sneer that skips the argument.");
  forms("label", "remoaner;remoaners", "Remain supporter;Remain supporters", "A sneer that skips the argument.");
  forms("label", "brextremist;brextremists", "Leave supporter;Leave supporters", "A sneer that skips the argument.");
  forms("label", "boomer;boomers", "older person;older people", "Blames a whole generation.");
  forms("label", "toff;toffs", "wealthy person;wealthy people", "A sneer that skips the argument.");
  forms("label", "champagne socialist;champagne socialists", "wealthy left-winger;wealthy left-wingers", "A sneer that skips the argument.");
  forms("label", "social justice warrior;social justice warriors", "activist;activists", "A sneer that skips the argument.");
  forms("label", "keyboard warrior;keyboard warriors", "online critic;online critics", "A sneer that skips the argument.");
  forms("label", "useful idiot;useful idiots", null, "An insult in place of an argument.");
  forms("label", "elites;the elite", "people in power;people in power", "Which people, exactly?");
  each("label", "liberal elite", "liberals", "Which people, exactly?");
  each("label", "metropolitan elite", "city professionals", "Which people, exactly?");
  forms("label", "globalist;globalists", "internationalist;internationalists", "Often a dog whistle. What policy does it mean?");
  each("label", "mainstream media;msm", "major news outlets", "Turns every outlet into one enemy.");
  each("label", "legacy media", "established news outlets", "Turns every outlet into one enemy.");
  each("label", "fake news", null, "Says false without saying what is false.");
  each("label", "misinformation;disinformation;malinformation", null, "Who decided it was false, and on what evidence?");
  forms("label", "conspiracy theorist;conspiracy theorists;conspiracy theory;conspiracy theories", null, "Sometimes fair. It also ends a conversation without winning it.");
  forms("label", "climate denier;climate deniers;denier;deniers", "climate sceptic;climate sceptics;sceptic;sceptics", "Borrows the weight of Holocaust denial.");
  forms("label", "anti-vaxxer;anti-vaxxers;anti-vax", "vaccine sceptic;vaccine sceptics;vaccine-sceptic", "Puts every doubt in one box.");
  forms("label", "eco-zealot;eco-zealots;climate zealot;climate zealots;eco-warrior;eco-warriors", "environmental campaigner;environmental campaigners;climate campaigner;climate campaigners;environmental campaigner;environmental campaigners", "A sneer that skips the argument.");
  each("label", "eco-mob", "environmental protesters", "A sneer that skips the argument.");
  forms("label", "tree-hugger;tree-huggers", "environmentalist;environmentalists", "A sneer that skips the argument.");
  each("label", "illegals", "migrants without legal status", "Turns people into a crime.");
  forms("label", "illegal immigrant;illegal immigrants;illegal migrant;illegal migrants;illegal alien;illegal aliens", "migrant without legal status;migrants without legal status;migrant without legal status;migrants without legal status;migrant without legal status;migrants without legal status", "Each side has its word. Both carry a side.");
  forms("label", "undocumented migrant;undocumented migrants;undocumented immigrant;undocumented immigrants", "migrant without legal status;migrants without legal status;migrant without legal status;migrants without legal status", "Each side has its word. Both carry a side.");
  each("label", "migrant invasion", "migrant arrivals", "War language for migration.");
  forms("label", "economic migrant;economic migrants", null, "A judgement about why someone came. Who made it?");
  forms("label", "bogus asylum seeker;bogus asylum seekers", "asylum seeker;asylum seekers", "Says the claim is false before it has been heard.");
  forms("label", "freedom fighter;freedom fighters", "armed fighter;armed fighters", "Different outlets use different words for the same armed group. Each word takes a side.");
  forms("label", "terrorist;terrorists;militant;militants;insurgent;insurgents;rebel;rebels", null, "Different outlets use different words for the same armed group. Each word takes a side.");
  each("label", "pro-life", "anti-abortion", "Each side names itself for what it is for. Plain words name the policy.");
  each("label", "pro-choice", "abortion-rights", "Each side names itself for what it is for. Plain words name the policy.");
  forms("label", "benefit cheat;benefit cheats", "person wrongly claiming benefits;people wrongly claiming benefits", "Fraud is real. The label lands on everyone who claims.");
  forms("label", "scrounger;scroungers", "benefit claimant;benefit claimants", "A sneer that skips the argument.");
  forms("label", "shirker;shirkers;skiver;skivers", "person out of work;people out of work;person out of work;people out of work", "A verdict on character, not a fact.");
  each("label", "workshy", "out of work", "A verdict on character, not a fact.");
  each("label", "strivers", "workers", "Flattery that sorts people into deserving and not.");
  each("label", "hardworking families;hard-working families;ordinary working people;ordinary people", "people", "Flattery. Every politician claims to speak for them.");
  each("label", "job creators", "employers", "Flattery that frames a tax argument.");
  each("label", "wealth creators", "business owners", "Flattery that frames a tax argument.");
  forms("label", "fat cats;fat cat;fat-cat", "senior executives;senior;senior", "A cartoon in place of a person.");
  each("label", "profiteering", "profit-making", "When does profit become profiteering? The word does not say.");
  each("label", "price gouging", "steep price rises", "When does a price rise become gouging? The word does not say.");
  each("label", "greedflation", null, "An argument packed into a word. Check the figures behind it.");
  each("label", "fair share", "more", "Fair is the argument. The plain word is more.");
  forms("label", "tax raid;tax raids", "tax rise;tax rises", "Burglary language for a tax.");
  forms("label", "stealth tax;stealth taxes", "indirect tax;indirect taxes", "Sneaking language. Sometimes it fits.");
  each("label", "death tax", "inheritance tax", "Named for a feeling, not the policy.");
  each("label", "bedroom tax", "spare room subsidy cut", "Named for a feeling, not the policy.");
  each("label", "tax relief", "tax cut", "Relief implies tax is an illness. That is an argument, not a description.");
  each("label", "tax burden", "tax level", "Burden is an argument, not a description.");
  forms("label", "handout;handouts", "payment;payments", "Implies charity, or waste.");
  forms("label", "freebie;freebies", "free service;free services", "Implies waste.");
  forms("label", "giveaway;giveaways", "spending pledge;spending pledges", "Implies a bribe.");
  each("label", "nanny state", "government regulation", "A sneer that skips the argument.");
  each("label", "red tape", "regulation", "Assumes every rule is needless.");
  each("label", "health and safety gone mad;political correctness gone mad;pc gone mad", null, "A sneer that skips the argument.");
  each("label", "political correctness;cancel culture", null, "A whole argument in one phrase. What actually happened?");
  forms("label", "unelected bureaucrats;bureaucrats;pen-pushers;jobsworth;jobsworths;eurocrats;brussels bureaucrats", "officials;officials;officials;official;officials;EU officials;EU officials", "A sneer that skips the argument.");
  each("label", "unelected", "", "True of most officials, judges and doctors. Why mention it here?");
  forms("label", "activist judge;activist judges", "judge;judges", "Calls a ruling politics because you dislike it.");
  each("label", "activist lawyers;lefty lawyers", "lawyers", "Calls a case politics because you dislike it.");
  each("label", "deep state", null, "An argument packed into a phrase. Who, and doing what?");
  each("label", "big pharma", "drug companies", "Turns many firms into one villain.");
  each("label", "big tech", "large tech firms", "Turns many firms into one villain.");
  each("label", "big oil", "oil companies", "Turns many firms into one villain.");
  each("label", "big food", "food companies", "Turns many firms into one villain.");
  each("label", "big government", "large government", "Turns a size into a threat.");
  each("label", "snooper's charter", "surveillance law", "The critics' name for it. They may be right. It is still a name.");
  each("label", "orwellian", null, "Sometimes fair. But it is still a label. What does the plan actually do?");
  each("label", "thought police", null, "A label. What did they actually do?");
  forms("label", "hero;heroes", null, "Praise in place of description. What did they do?");

  /* ---------- Newspeak: soft words for hard things ---------- */

  each("euphemism", "collateral damage", "harm to civilians", "People killed who were not the target.");
  each("euphemism", "enhanced interrogation techniques;enhanced interrogation", "torture", "The plain word is torture.");
  each("euphemism", "neutralised;neutralized", "killed", "Usually means killed.");
  forms("euphemism", "surgical strike;surgical strikes", "air strike;air strikes", "Surgery heals. Bombs do not.");
  each("euphemism", "kinetic action;kinetic strike;kinetic strikes", "military attack", "A physics word for an attack.");
  each("euphemism", "special military operation", "war", "The plain word is war.");
  each("euphemism", "friendly fire", "fire from their own side", "Nothing about it was friendly.");
  each("euphemism", "regime change", "overthrowing a government", "Makes a coup sound like an admin task.");
  each("euphemism", "boots on the ground", "ground troops", "Hides the people inside the boots.");
  each("euphemism", "extraordinary rendition", "secret transfer of prisoners", "A legal-sounding name for moving prisoners in secret.");
  forms("euphemism", "detainee;detainees", "prisoner;prisoners", "Softer than prisoner, and often means the same.");
  each("euphemism", "officer-involved shooting", "police shooting", "Hides who fired.");
  each("euphemism", "pacification", "suppression", "Peace language for force.");
  each("euphemism", "downsizing;rightsizing;workforce reduction;headcount reduction;headcount reductions", "job cuts", "People lose their jobs.");
  each("euphemism", "streamlining;efficiency savings;rationalisation;rationalization;reprioritisation;reprioritization", "cuts", "Usually means cuts.");
  each("euphemism", "quantitative easing", "creating new money", "The central bank creates new money and buys bonds with it.");
  each("euphemism", "monetary stimulus", "money creation", "Usually means creating money or cutting rates.");
  each("euphemism", "fiscal stimulus", "government spending", "Government spending, usually borrowed.");
  each("euphemism", "stimulus package", "spending package", "Government spending, usually borrowed.");
  each("euphemism", "fiscal consolidation", "spending cuts and tax rises", "The plain words are cuts and tax rises.");
  each("euphemism", "fiscal drag", "a hidden tax rise", "Frozen thresholds pull more of your pay into higher tax as wages rise.");
  each("euphemism", "negative growth", "shrinking", "The economy got smaller.");
  each("euphemism", "price adjustment;price adjustments", "price rise", "It almost always means up.");
  each("euphemism", "market correction", "market fall", "Correct for whom?");
  each("euphemism", "revenue enhancement;revenue raising measures;revenue-raising measures", "tax rises", "The plain words are tax rises.");
  each("euphemism", "transitory", null, "A promise that something will pass. Did it?");
  each("euphemism", "headwinds", "problems", "Weather language that blames nobody.");
  each("euphemism", "challenging", "difficult", "Business speak for difficult.");
  forms("euphemism", "misspoke;misspoken", "said something untrue;said something untrue", "The plain words are said something untrue.");
  each("euphemism", "economical with the truth", "untruthful", "The plain word is untruthful.");
  each("euphemism", "alternative facts", null, "Facts do not come in alternatives.");
  each("euphemism", "content moderation", "removing posts", "Someone decides what you may read.");
  forms("euphemism", "deplatformed;deplatforming", "banned;banning", "The plain word is banned.");
  each("euphemism", "lawful access;exceptional access", "back-door access", "Access for one government is access for anyone who finds the door.");
  each("euphemism", "client-side scanning", "scanning messages on your own device", "Your phone reads your messages before they are encrypted.");
  each("euphemism", "responsible encryption", "encryption with a back door", "There is no lock that only good people can open.");
  each("euphemism", "programmable money", null, "Money that can be told what it may buy, and when.");
  each("euphemism", "we take your privacy seriously;we value your privacy", null, "Words, not a policy. What do they collect?");
  each("euphemism", "improve your experience;enhance your experience;personalised experience;personalized experience", null, "Usually means they collect data about you.");

  /* ---------- Intensifiers ---------- */

  each("intensifier", "very;extremely;utterly;deeply;hugely;massively;totally;absolutely;incredibly;truly;shockingly;staggeringly;horrifyingly;brutally;savagely;viciously;desperately;literally;wildly;outrageously;frighteningly;alarmingly;dramatically;so-called",
    "", "Adds heat, not information.", { adv: true });

  /* ---------- Hedges ---------- */

  each("hedge", "could;might", null, "Might is not did.");
  add("hedge", "may", null, "Might is not did.", { guard: mayIsVerb });
  each("hedge", "set to;poised to;on course to;on track to;threatens to;threatened to;threatening to", null, "Predicts the future as if it were news.");
  each("hedge", "fears grow;fears are growing;fears of;fears that", null, "Whose fears?", { ask: "Whose fears, exactly?" });
  forms("hedge", "raises questions;raised questions;raising questions;questions remain;questions have been raised;concerns have been raised", null, "Whose questions? Asked by whom?", { ask: "Asked by whom?" });
  each("hedge", "amid", null, "Puts two things side by side without saying they are connected.", { ask: "Is it connected, or just nearby?" });
  each("hedge", "linked to;tied to", null, "Linked how? Being near something is not causing it.", { ask: "Linked how?" });
  each("hedge", "the worst is yet to come;worst is yet to come", null, "A prediction dressed as news.");
  each("hedge", "potentially;possibly", null, "Possibly is not actually.");

  /* ---------- Vague sources ---------- */

  var VERB = "(?:say|says|said|warn|warns|warned|believe|believes|believed|fear|fears|feared|claim|claims|claimed|suggest|suggests|suggested|argue|argues|argued|told|think|thinks|thought|insist|insisted|predict|predicted|estimate|estimated|note|noted|point out|pointed out)";
  add("vague", "(?:some |many |leading |top |independent |several |other |senior |one )?(?:experts?|critics|scientists|doctors|economists|analysts|campaigners|officials|observers|commentators|residents|locals|researchers|academics|insiders|figures|sources|aides|allies)(?: have| had)? " + VERB,
    null, "Which ones? Named people can be checked.", { capBeforeIsNamed: true });
  add("vague", "(?:some|many|others|people) (?:say|said|argue|argued|believe|believed|claim|claimed|fear|feared|think|have said|have argued|are saying)", null, "Who, exactly?", { ask: "Who, exactly?" });
  each("vague", "people are saying;everyone knows;it is no secret;make no mistake", null, "A claim with nobody behind it.", { ask: "Who is saying it?" });
  add("vague", "it (?:is|was|has been|had been) (?:understood|believed|thought|claimed|alleged|feared|said|suggested|reported|rumoured|rumored|expected|known)", null, "Understood by whom?", { ask: "By whom?" });
  each("vague", "it has emerged;it emerged", null, "Emerged from where?", { ask: "Emerged from where?" });
  add("vague", "according to (?:reports|sources|a source|insiders|an insider|experts|officials|critics|some|many|estimates|one estimate|media reports|local reports|reports in)", null, "Which reports? Which sources?");
  add("vague", "reports (?:suggest|suggested|say|said|claim|claimed|indicate|indicated)", null, "Which reports?", { ask: "Which reports?" });
  add("vague", "(?:studies|research|evidence|data|science) (?:shows?|suggests?|showed|suggested|proves?|proved)", null, "Which study? Who paid for it?", { ask: "Which study, and who paid for it?" });
  add("vague", "an? (?:new |recent )?study (?:found|finds|shows|showed|suggests|suggested)", null, "Which study? Who paid for it?", { ask: "Which study, and who paid for it?" });
  each("vague", "sources close to;a source close to;a senior source;senior sources;a source said;sources said;sources say;sources told;a well-placed source;well-placed sources;insiders;an insider;one insider;a senior figure;an ally of;allies of;friends of;a friend of;an aide;a spokesperson said;a spokesman said;a spokeswoman said",
    null, "Unnamed. You cannot check them.", { ask: "Who are they, and why are they unnamed?" });
  add("vague", "widely (?:believed|seen|regarded|reported|thought|expected)", null, "Widely by whom?", { ask: "By whom?" });
  add("vague", "(?:is|are|was|were) said to", null, "Said by whom?", { ask: "Said by whom?" });
  add("vague", "(?:is|are|was|were) (?:seen|viewed|regarded) as", null, "Seen by whom?", { ask: "Seen by whom?" });
  each("vague", "reportedly;allegedly;apparently;supposedly;purportedly", null, "Reported by whom?", { ask: "Reported by whom?" });
  each("vague", "mounting evidence;growing calls;calls are growing;a growing number of", null, "How much? How many? Growing from what?", { ask: "How many, and growing from what?" });

  /* ---------- Numbers ---------- */

  var NUM = "[£$€]?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:%|per cent|percent|million|billion|trillion|bn|m|k|thousand))?";
  add("ceiling", "(?:up to|as many as|as much as|as high as|as little as|as few as) " + NUM, null, "That is the limit, not the figure.");
  add("record", "record(?:-breaking)? (?:highs?|lows?|levels?|numbers?)", null, "Records since when?");
  add("record", "all-time (?:highs?|lows?)", null, "Records since when?");
  add("record", "(?:highest|lowest|biggest|worst|largest|smallest|best) (?:ever|on record|in history)", null, "Records since when?");

  /* ---------- Grammar helpers ---------- */

  // "May" the month or the name, not "may" the hedge.
  function mayIsVerb(text, s, e) {
    var before = text.slice(Math.max(0, s - 14), s);
    var after = text.slice(e, e + 6);
    if (/^\s*\d/.test(after)) return false;                      // May 12
    if (/(?:^|\s)(?:in|of|on|since|until|by|from|early|late|mid|last|next|this)\s+$/i.test(before)) return false;
    if (text.charAt(s) !== "M") return true;                     // lowercase may is the hedge
    if (/(?:^|[.!?\n:"“]\s*)$/.test(before)) return true;         // start of a sentence: May we...
    // A capital May mid-sentence is a month or a name, unless the line is in Title Case: Prices May Rise.
    if (/\b(?:Theresa|Brian|Minister|Mrs|Ms|Mr)\s+$/.test(before)) return false;
    return /^\s+[A-Z]/.test(after);
  }

  var LEX = {
    kinds: KINDS,
    entries: E,

    // Verbs that report speech. Lowercase only.
    speech: ["said", "says", "say", "told", "tells", "added", "adds", "stated", "announced", "announces", "confirmed", "confirms",
      "insisted", "insists", "argued", "argues", "warned", "warns", "explained", "explains", "wrote", "writes", "claimed", "claims",
      "posted", "tweeted", "admitted", "admits", "conceded", "concedes", "revealed", "reveals", "suggested", "noted", "accused",
      "urged", "urges", "pledged", "promised", "vowed", "declared", "replied", "responded", "according"],

    // Nouns that make a speaker unnamed.
    vagueNouns: ["source", "sources", "insider", "insiders", "aide", "aides", "ally", "allies", "official", "officials", "figure",
      "figures", "critic", "critics", "expert", "experts", "someone", "people", "observers", "spokesperson", "spokesman",
      "spokeswoman", "friend", "friends", "analysts", "economists", "campaigners", "residents", "locals", "witnesses", "colleague", "colleagues",
      "organisers", "organizers", "protesters", "activists", "eyewitnesses", "neighbours", "neighbors", "onlookers", "users", "fans"],

    // Institutions count as a source you can check.
    institutions: ["police", "government", "ministry", "council", "court", "department", "company", "bank", "hospital", "army",
      "navy", "coastguard", "regulator", "treasury", "parliament", "commission", "committee", "inquiry", "tribunal", "university"],

    // Capitalised words that are not names.
    notNames: ["the", "a", "an", "it", "its", "this", "that", "these", "those", "he", "she", "they", "we", "i", "you", "his", "her",
      "their", "our", "my", "but", "and", "or", "so", "in", "on", "at", "for", "with", "after", "before", "when", "while", "if",
      "as", "some", "many", "most", "now", "then", "there", "here", "what", "why", "how", "who", "where", "one", "two", "all",
      "no", "not", "yet", "still", "also", "even", "just", "only", "more", "less", "new", "last", "next", "every", "each",
      "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march", "april",
      "june", "july", "august", "september", "october", "november", "december", "today", "yesterday", "tonight",
      "could", "would", "should", "will", "may", "might", "must", "can", "is", "are", "was", "were", "has", "have", "had",
      "breaking", "exclusive", "update", "live", "watch", "read", "opinion", "analysis", "comment"],

    // Joining words inside a name: Bank of England, Department for Work and Pensions.
    nameJoiners: ["of", "for", "and", "the", "de", "von", "van", "al", "bin"],

    // Irregular past participles for spotting hidden actors.
    participles: ["shot", "hit", "hurt", "cut", "beaten", "broken", "taken", "given", "seen", "made", "done", "told", "held",
      "found", "lost", "left", "kept", "sent", "built", "caught", "brought", "bought", "thrown", "stolen", "driven", "written",
      "chosen", "forgotten", "hidden", "drawn", "shown", "sold", "paid", "spent", "struck", "fought", "led", "put", "laid",
      "bitten", "blown", "frozen", "shaken", "slain", "sworn", "torn", "worn", "overturned", "overrun", "undone", "withheld",
      "spun", "swept", "dealt", "meant", "heard", "won", "beat"],

    // Words ending in -ed that read as adjectives, not hidden actions.
    notPassive: ["interested", "concerned", "based", "located", "supposed", "used", "tired", "pleased", "married", "worried",
      "scared", "excited", "related", "aged", "skilled", "talented", "detailed", "limited", "advanced", "qualified", "armed",
      "united", "crowded", "naked", "wicked", "sacred", "beloved", "balanced", "bored", "surprised", "amazed", "delighted",
      "disappointed", "determined", "prepared", "dedicated", "committed", "involved", "focused", "focussed", "engaged",
      "retired", "divorced", "experienced", "devoted", "relieved", "satisfied", "confused", "embarrassed", "ashamed", "closed",
      "opened", "need", "needed", "red", "bed", "shed", "speed", "seed", "feed", "freed", "agreed", "proceed", "succeed",
      "exceed", "indeed", "breed", "bred", "fled", "led", "wed", "admitted", "born", "allowed", "entitled", "obliged",
      "expected", "scheduled", "set", "due", "named", "called", "known", "left"]
  };

  if (typeof module === "object" && module.exports) module.exports = LEX;
  else (root.OS = root.OS || {}).lexicon = LEX;
})(this);
