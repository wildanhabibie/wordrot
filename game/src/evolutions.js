// evolutions.js — §7 Word Evolution: 26 recipes.
// Both component words played (valid) in the SAME run, in any order, any
// round -> on the second one the evolution fires: +250 score, +25 coins,
// reveal overlay, evolved word enters the codex as Mythic. Once per run.
export const RECIPES = [
  { a: 'FIRE', b: 'WATER', result: 'STEAM', def: 'Water that has learned to rise.' },
  { a: 'NIGHT', b: 'LIGHT', result: 'MOONLIGHT', def: 'The night, wearing its silver face.', alt: ['MOON', 'LIGHT'] },
  { a: 'STAR', b: 'DUST', result: 'STARDUST', def: 'What the stars leave behind when they fall.' },
  { a: 'SUN', b: 'FLOWER', result: 'SUNFLOWER', def: 'A flower that never stops watching the sun.' },
  { a: 'MOON', b: 'STONE', result: 'MOONSTONE', def: 'A stone that remembers the moon.' },
  { a: 'FIRE', b: 'FLY', result: 'FIREFLY', def: 'A small lantern with wings.' },
  { a: 'SEA', b: 'SALT', result: 'SEASALT', def: 'The sea, dried and kept in a jar.' },
  { a: 'ICE', b: 'BERG', result: 'ICEBERG', def: 'A mountain that hides beneath the water.' },
  { a: 'RAIN', b: 'BOW', result: 'RAINBOW', def: 'Light, bent by rain, into a bridge.' },
  { a: 'SNOW', b: 'FLAKE', result: 'SNOWFLAKE', def: 'Winter, written in six arms.' },
  { a: 'GOLD', b: 'FISH', result: 'GOLDFISH', def: 'A coin that learned to swim.' },
  { a: 'BUTTER', b: 'FLY', result: 'BUTTERFLY', def: 'Butter that grew wings and escaped.' },
  { a: 'DRAGON', b: 'FLY', result: 'DRAGONFLY', def: 'A dragon, shrunk to the size of a whisper.' },
  { a: 'HONEY', b: 'MOON', result: 'HONEYMOON', def: 'The sweetest month of the year.' },
  { a: 'STAR', b: 'FISH', result: 'STARFISH', def: 'A star that fell into the sea and kept shining.' },
  { a: 'EARTH', b: 'QUAKE', result: 'EARTHQUAKE', def: 'The ground, clearing its throat.' },
  { a: 'FIRE', b: 'WORK', result: 'FIREWORK', def: 'Fire, dressed for a celebration.' },
  { a: 'BOOK', b: 'WORM', result: 'BOOKWORM', def: 'A reader who never leaves the page.' },
  { a: 'COB', b: 'WEB', result: 'COBWEB', def: 'A net for dust and forgotten corners.' },
  { a: 'SPIDER', b: 'WEB', result: 'SPIDERWEB', def: 'A trap woven from patience.' },
  { a: 'GHOST', b: 'TOWN', result: 'GHOSTTOWN', def: 'A town where only the echoes live.' },
  { a: 'WITCH', b: 'CRAFT', result: 'WITCHCRAFT', def: 'The old art of bending the rules.' },
  { a: 'SPELL', b: 'BOOK', result: 'SPELLBOOK', def: 'A book that reads its reader.' },
  { a: 'CANDLE', b: 'LIGHT', result: 'CANDLELIGHT', def: 'Light that trembles, but does not die.' },
  { a: 'DEAD', b: 'WOOD', result: 'DEADWOOD', def: 'A tree that refuses to stop standing.' },
  { a: 'BLACK', b: 'BIRD', result: 'BLACKBIRD', def: 'A song sung from the dark.' },
];

export function recipeFor(result) { return RECIPES.find((r) => r.result === result) || null; }

export const EVOLUTION_SCORE_BONUS = 250; // M2 (was 150): make evolutions worth hunting
export const EVOLUTION_COIN_BONUS = 25;

