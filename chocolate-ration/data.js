/*
  Chocolate Ration data. Everything the page needs is in this file, so it never fetches anything.
  Sources are listed at the foot of the page.
*/
(function () {
  "use strict";
  var GC = (window.GC = window.GC || {});

  GC.RATION = {
    /*
      What £100 from 1971 costs in each later year's pounds.
      ONS composite price index (CPI from 1988), as published by in2013dollars.com.
      2026 is provisional.
    */
    prices: {
      1971: 100.00, 1972: 107.13, 1973: 116.88, 1974: 135.63, 1975: 168.50,
      1976: 196.38, 1977: 227.50, 1978: 246.38, 1979: 279.38, 1980: 329.62,
      1981: 368.75, 1982: 400.50, 1983: 418.88, 1984: 439.75, 1985: 466.50,
      1986: 482.37, 1987: 502.50, 1988: 527.13, 1989: 568.13, 1990: 621.88,
      1991: 658.38, 1992: 683.00, 1993: 693.88, 1994: 710.63, 1995: 735.25,
      1996: 753.00, 1997: 776.63, 1998: 803.25, 1999: 815.63, 2000: 839.75,
      2001: 854.63, 2002: 868.88, 2003: 894.00, 2004: 920.63, 2005: 946.62,
      2006: 976.88, 2007: 1018.75, 2008: 1059.38, 2009: 1053.75, 2010: 1102.38,
      2011: 1159.75, 2012: 1197.00, 2013: 1233.38, 2014: 1262.50, 2015: 1275.00,
      2016: 1297.13, 2017: 1343.63, 2018: 1379.90, 2019: 1414.40, 2020: 1439.86,
      2021: 1475.74, 2022: 1592.32, 2023: 1704.93, 2024: 1760.57, 2025: 1817.79,
      2026: 1834.77
    },

    /* A troy ounce of gold in pounds. 1971: about $41 at about $2.44 to the pound. */
    gold: { then: 17, now: 2900, nowLabel: "November 2026" },

    /*
      A known point on the Bitcoin chain, so the page can estimate today's height offline.
      Block 975,752 on the morning of 14 November 2026. One block every ten minutes on average.
    */
    chain: { height: 975752, time: Date.UTC(2026, 10, 14, 8, 0, 0), blockMs: 600000 },

    /* Halving dates so far, then roughly every four years. */
    halvings: [2012.91, 2016.52, 2020.36, 2024.30],

    /* Rough, widely cited counts, as powers of ten. */
    ladder: [
      { label: "Grains of sand on Earth", exp: 18.9, text: "7.5 × 10", sup: "18" },
      { label: "Stars in the observable universe", exp: 23.3, text: "2 × 10", sup: "23" },
      { label: "Atoms in your body", exp: 27.8, text: "7 × 10", sup: "27" },
      { label: "Atoms in the Earth", exp: 50.1, text: "1.3 × 10", sup: "50" },
      { label: "Possible Bitcoin keys", exp: 77.1, text: "1.2 × 10", sup: "77", key: true },
      { label: "Atoms in the observable universe", exp: 80, text: "10", sup: "80" }
    ]
  };
})();
