/*
  Record: tests for /record/ots.js. Run with: node scripts/record-tests/ots-tests.cjs
  Offline. The fixtures are example proofs from the OpenTimestamps project.
  Block 358,391's header is pinned below, so the Bitcoin check needs no network.
*/
"use strict";
const fs = require("fs");
const path = require("path");
// Load ots.js as the browser does, as a plain script. (The repo's package.json marks .js as ES modules.)
const otsModule = { exports: {} };
new Function("module", "require", fs.readFileSync(path.join(__dirname, "../../record/ots.js"), "utf8"))(otsModule, require);
const OTS = otsModule.exports;
const fx = (f) => new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", f)));

// Block 358391, as served by mempool.space and blockstream.info.
const HEADER_358391 = "02000000b96394585a281b7e5f438fd1c9ed492645a1fd61cb3802040000000000000000007ee445d23ad061af4a36b809501fab1ac4f2d7e7a739817dd0cbb7ec661b8a1e376755f58616186272def6";
const HASH_358391 = "000000000000000003e892881a8cdcdc117c06d444057c98b6f04a9ee75a2319";

let failed = 0;
function check(name, ok) { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) failed++; }

(async () => {
  check("ripemd160 of nothing", OTS.hex(OTS.ripemd160(new Uint8Array(0))) === "9c1185a5c5e9fc54612808977ee8f548b2258d31");
  check("ripemd160 of abc", OTS.hex(OTS.ripemd160(OTS.utf8("abc"))) === "8eb208f7e05d987a9b044a8e98c6b087f15a0bfc");
  check("ripemd160 of a million a's", OTS.hex(OTS.ripemd160(OTS.utf8("a".repeat(1000000)))) === "52783243c1697bdbe16d37f97f68f08325dc1528");
  for (const f of ["hello-world.txt", "two-calendars.txt", "merkle2.txt", "incomplete.txt"]) {
    const bytes = fx(f + ".ots");
    const p = OTS.parse(bytes);
    const file = fx(f);
    check(f + ": fingerprint matches the file", OTS.same(await OTS.sha256(file), p.digest));
    check(f + ": writes back byte for byte", OTS.same(OTS.serialize(p), bytes));
    const s = await OTS.summary(p);
    console.log("     pending " + s.pending.length + ", bitcoin " + s.bitcoin.map((b) => b.height).join(","));
  }

  const p = OTS.parse(fx("hello-world.txt.ots"));
  const header = OTS.fromHex(HEADER_358391);
  const fake = async (h) => ({ header, hash: HASH_358391, source: "pinned" });
  const v = await OTS.verify(p, fake);
  check("hello-world: verifies against block 358391", v && v.height === 358391);
  check("hello-world: block time is 2015-05-28", v && new Date(v.time * 1000).toISOString().startsWith("2015-05-28"));
  const h = (await OTS.sha256(await OTS.sha256(header))).reverse();
  check("pinned header hashes to its block", OTS.hex(h) === HASH_358391);

  // Tamper with one byte of the digest: it must fail.
  const bad = OTS.parse(fx("hello-world.txt.ots"));
  bad.digest[0] ^= 1;
  let threw = false;
  try { await OTS.verify(bad, fake); } catch (e) { threw = true; }
  check("a changed fingerprint fails", threw);

  // Merge: a tree merged with itself is unchanged.
  const a = OTS.parse(fx("two-calendars.txt.ots"));
  const b = OTS.parse(fx("two-calendars.txt.ots"));
  OTS.merge(a.timestamp, b.timestamp);
  check("merging a proof with itself changes nothing", OTS.same(OTS.serialize(a), fx("two-calendars.txt.ots")));

  // Real answers from the three calendars Record uses, captured 29 Nov 2026 for a fingerprint of 32 sevens.
  const sevens = new Uint8Array(32).fill(7);
  for (const [f, host] of [["live-a-pool.bin", "alice.btc"], ["live-b-pool.bin", "bob.btc"], ["live-eternitywall.bin", "finney"]]) {
    const n = OTS.parseTimestamp(fx(f));
    const s = await OTS.summary({ digest: sevens, timestamp: n });
    check(f + ": reads as pending at " + host, s.pending.length === 1 && s.pending[0].uri.includes(host) && OTS.UPGRADE_HOSTS.includes(s.pending[0].uri));
  }

  // A real upgrade: incomplete.txt was pending at alice. Alice's live answer finishes it in block 428,648.
  const inc = OTS.parse(fx("incomplete.txt.ots"));
  const before = await OTS.summary(inc);
  let pendingNode = null;
  await OTS.walk(inc.timestamp, inc.digest, (n) => { if (n.atts.some((a) => a.kind === "pending")) pendingNode = n; });
  OTS.merge(pendingNode, OTS.parseTimestamp(fx("live-alice-upgrade.bin")));
  pendingNode.atts = pendingNode.atts.filter((a) => a.kind !== "pending");
  const after = await OTS.summary(inc);
  check("upgrade: pending before, Bitcoin after", before.pending.length === 1 && after.complete && after.bitcoin[0].height === 428648);
  const H428648 = OTS.fromHex("000000208d4d8ed1a5fd3babdbc78d738384042b0ead38c1439b4f000000000000000000da18fe135a3bac24ea548961c6638c29d97f6258166bc9583c2e9fc8e9dd8c071baccf5708fb0418d71bd783");
  const v2 = await OTS.verify(inc, async () => ({ header: H428648, hash: "000000000000000000ca478eb185560e1f1178746ee05e3d9bc9a31765f6f4a3", source: "pinned" }));
  check("upgraded proof verifies against block 428,648", v2 && v2.height === 428648);
  const re = OTS.parse(OTS.serialize(inc));
  check("upgraded proof survives writing and reading", (await OTS.summary(re)).complete);

  check("isProof spots a proof", OTS.isProof(fx("hello-world.txt.ots")) && !OTS.isProof(fx("hello-world.txt")));
  console.log(failed ? failed + " failed" : "All passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
