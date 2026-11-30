/*
  Telescreen: the words.
  Turns each signal into a plain English sentence, and builds advice for this browser.
  Kept separate from the code so the writing is easy to read and improve.
*/
(function () {
  "use strict";
  var T = window.Telescreen;

  function list(items) {
    if (items.length < 2) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }

  function langName(code) {
    try {
      var dn = new Intl.DisplayNames(["en"], { type: "language" });
      return dn.of(code) || code;
    } catch (e) { return code; }
  }

  T.STATUS = {
    common: { label: "Blends in", tone: "calm" },
    rare: { label: "Marks you out", tone: "warn" },
    blocked: { label: "Hidden", tone: "good" }
  };

  T.GROUPS = [
    { title: "Where you are", ids: ["timezone", "language"] },
    { title: "What you carry", ids: ["agent", "screen", "hardware", "graphics"] },
    { title: "Your signature", ids: ["canvas", "audio", "fonts"] },
    { title: "How you like things", ids: ["prefs", "privacy"] }
  ];

  // What it says about you, in a sentence.
  T.say = {
    agent: function (s) {
      var e = s.detail, dev = e.os.device;
      var art = /^[AEIOU]/.test(dev) ? "an " : "a ";
      return "You are using " + e.browser + " on " + (dev === "device" ? "a device" : art + dev) + ", running " + e.os.os + ".";
    },
    screen: function (s) {
      var d = s.detail;
      if (d.model) return "Your screen size matches " + d.model + ".";
      return "Your screen is " + d.w + " by " + d.h + " points, at " + d.dpr + " times density.";
    },
    timezone: function (s) {
      var now = new Date();
      var t = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      var day = now.toLocaleDateString("en-GB", { weekday: "long" });
      if (s.detail.tz === "unknown") return "Your browser did not give away your timezone.";
      return "Your clock is set to " + s.detail.city + " time, so a site can guess you are in or near " + s.detail.city + ". It is " + t + " on " + day + " where you are.";
    },
    language: function (s) {
      var names = [];
      s.detail.langs.forEach(function (l) {
        var n = langName(l);
        if (names.indexOf(n) < 0) names.push(n);
      });
      return "Your browser asks for pages in " + list(names) + "." + (s.detail.sample ? " Dates and numbers look like " + s.detail.sample + "." : "");
    },
    hardware: function (s) {
      var d = s.detail, bits = [];
      if (d.cores) bits.push(d.cores + " processor cores");
      if (d.mem) bits.push("about " + d.mem + " GB of memory");
      var touch = d.touch ? " It has a touch screen." : " It has no touch screen.";
      return (bits.length ? "Your device reports " + list(bits) + "." : "Your device kept its hardware to itself.") + touch;
    },
    graphics: function (s) {
      if (s.status === "blocked") return "Your browser hid your graphics chip. Good.";
      if (s.status === "common") return "Your graphics chip reports itself as “" + s.value + "”. Lots of devices say the same.";
      return "Your graphics chip is a " + s.value + ". Few people share that exact one.";
    },
    canvas: function (s) {
      if (s.detail.scrambled) return "We asked your browser to draw a hidden picture twice. It gave two different answers. It is scrambling the test on purpose.";
      if (s.status === "blocked") return "Your browser refused to let us read back a hidden drawing.";
      return "We asked your device to draw a hidden picture. It drew it in its own exact way, down to the pixel. That picture works like a signature.";
    },
    audio: function (s) {
      if (s.status === "blocked") return "Your browser refused the silent audio test.";
      return "We played a silent tone through your device's audio maths. The exact numbers that came back are another signature.";
    },
    fonts: function (s) {
      var d = s.detail;
      if (s.status === "blocked") return "Your browser hid which fonts you have.";
      if (d.rare.length) return "You have fonts most people do not: " + list(d.rare.slice(0, 5)) + ". Each one you install changes your fingerprint.";
      return "We found " + d.found.length + " of our test fonts. They look standard for your system.";
    },
    prefs: function (s) {
      return "You have chosen " + list(s.detail.prefs) + ". Sites can read these settings to adjust the page, and to tell you apart.";
    },
    privacy: function (s) {
      var d = s.detail;
      if (d.gpc || d.dnt) return "You have asked sites not to track you" + (d.gpc ? " with Global Privacy Control" : "") + ". Well meant. It is also one more detail that sets you apart.";
      return "You have not switched on Global Privacy Control, a signal that tells sites not to sell your data.";
    }
  };

  // Can you hide it?
  T.hide = {
    agent: "Every browser sends this. Safari, Firefox and Chrome now send less detail than they used to. Tor Browser and Mullvad Browser make everyone send the same thing.",
    screen: "Hard to hide. Tor Browser and Mullvad Browser round the window size so many people match.",
    timezone: "A VPN changes your address, not your clock. If the two disagree, that mismatch can stand out on its own.",
    language: "Keep one language unless you need more. Each extra one shrinks the crowd you hide in.",
    hardware: "Safari and Tor Browser report generic numbers. Most others report the truth.",
    graphics: "Safari and Firefox give vaguer answers. Brave and Tor Browser go further.",
    canvas: "Brave and Firefox in strict mode add noise to this test. Safari does it in private windows, and everywhere if you switch it on.",
    audio: "The same browsers that protect the canvas test protect this one.",
    fonts: "Fonts installed by apps such as Office or design tools add to this. Safari only shows built-in fonts, which helps a lot.",
    prefs: "Keep these. They make the web work better for you, and they narrow the crowd only a little.",
    privacy: "Keep Global Privacy Control on if your browser offers it. In some places, such as California, sites must respect it. Do Not Track is mostly ignored."
  };

  // What would help most, for this browser.
  T.advice = function (signals) {
    var env = T.env, out = [];
    var byId = {};
    signals.forEach(function (s) { byId[s.id] = s; });

    if (env.isIOS) {
      out.push({
        title: "Turn on Safari's fingerprint protection everywhere.",
        body: "Open Settings, then Safari (under Apps on newer iPhones), then Advanced. Set Advanced Tracking and Fingerprinting Protection to All Browsing, not just private windows. Every browser on iPhone runs on Safari's engine, so this matters whichever one you use."
      });
    } else if (env.browser === "Safari") {
      out.push({
        title: "Turn on Safari's fingerprint protection everywhere.",
        body: "In Safari, open Settings, then Advanced. Tick the option to use advanced tracking and fingerprinting protection in all browsing, not only private windows."
      });
    } else if (env.browser === "Firefox") {
      out.push({
        title: "Set Enhanced Tracking Protection to Strict.",
        body: "Open Settings, then Privacy & Security, and choose Strict. It blocks known fingerprinting scripts and adds noise to some tests."
      });
    } else if (env.browser === "Brave") {
      out.push({
        title: "Keep Shields up.",
        body: "Brave already adds noise to the canvas and audio tests for each site you visit. That is why your eye would look different on another site."
      });
    } else if (env.browser === "Edge") {
      out.push({
        title: "Set tracking prevention to Strict.",
        body: "Open Settings, then Privacy, search and services, and choose Strict. It blocks more of the scripts that fingerprint you."
      });
    } else {
      out.push({
        title: "Consider a browser that fights back.",
        body: env.browser + " does little to stop fingerprinting. Brave or Firefox in strict mode will blunt most of these tests, with no change to how you browse."
      });
    }

    // Then the details that gave you away most, rarest and strongest first.
    var rank = { high: 3, medium: 2, low: 1 };
    signals
      .filter(function (s) { return s.status === "rare"; })
      .sort(function (a, b) { return rank[b.weight] - rank[a.weight]; })
      .slice(0, 2)
      .forEach(function (s) {
        out.push({ title: "Your " + s.label.toLowerCase() + " stands out.", body: T.hide[s.id] });
      });

    out.push({
      title: "Don't pile on extensions.",
      body: "Every add-on and tweak can make you rarer, not safer. The goal is to look ordinary."
    });
    out.push({
      title: "For the strongest protection, look like everyone else.",
      body: "Tor Browser and Mullvad Browser make every user report the same details. It is the only real cure, and they are free."
    });
    return out;
  };

  // The crowd headline.
  T.crowdWords = function (left, total) {
    if (left <= 1) return { head: "You stand alone.", lede: "After eleven details, nobody else in the crowd still looks like you. A site does not need your name to know it is you again." };
    if (left < total * 0.01) return { head: "A handful still look like you.", lede: "Only " + left + " of " + total.toLocaleString("en-GB") + " remain. Add your internet address, which every site sees, and the crowd is gone." };
    return { head: "You still blend in.", lede: left + " of " + total.toLocaleString("en-GB") + " still look like you. Your browser keeps you ordinary, and ordinary is safe." };
  };
})();