// Given the set of words played in this run and the set of already-fired
// recipe results, return recipes that just completed (both components played).
export function checkEvolutions(runPlayedSet, firedResults) {
  const done = [];
  for (const r of RECIPES) {
    if (firedResults.has(r.result)) continue;
    const pair = runPlayedSet.has(r.a) && runPlayedSet.has(r.b);
    const alt = r.alt && runPlayedSet.has(r.alt[0]) && runPlayedSet.has(r.alt[1]);
    if (pair || alt) done.push(r);
  }
  return done;
}

// What role does `word` play in an unfired recipe? Returns 'completes'
// (the other component was already played this run — playing this word
// fires the evolution), 'component' (an uncompleted recipe's half), or
// null. Used by the arena whisper line and the autopilot (M2, FIX-GAME-2:
// evolutions must be visible BEFORE a component is played, not only
// after one was played by accident).
export function recipeRole(word, runPlayedSet, firedResults) {
  let role = null;
  for (const r of RECIPES) {
    if (firedResults.has(r.result)) continue;
    const pairs = [[r.a, r.b]];
    if (r.alt) pairs.push(r.alt);
    for (const [a, b] of pairs) {
      if (word === a && !runPlayedSet.has(a)) {
        if (runPlayedSet.has(b)) return 'completes';
        role = 'component';
      }
      if (word === b && !runPlayedSet.has(b)) {
        if (runPlayedSet.has(a)) return 'completes';
        role = 'component';
      }
    }
  }
  return role;
}

// Whisper hints (M2): uncompleted recipes whose component can be formed
// from the current pool. Returns up to 2 { recipe, component, partner },
// recipes whose partner is already played (one word from firing) first —
// the player is told what to look for BEFORE playing anything.
export function whisperRecipes(pool, runPlayedSet, firedResults) {
  const out = [];
  const canFormLocal = (w) => {
    const counts = {};
    for (const t of pool) counts[t] = (counts[t] || 0) + 1;
    for (const ch of w) { if (!counts[ch]) return false; counts[ch]--; }
    return true;
  };
  for (const r of RECIPES) {
    if (firedResults.has(r.result)) continue;
    const pairs = [[r.a, r.b]];
    if (r.alt) pairs.push(r.alt);
    for (const [a, b] of pairs) {
      if (!runPlayedSet.has(a) && canFormLocal(a)) {
        out.push({ recipe: r, component: a, partner: b,
          urgent: runPlayedSet.has(b) });
      } else if (!runPlayedSet.has(b) && canFormLocal(b)) {
        out.push({ recipe: r, component: b, partner: a,
          urgent: runPlayedSet.has(a) });
      }
    }
  }
  out.sort((x, y) => (y.urgent - x.urgent) || (x.component.length - y.component.length));
  // De-duplicate by recipe result, keep the first (most urgent) pair.
  const seen = new Set(); const dedup = [];
  for (const h of out) {
    if (seen.has(h.recipe.result)) continue;
    seen.add(h.recipe.result);
    dedup.push(h);
  }
  return dedup.slice(0, 2);
}

export function whisperMessage(hint) {
  return 'The dictionary whispers: ' + hint.component +
    ' is in your letters — find ' + hint.partner;
}
const NEAR_VERBS = {
  FIRE: 'burns', NIGHT: 'falls', STAR: 'shines', SUN: 'rises', MOON: 'waxes',
  SEA: 'calls', ICE: 'melts', RAIN: 'falls', SNOW: 'drifts', GOLD: 'gleams',
  BUTTER: 'melts', DRAGON: 'stirs', HONEY: 'sweetens', EARTH: 'trembles',
  BOOK: 'opens', COB: 'gathers', SPIDER: 'weaves', GHOST: 'lingers',
  WITCH: 'whispers', SPELL: 'echoes', CANDLE: 'flickers', DEAD: 'stirs',
  BLACK: 'deepens',
};
export function nearMessage(word, other) {
  return word + ' ' + (NEAR_VERBS[word] || 'calls') + ' — find ' + other;
}
// an unfired recipe and the other component has not been played yet in
// this run, return { recipe, other } so the UI can tempt the player
// ("FIRE burns — find WATER"). Returns null otherwise.
export function nearRecipe(runPlayedSet, firedResults, justPlayed) {
  for (const r of RECIPES) {
    if (firedResults.has(r.result)) continue;
    const pairs = [[r.a, r.b]];
    if (r.alt) pairs.push(r.alt);
    for (const [a, b] of pairs) {
      if (justPlayed === a && !runPlayedSet.has(b)) return { recipe: r, other: b };
      if (justPlayed === b && !runPlayedSet.has(a)) return { recipe: r, other: a };
    }
  }
  return null;
}

