// The words that open her chest: common five-letter English words, each with
// five different letters (so the five hidden letters can always be told apart).
// A New Game draws a fresh word at random and never repeats one until every
// word in the pool has been used.

export const WORD_POOL: readonly string[] = [
  'ABOUT', 'ABOVE', 'ACORN', 'ACTOR', 'ACUTE', 'ADMIT', 'ADOPT', 'ADULT', 'AFTER', 'AGENT', 'ALBUM', 'ALERT', 'ALIEN', 'ALIGN',
  'ALIKE', 'ALONE', 'ALONG', 'ALTER', 'AMBER', 'AMPLE', 'ANGEL', 'ANGER', 'ANGLE', 'ANGRY', 'ANKLE', 'APRON', 'ARISE', 'ASIDE',
  'ASKED', 'AUDIO', 'AVOID', 'AWOKE', 'BACON', 'BADGE', 'BAKED', 'BAKER', 'BANJO', 'BARON', 'BASIC', 'BATCH', 'BEACH', 'BEARD',
  'BEAST', 'BEGAN', 'BEING', 'BELOW', 'BENCH', 'BIRTH', 'BLACK', 'BLADE', 'BLAME', 'BLAND', 'BLANK', 'BLAST', 'BLAZE', 'BLEAK',
  'BLEND', 'BLIND', 'BLINK', 'BLOCK', 'BLOND', 'BLOWN', 'BLUES', 'BLUNT', 'BLURT', 'BLUSH', 'BOARD', 'BOAST', 'BONUS', 'BORNE',
  'BOUND', 'BOXER', 'BRACE', 'BRAID', 'BRAIN', 'BRAKE', 'BRAND', 'BRAVE', 'BREAD', 'BREAK', 'BRICK', 'BRIDE', 'BRIEF', 'BRING',
  'BRINK', 'BRISK', 'BROAD', 'BROKE', 'BROWN', 'BRUSH', 'BUILT', 'BURNT', 'BURST', 'BUYER', 'CABIN', 'CABLE', 'CAMEL', 'CANDY',
  'CANOE', 'CARGO', 'CAROL', 'CHAIN', 'CHAIR', 'CHALK', 'CHAMP', 'CHANT', 'CHAOS', 'CHARM', 'CHART', 'CHASE', 'CHEAP', 'CHEAT',
  'CHEST', 'CHIEF', 'CHILD', 'CHINA', 'CHOIR', 'CHORD', 'CHOSE', 'CLAIM', 'CLAMP', 'CLASP', 'CLEAN', 'CLEAR', 'CLERK', 'CLIMB',
  'CLING', 'CLOAK', 'CLOSE', 'CLOTH', 'CLOUD', 'CLOWN', 'COAST', 'COMET', 'CORAL', 'COUNT', 'COURT', 'COVER', 'CRANE', 'CRASH',
  'CRATE', 'CRAVE', 'CRAWL', 'CRAZY', 'CREAK', 'CREAM', 'CRIED', 'CRIME', 'CRISP', 'CROWD', 'CROWN', 'CRUEL', 'CRUMB', 'CRUSH',
  'CRUST', 'CURVE', 'DAILY', 'DAIRY', 'DANCE', 'DEALT', 'DEATH', 'DEBUT', 'DECAY', 'DECOY', 'DELAY', 'DEPTH', 'DEVIL', 'DIALS',
  'DIARY', 'DINER', 'DIRTY', 'DOUBT', 'DOUGH', 'DOZEN', 'DRAFT', 'DRAIN', 'DRAKE', 'DRANK', 'DRAWN', 'DREAM', 'DRIFT', 'DRINK',
  'DRIVE', 'DRONE', 'DROWN', 'DRUNK', 'DUSTY', 'DWARF', 'DWELT', 'EARLY', 'EARTH', 'EBONY', 'ELBOW', 'EMPTY', 'ENJOY', 'ENTRY',
  'EQUAL', 'EXTRA', 'FABLE', 'FAINT', 'FAITH', 'FALSE', 'FANCY', 'FAULT', 'FEAST', 'FIBER', 'FIELD', 'FIEND', 'FIERY', 'FIGHT',
  'FINAL', 'FIRST', 'FLAME', 'FLANK', 'FLASH', 'FLASK', 'FLESH', 'FLING', 'FLINT', 'FLOAT', 'FLOCK', 'FLOUR', 'FLOWN', 'FLUID',
  'FLUSH', 'FOCAL', 'FORCE', 'FORGE', 'FORTH', 'FORUM', 'FOUND', 'FRAME', 'FRANK', 'FRAUD', 'FRESH', 'FRIED', 'FRONT', 'FROST',
  'FROZE', 'FRUIT', 'FUDGE', 'FUNGI', 'GAMER', 'GHOST', 'GIANT', 'GLARE', 'GLAZE', 'GLEAM', 'GLIDE', 'GLOBE', 'GLOVE', 'GRACE',
  'GRADE', 'GRAIN', 'GRAND', 'GRANT', 'GRAPE', 'GRAPH', 'GRASP', 'GRAVE', 'GRAVY', 'GREAT', 'GRIEF', 'GRIME', 'GRIND', 'GROAN',
  'GROUP', 'GROWL', 'GROWN', 'GUARD', 'GUEST', 'GUIDE', 'GUILT', 'HABIT', 'HANDY', 'HARDY', 'HASTE', 'HATER', 'HAUNT', 'HAVEN',
  'HEART', 'HEAVY', 'HEIST', 'HINGE', 'HOARD', 'HOIST', 'HONEY', 'HORSE', 'HOTEL', 'HOUND', 'HOUSE', 'HOVER', 'HUMAN', 'HUMID',
  'IDEAL', 'IMAGE', 'INDEX', 'IVORY', 'JOINT', 'JUDGE', 'JUICE', 'KNELT', 'KNIFE', 'LABOR', 'LANCE', 'LASER', 'LATCH', 'LATER',
  'LAUGH', 'LAYER', 'LEANT', 'LEARN', 'LEASH', 'LEMON', 'LIGHT', 'LIMBO', 'LINER', 'LODGE', 'LOFTY', 'LOGIC', 'LOVED', 'LOWER',
  'LUCID', 'LUNAR', 'LYING', 'MAGIC', 'MAJOR', 'MAKER', 'MANOR', 'MAPLE', 'MARCH', 'MARSH', 'MATCH', 'MAYBE', 'MAYOR', 'MEDAL',
  'MELON', 'MERCY', 'METAL', 'MIGHT', 'MINER', 'MINUS', 'MIRTH', 'MISTY', 'MODEL', 'MOIST', 'MONEY', 'MONTH', 'MORAL', 'MOTEL',
  'MOUND', 'MOUNT', 'MOURN', 'MOUSE', 'MOUTH', 'MOVIE', 'MUSIC', 'NAKED', 'NICHE', 'NIGHT', 'NOBLE', 'NOISE', 'NORTH', 'NOVEL',
  'NURSE', 'OCEAN', 'OFTEN', 'OLIVE', 'ONSET', 'OPERA', 'ORBIT', 'OTHER', 'OUGHT', 'OUNCE', 'PAINT', 'PANEL', 'PANIC', 'PAUSE',
  'PEACH', 'PEARL', 'PHASE', 'PHONE', 'PIANO', 'PILOT', 'PINCH', 'PLACE', 'PLAIN', 'PLANE', 'PLANK', 'PLANT', 'PLATE', 'PLEAD',
  'PLUMB', 'PLUSH', 'POINT', 'POLAR', 'PORCH', 'POUCH', 'POUND', 'POWER', 'PRICE', 'PRIDE', 'PRIME', 'PRINT', 'PRIZE', 'PROBE',
  'PRONE', 'PROSE', 'PROUD', 'PROVE', 'PROWL', 'PUNCH', 'QUAIL', 'QUAKE', 'QUART', 'QUEST', 'QUICK', 'QUIET', 'QUILT', 'QUITE',
  'QUOTE', 'RADIO', 'RAISE', 'RANCH', 'RANGE', 'RAPID', 'RATIO', 'RAVEN', 'REACH', 'REALM', 'REIGN', 'RELAX', 'RHYME', 'RIDGE',
  'RIGHT', 'RINGS', 'RIVAL', 'RIVET', 'ROAST', 'ROBIN', 'ROUGH', 'ROUND', 'ROUTE', 'ROYAL', 'RUSTY', 'SAINT', 'SALTY', 'SAUCE',
  'SCALD', 'SCALE', 'SCALP', 'SCARE', 'SCARF', 'SCARY', 'SCENT', 'SCOLD', 'SCONE', 'SCOPE', 'SCORE', 'SCORN', 'SCOUT', 'SCRAP',
  'SHADE', 'SHAKE', 'SHAKY', 'SHALE', 'SHAME', 'SHAPE', 'SHARE', 'SHARK', 'SHARP', 'SHAVE', 'SHAWL', 'SHELF', 'SHIFT', 'SHINE',
  'SHIRT', 'SHOCK', 'SHONE', 'SHORE', 'SHORT', 'SHOUT', 'SHOWN', 'SHRUG', 'SIGHT', 'SILKY', 'SINCE', 'SKATE', 'SLAIN', 'SLANT',
  'SLATE', 'SLEPT', 'SLICE', 'SLIDE', 'SLIME', 'SLOPE', 'SMART', 'SMEAR', 'SMILE', 'SMIRK', 'SMITH', 'SMOKE', 'SNACK', 'SNAIL',
  'SNAKE', 'SNARE', 'SNEAK', 'SOLAR', 'SOLID', 'SOUND', 'SOUTH', 'SPACE', 'SPADE', 'SPARE', 'SPARK', 'SPAWN', 'SPEAK', 'SPEAR',
  'SPELT', 'SPICE', 'SPICY', 'SPIKE', 'SPINE', 'SPITE', 'SPLIT', 'SPOIL', 'SPOKE', 'SPORT', 'SPOUT', 'SPRAY', 'STAGE', 'STAIN',
  'STAIR', 'STAKE', 'STALE', 'STALK', 'STAMP', 'STAND', 'STARE', 'STARK', 'STEAK', 'STEAL', 'STEAM', 'STERN', 'STICK', 'STING',
  'STOCK', 'STOLE', 'STONE', 'STORM', 'STORY', 'STOVE', 'STRAW', 'STRAY', 'STRIP', 'STUCK', 'STUDY', 'STUMP', 'STUNG', 'SUGAR',
  'SUITE', 'SWAMP', 'SWEAR', 'SWEAT', 'SWEPT', 'SWIFT', 'SWING', 'SWORD', 'SWORN', 'TABLE', 'TAMER', 'TANGO', 'TAPER', 'TEARS',
  'TEMPO', 'THANK', 'THEIR', 'THICK', 'THIEF', 'THING', 'THINK', 'THORN', 'THOSE', 'THREW', 'THROW', 'THUMB', 'TIGER', 'TIMER',
  'TIRED', 'TODAY', 'TOKEN', 'TONIC', 'TORCH', 'TOUCH', 'TOUGH', 'TOWEL', 'TOWER', 'TOXIC', 'TRACE', 'TRACK', 'TRADE', 'TRAIL',
  'TRAIN', 'TRAMP', 'TRASH', 'TREAD', 'TREND', 'TRIAL', 'TRIBE', 'TRICK', 'TRIED', 'TRUCE', 'TRUCK', 'TRULY', 'TRUNK', 'TULIP',
  'TUMOR', 'TWICE', 'TWINE', 'ULCER', 'UNCLE', 'UNDER', 'UNITE', 'UNTIL', 'UPSET', 'USHER', 'VAGUE', 'VALID', 'VAPOR', 'VAULT',
  'VENOM', 'VIDEO', 'VIRAL', 'VITAL', 'VOCAL', 'VOICE', 'WAGON', 'WAIST', 'WAITS', 'WALTZ', 'WATCH', 'WATER', 'WEARY', 'WHALE',
  'WHEAT', 'WHILE', 'WHITE', 'WHOLE', 'WIDEN', 'WIDTH', 'WINDY', 'WORLD', 'WORST', 'WORTH', 'WOUND', 'WRATH', 'WRECK', 'WRIST',
  'WRITE', 'WRONG', 'WROTE', 'YACHT', 'YEARN', 'YIELD', 'YOUNG', 'YOUTH', 'ZEBRA',
];

const POOL_SET = new Set(WORD_POOL);
const sorted = (w: string) => w.split('').sort().join('');

/** True if `guess` is a real word from the pool made of exactly the same letters as `word`. */
export const isAnagramOf = (guess: string, word: string) => {
  const g = guess.toUpperCase();
  return g === word || (POOL_SET.has(g) && sorted(g) === sorted(word));
};
