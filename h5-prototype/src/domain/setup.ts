import { AI_NAME_POOL, HUMAN_SEAT_ID, PERSONALITY_INFO, ROLE_DECK, SEAT_COUNT, campOf } from './constants';
import type { AiBrain, PersonalityId, Role, SeatState, StartMatchConfig } from './types';

interface DemoSetup {
  roomId: string;
  seed: number;
  seats: SeatState[];
  aiBrains: Record<number, AiBrain>;
}

const PERSONALITY_SEQUENCE: PersonalityId[] = ['anchor', 'aggressor', 'analyst', 'chaotic'];

const createSeededRandom = (seed: number) => {
  let current = seed >>> 0;

  return () => {
    current = (current * 1664525 + 1013904223) >>> 0;
    return current / 4294967296;
  };
};

const shuffle = <T,>(items: T[], random: () => number) => {
  const cloned = [...items];
  for (let index = cloned.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [cloned[index], cloned[swapIndex]] = [cloned[swapIndex], cloned[index]];
  }
  return cloned;
};

const removeRoleFromDeck = (deck: Role[], role: Role) => {
  const index = deck.indexOf(role);
  if (index >= 0) {
    deck.splice(index, 1);
  }
};

export function createDemoSetup(config: StartMatchConfig): DemoSetup {
  const seed = Date.now() % 1000000000;
  const random = createSeededRandom(seed);
  const deck = [...ROLE_DECK];

  const humanRole =
    config.preferredRole === 'random'
      ? deck.splice(Math.floor(random() * deck.length), 1)[0]
      : config.preferredRole;

  if (config.preferredRole !== 'random') {
    removeRoleFromDeck(deck, config.preferredRole);
  }

  const shuffledRoles = shuffle(deck, random);
  const shuffledNames = shuffle(AI_NAME_POOL, random);
  const seats: SeatState[] = [];

  seats.push({
    seatId: HUMAN_SEAT_ID,
    nickname: config.nickname.trim() || '测试玩家',
    isHuman: true,
    role: humanRole,
    camp: campOf(humanRole),
    alive: true,
    accentHue: 38,
  });

  for (let seatId = 2; seatId <= SEAT_COUNT; seatId += 1) {
    const personalityId = PERSONALITY_SEQUENCE[(seatId - 2) % PERSONALITY_SEQUENCE.length];
    seats.push({
      seatId,
      nickname: shuffledNames[seatId - 2] ?? `AI-${seatId}`,
      isHuman: false,
      role: shuffledRoles[seatId - 2],
      camp: campOf(shuffledRoles[seatId - 2]),
      alive: true,
      personalityId,
      personalityLabel: PERSONALITY_INFO[personalityId].label,
      accentHue: 195 + Math.floor(random() * 120),
    });
  }

  const aiBrains: Record<number, AiBrain> = {};
  for (const seat of seats.filter((item) => !item.isHuman)) {
    const personality = PERSONALITY_INFO[seat.personalityId!];
    const suspicion: Record<number, number> = {};

    for (const target of seats) {
      if (target.seatId === seat.seatId) {
        continue;
      }

      const alignmentOffset =
        seat.role === 'werewolf' && target.role === 'werewolf'
          ? -0.42
          : seat.role === 'werewolf'
            ? 0.16
            : 0;

      suspicion[target.seatId] = Math.min(
        0.82,
        Math.max(0.08, 0.35 + alignmentOffset + (random() - 0.5) * 0.22),
      );
    }

    aiBrains[seat.seatId] = {
      seatId: seat.seatId,
      aggression: personality.aggression,
      bluffRate: personality.bluffRate,
      willingnessToClaim: personality.willingnessToClaim,
      trustBias: personality.trustBias,
      suspicion,
    };
  }

  return {
    roomId: `demo-${seed.toString(36)}`,
    seed,
    seats,
    aiBrains,
  };
}
