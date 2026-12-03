// encounters.js — §9 encounters between rounds (seeded 60% from round 2 on),
// plus the two special end-of-run encounters and the shop cameo.
// Effects are applied through state.pending (next-round modifiers) and coins.
export const ENCOUNTERS = [
  { id: 'eye-tailor', roster: '01', name: 'The Eye Tailor',
    lines: ['"A word for an eye, Keeper. Fair trade."', 'His coat is stitched with eyes. Every one of them blinks at you.'],
    choices: [
      { label: 'Lend an eye', desc: '+15 coins', apply: (s) => s.addCoins(15) },
      { label: 'Refuse', desc: 'Next round target +10%', apply: (s) => { s.pending.targetMult *= 1.10; } },
    ] },
  { id: 'second-counter', roster: '03', name: 'The Second Counter',
    lines: ['"I have counted the seconds until you die."', 'He holds out a pocket watch that ticks backwards.'],
    choices: [
      { label: 'Hear the minute', desc: 'Next round +10 seconds', apply: (s) => { s.pending.extraTime += 10; } },
      { label: 'Cover your ears', desc: '-5 coins, combo starts at x1.25', apply: (s) => { s.addCoins(-5); s.pending.comboStart = 1; } },
    ] },
  { id: 'mother-keys', roster: '04', name: 'Mother of Keys',
    lines: ['"Every key opens a door. Some doors were never built."', 'She jingles a ring of keys that do not exist yet.'],
    choices: [
      { label: 'Open the unmapped door', desc: '+20 coins', apply: (s) => s.addCoins(20) },
      { label: 'Keep the keys', desc: 'Free random Common joker (or +10 coins)', apply: (s) => s.grantFreeJoker('Common') },
    ] },
  { id: 'rain-child', roster: '05', name: 'The Rain Child',
    lines: ['"It only rains over me."', 'She stands under a small cloud of her own, holding an umbrella too big for her.'],
    choices: [
      { label: 'Share your umbrella', desc: 'Next round +10 seconds', apply: (s) => { s.pending.extraTime += 10; } },
      { label: 'Walk away dry', desc: '+8 coins', apply: (s) => s.addCoins(8) },
    ] },
  { id: 'empty-cradle', roster: '07', name: 'The Empty Cradle',
    lines: ['"Rock it. It likes that."', 'The cradle rocks itself, very slowly, in a room with no wind.'],
    choices: [
      { label: 'Rock the cradle', desc: '+12 coins', apply: (s) => s.addCoins(12) },
      { label: 'Leave it rocking', desc: 'Next round +5 seconds', apply: (s) => { s.pending.extraTime += 5; } },
    ] },
  { id: 'long-neck', roster: '17', name: 'The Long Neck',
    lines: ['"Your hat. It fell somewhere high."', 'His neck unfolds, joint by joint, toward the ceiling.'],
    choices: [
      { label: 'Let him fetch it', desc: '+1 joker slot this run (max 6)', apply: (s) => { s.maxJokerSlots = Math.min(6, s.maxJokerSlots + 1); } },
      { label: 'Look away', desc: '+10 coins', apply: (s) => s.addCoins(10) },
    ] },
  { id: 'porcelain-man', roster: '20', name: 'The Porcelain Man',
    lines: ['"I dropped a piece of myself. It is small and white."', 'A thin crack runs across his cheek like a river on a map.'],
    choices: [
      { label: 'Help find the shard', desc: '+15 coins', apply: (s) => s.addCoins(15) },
      { label: 'Let him crack further', desc: 'Next round target -10%', apply: (s) => { s.pending.targetMult *= 0.90; } },
    ] },
  { id: 'two-shadows', roster: '21', name: 'The Woman of Two Shadows',
    lines: ['"One shadow is mine. The other is... negotiating."', 'Her second shadow stands a step behind her, facing the wrong way.'],
    choices: [
      { label: 'Free the second shadow', desc: 'Next round combo window 16s', apply: (s) => { s.pending.comboWindow = 16; } },
      { label: 'Keep both shadows', desc: '+10 coins', apply: (s) => s.addCoins(10) },
    ] },
  { id: 'wick-child', roster: '28', name: 'The Wick Child',
    lines: ['"Light me. I am cold."', 'A candle burns where his head should be. The flame leans toward you.'],
    choices: [
      { label: 'Light his wick', desc: 'Next round +8 seconds', apply: (s) => { s.pending.extraTime += 8; } },
      { label: 'Blow it out', desc: '+12 coins', apply: (s) => s.addCoins(12) },
    ] },
  { id: 'blind-librarian', roster: '33', name: 'The Blind Librarian',
    lines: ['"I read with my fingers. The books read me back."', 'His eyes are closed. His hands move across a page that is blank.'],
    choices: [
      { label: 'Let him read you a page', desc: 'Reveal 3 uncompleted evolution recipes', apply: (s) => s.revealRecipes(3) },
      { label: 'Read to him', desc: '+10 coins', apply: (s) => s.addCoins(10) },
    ] },
  { id: 'well-fisher', roster: '35', name: 'The Well Fisher',
    lines: ['"The well gives back what it takes. Eventually."', 'He reels in a line that goes down further than the well is deep.'],
    choices: [
      { label: 'Let him fish up a lost thing', desc: '+18 coins', apply: (s) => s.addCoins(18) },
      { label: 'Fish with him', desc: 'Next round starts with +30 score', apply: (s) => { s.pending.startScore += 30; } },
    ] },
  { id: 'ninth-hand', roster: '36', name: 'The Ninth Hand',
    lines: ['"Count my hands. All of them."', 'Nine hands wave at you from one sleeve, out of turn.'],
    choices: [
      { label: 'Count: nine', desc: '+20 coins', apply: (s) => s.addCoins(20) },
      { label: 'Count: eight', desc: '-10 coins', apply: (s) => s.addCoins(-10) },
    ] },
  { id: 'uninvited-guest', roster: '43', name: 'The Uninvited Guest',
    lines: ['"I have lived here for years. You simply never noticed."', 'She stands in the doorway of a room that has no door.'],
    choices: [
      { label: 'Invite her in', desc: '+25 coins, next round target +10%', apply: (s) => { s.addCoins(25); s.pending.targetMult *= 1.10; } },
      { label: 'Bar the door', desc: '-5 coins, next round +5 seconds', apply: (s) => { s.addCoins(-5); s.pending.extraTime += 5; } },
    ] },
  { id: 'telephone-child', roster: '45', name: 'The Telephone Child',
    lines: ['"It is ringing. It is your voice."', 'He holds a dead phone to his ear, listening very carefully.'],
    choices: [
      { label: 'Answer the dead phone', desc: '+15 coins', apply: (s) => s.addCoins(15) },
      { label: 'Hang up', desc: 'Next round combo starts at x1.5', apply: (s) => { s.pending.comboStart = 2; } },
    ] },
  { id: 'buried-wing', roster: '46', name: 'The Buried Wing',
    lines: ['"Dig where I point. The flapping is getting louder."', 'Beneath the floorboards, something feathered is trying to get out.'],
    choices: [
      { label: 'Dig where he points', desc: '+22 coins', apply: (s) => s.addCoins(22) },
      { label: 'Refuse to dig', desc: 'Next round target -10%', apply: (s) => { s.pending.targetMult *= 0.90; } },
    ] },
  { id: 'painter-emptiness', roster: '47', name: 'The Painter of Emptiness',
    lines: ['"Sit for me. The portrait will appear later."', 'His frame is empty. His brush moves anyway.'],
    choices: [
      { label: 'Sit for the portrait', desc: '+10 coins, unlock his gallery page', apply: (s) => { s.addCoins(10); s.codex.unlockGallery('painter-emptiness'); } },
      { label: 'Walk past the frame', desc: '+5 coins', apply: (s) => s.addCoins(5) },
    ] },
];