// One-line glossary for all evolution component and result words (§10).
export const EVOLUTION_GLOSSARY = {};
for (const r of RECIPES) {
  EVOLUTION_GLOSSARY[r.result] = r.def;
}
EVOLUTION_GLOSSARY.FIRE = 'The first word the Rot ever ate.';
EVOLUTION_GLOSSARY.WATER = 'What the dictionary drinks when it is thirsty.';
EVOLUTION_GLOSSARY.NIGHT = 'The page the day hides behind.';
EVOLUTION_GLOSSARY.LIGHT = 'The ink that lets you read the dark.';
EVOLUTION_GLOSSARY.MOON = 'The night watchman, round and pale.';
EVOLUTION_GLOSSARY.STAR = 'A word nailed to the sky.';
EVOLUTION_GLOSSARY.DUST = 'What old books become, eventually.';
EVOLUTION_GLOSSARY.SUN = 'The brightest entry in the dictionary.';
EVOLUTION_GLOSSARY.FLOWER = 'A word that opens in spring.';
EVOLUTION_GLOSSARY.STONE = 'A word too heavy to rot.';
EVOLUTION_GLOSSARY.FLY = 'A verb with wings.';
EVOLUTION_GLOSSARY.SEA = 'The largest page of all.';
EVOLUTION_GLOSSARY.SALT = 'The tears of the sea, kept dry.';
EVOLUTION_GLOSSARY.ICE = 'Water, holding its breath.';
EVOLUTION_GLOSSARY.BERG = 'The part of the mountain you cannot see.';
EVOLUTION_GLOSSARY.RAIN = 'The sky, falling in drops.';
EVOLUTION_GLOSSARY.BOW = 'A curve that promises colour.';
EVOLUTION_GLOSSARY.SNOW = 'Rain, dressed in white.';
EVOLUTION_GLOSSARY.FLAKE = 'A piece of winter, too light to hold.';
EVOLUTION_GLOSSARY.GOLD = 'The colour of a word well kept.';
EVOLUTION_GLOSSARY.FISH = 'A swimmer that never drowns.';
EVOLUTION_GLOSSARY.BUTTER = 'Sunshine, churned thick.';
EVOLUTION_GLOSSARY.DRAGON = 'A word with teeth and wings.';
EVOLUTION_GLOSSARY.HONEY = 'The summer, kept in a jar.';
EVOLUTION_GLOSSARY.EARTH = 'The ground the dictionary stands on.';
EVOLUTION_GLOSSARY.QUAKE = 'The ground, remembering it can move.';
EVOLUTION_GLOSSARY.WORK = 'What hands do when words fail.';
EVOLUTION_GLOSSARY.BOOK = 'A house where words live.';
EVOLUTION_GLOSSARY.WORM = 'A reader of the smallest pages.';
EVOLUTION_GLOSSARY.COB = 'A corner where dust gathers.';
EVOLUTION_GLOSSARY.WEB = 'A net woven from patience.';
EVOLUTION_GLOSSARY.SPIDER = 'The weaver of the dark corners.';
EVOLUTION_GLOSSARY.GHOST = 'A word that outlived its speaker.';
EVOLUTION_GLOSSARY.TOWN = 'A gathering of doors and windows.';
EVOLUTION_GLOSSARY.WITCH = 'A woman the dictionary is afraid of.';
EVOLUTION_GLOSSARY.CRAFT = 'The making of small impossible things.';
EVOLUTION_GLOSSARY.SPELL = 'A word that does what it says.';
EVOLUTION_GLOSSARY.CANDLE = 'A small sun with a short life.';
EVOLUTION_GLOSSARY.DEAD = 'What the Rot leaves behind.';
EVOLUTION_GLOSSARY.WOOD = 'A tree, remembering the forest.';
EVOLUTION_GLOSSARY.BLACK = 'The colour of the space between words.';
EVOLUTION_GLOSSARY.BIRD = 'A song that learned to fly.';