// Special end-of-run encounters (§9). Triggered once when a run ends at
// round 10+ (win or loss). 48 has a choice; 49 appears on Game Over, no choice.
export const SPECIAL_KING = {
  id: 'forgotten-king', roster: '48', name: 'The Forgotten King',
  lines: ['"My kingdom cracked with my crown."', 'A king sits on a throne of broken words. His crown is in pieces.'],
  choices: [
    { label: 'Restore his kingdom', desc: '+50 coins to the run total, codex entry', apply: (s) => { s.stats.coinsEarned += 50; s.coins += 50; } },
    { label: 'Let it stay forgotten', desc: 'Codex entry only', apply: () => {} },
  ],
};

export const SPECIAL_CURTAIN = {
  id: 'curtain', roster: '49', name: 'The One Behind the Curtain',
  lines: ['It does not speak. It watches. The curtain never moves — but the eyes behind it follow you.'],
};

// The Bearer of a Thousand Names (44): shop cameo, flavour only, no effect.
export const BEARER_CAMEO = {
  id: 'bearer', roster: '44', name: 'The Bearer of a Thousand Names',
  line: 'A customer in a thousand masks buys nothing, and pays for everything.',
};

// Pick the next encounter (seeded): 60% chance from round 2 on, each at most
// once per run. Returns an encounter object or null.
export function rollEncounter(rng, round, usedIds) {
  if (round < 2) return null;
  if (rng.float() >= 0.60) return null;
  const remaining = ENCOUNTERS.filter((e) => !usedIds.has(e.id));
  if (!remaining.length) return null;
  return rng.pick(remaining);
}
