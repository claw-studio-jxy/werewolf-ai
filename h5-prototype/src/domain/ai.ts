import { CAMP_LABELS, HUMAN_SEAT_ID, PERSONALITY_INFO, ROLE_LABELS } from './constants';
import type { AiBrain, AiSpeechPlan, AuthorityState, Camp, Role, SeatState, SpeechMeta } from './types';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const average = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((sum, item) => sum + item, 0) / values.length;

const randomItem = <T,>(values: T[], seed: number) => values[Math.abs(seed) % values.length];

const aliveSeats = (state: AuthorityState) => state.seats.filter((seat) => seat.alive);

const aliveOthers = (state: AuthorityState, actorSeatId: number) =>
  aliveSeats(state).filter((seat) => seat.seatId !== actorSeatId);

const findSeat = (state: AuthorityState, seatId: number) =>
  state.seats.find((seat) => seat.seatId === seatId);

const checkedWolfTarget = (state: AuthorityState, seerSeatId: number) =>
  [...(state.seerFindings[seerSeatId] ?? [])]
    .reverse()
    .find((item) => item.result === 'wolves' && findSeat(state, item.targetSeatId)?.alive)?.targetSeatId;

const latestPublicSuspect = (state: AuthorityState) =>
  [...state.timeline]
    .reverse()
    .find((event) => event.visibility === 'public' && event.meta?.suspectSeatId !== undefined)?.meta?.suspectSeatId;

const influentialSeats = (state: AuthorityState) => {
  const influenceMap: Record<number, number> = {};
  for (const seat of state.seats) {
    influenceMap[seat.seatId] = 0.2;
  }

  for (const event of state.timeline) {
    if (event.type !== 'speech' || event.actorSeatId === undefined) {
      continue;
    }

    influenceMap[event.actorSeatId] += 0.12;
    if (event.meta?.claim) {
      influenceMap[event.actorSeatId] += 0.15;
    }
  }

  return influenceMap;
};

export function analyzeSpeech(text: string): SpeechMeta {
  const meta: SpeechMeta = {};
  const claimMatch = [
    ['预言家', 'seer'],
    ['女巫', 'witch'],
    ['猎人', 'hunter'],
    ['村民', 'villager'],
  ].find(([keyword]) => text.includes(keyword));

  if (claimMatch) {
    meta.claim = claimMatch[1] as Exclude<Role, 'werewolf'>;
  }

  const mentionedSeats = [...text.matchAll(/(10|[1-9])\s*号/g)].map((match) => Number(match[1]));
  if (
    mentionedSeats.length > 0 &&
    ['查杀', '像狼', '狼人', '匪', '问题最大', '先出'].some((keyword) => text.includes(keyword))
  ) {
    meta.suspectSeatId = mentionedSeats[0];
  }

  if (
    mentionedSeats.length > 0 &&
    ['金水', '好人', '认好', '能放'].some((keyword) => text.includes(keyword))
  ) {
    meta.trustSeatId = mentionedSeats[0];
  }

  return meta;
}

export function applySpeechMetaToBrains(state: AuthorityState, actorSeatId: number, meta: SpeechMeta) {
  const actorSeat = findSeat(state, actorSeatId);
  if (!actorSeat) {
    return;
  }

  if (meta.claim && actorSeat.claimedRole === undefined) {
    actorSeat.claimedRole = meta.claim;
  }

  for (const seat of state.seats) {
    if (seat.isHuman || !seat.alive || seat.seatId === actorSeatId) {
      continue;
    }

    const brain = state.aiBrains[seat.seatId];
    if (!brain) {
      continue;
    }

    if (meta.suspectSeatId && meta.suspectSeatId in brain.suspicion) {
      const delta = seat.role === 'werewolf' && actorSeat.role === 'werewolf' ? -0.12 : 0.1;
      brain.suspicion[meta.suspectSeatId] = clamp(brain.suspicion[meta.suspectSeatId] + delta, 0.02, 0.98);
    }

    if (meta.trustSeatId && meta.trustSeatId in brain.suspicion) {
      brain.suspicion[meta.trustSeatId] = clamp(brain.suspicion[meta.trustSeatId] - 0.08, 0.02, 0.98);
    }

    if (meta.claim === 'seer' && actorSeat.role !== 'seer') {
      brain.suspicion[actorSeatId] = clamp(brain.suspicion[actorSeatId] + 0.14, 0.02, 0.98);
    }
  }
}

export function applyVoteImpact(state: AuthorityState, voteTargetId: number | null, voters: number[]) {
  if (!voteTargetId) {
    return;
  }

  const eliminatedSeat = findSeat(state, voteTargetId);
  if (!eliminatedSeat) {
    return;
  }

  for (const seat of state.seats) {
    if (seat.isHuman || !seat.alive) {
      continue;
    }

    const brain = state.aiBrains[seat.seatId];
    if (!brain) {
      continue;
    }

    for (const voter of voters) {
      if (voter === seat.seatId || !(voter in brain.suspicion)) {
        continue;
      }

      const delta =
        eliminatedSeat.camp === 'wolves'
          ? -0.09
          : voters.includes(HUMAN_SEAT_ID) && voter === HUMAN_SEAT_ID
            ? 0.08
            : 0.04;
      brain.suspicion[voter] = clamp(brain.suspicion[voter] + delta, 0.02, 0.98);
    }

    if (voteTargetId in brain.suspicion) {
      brain.suspicion[voteTargetId] = eliminatedSeat.camp === 'wolves' ? 0.96 : 0.18;
    }
  }
}

export function chooseWolfTarget(state: AuthorityState): number {
  const wolves = aliveSeats(state).filter((seat) => seat.role === 'werewolf');
  const candidates = aliveSeats(state).filter((seat) => seat.role !== 'werewolf');
  const influenceMap = influentialSeats(state);

  const scored = candidates.map((seat) => {
    const sharedPressure = average(
      wolves.map((wolf) => state.aiBrains[wolf.seatId]?.suspicion[seat.seatId] ?? 0.48),
    );
    const humanPenalty = seat.seatId === HUMAN_SEAT_ID && state.round <= 2 ? -0.22 : 0;
    const claimThreat = seat.claimedRole === 'seer' ? 0.24 : seat.claimedRole === 'witch' ? 0.16 : 0;
    return {
      seatId: seat.seatId,
      score: sharedPressure + (influenceMap[seat.seatId] ?? 0) + claimThreat + humanPenalty,
    };
  });

  scored.sort((left, right) => right.score - left.score);
  return scored[0]?.seatId ?? candidates[0]?.seatId ?? HUMAN_SEAT_ID;
}

export function chooseSeerCheck(state: AuthorityState, seerSeatId: number): number {
  const checked = new Set(state.seerFindings[seerSeatId]?.map((item) => item.targetSeatId) ?? []);
  const candidates = aliveOthers(state, seerSeatId).filter((seat) => !checked.has(seat.seatId));
  const brain = state.aiBrains[seerSeatId];

  if (candidates.length === 0) {
    return aliveOthers(state, seerSeatId)[0]?.seatId ?? HUMAN_SEAT_ID;
  }

  const scored = candidates.map((seat) => ({
    seatId: seat.seatId,
    score: (brain?.suspicion[seat.seatId] ?? 0.5) + (seat.seatId === HUMAN_SEAT_ID ? 0.05 : 0),
  }));
  scored.sort((left, right) => right.score - left.score);
  return scored[0].seatId;
}

export function chooseVoteTarget(state: AuthorityState, actorSeatId: number): number {
  const actor = findSeat(state, actorSeatId);
  const candidates = aliveOthers(state, actorSeatId);

  if (!actor || candidates.length === 0) {
    return HUMAN_SEAT_ID;
  }

  if (actor.role === 'seer') {
    const wolfId = checkedWolfTarget(state, actorSeatId);
    if (wolfId) {
      return wolfId;
    }
  }

  if (actor.role === 'werewolf') {
    const recentSuspect = latestPublicSuspect(state);
    if (recentSuspect) {
      const suspectSeat = findSeat(state, recentSuspect);
      if (suspectSeat?.alive && suspectSeat.role !== 'werewolf') {
        return recentSuspect;
      }
    }
  }

  const brain = state.aiBrains[actorSeatId];
  const scored = candidates.map((seat) => {
    const suspicion = brain?.suspicion[seat.seatId] ?? 0.5;
    const claimPressure =
      seat.claimedRole === 'seer'
        ? actor.role === 'werewolf'
          ? 0.18
          : -0.08
        : seat.claimedRole
          ? 0.05
          : 0;
    const sameCampPenalty = actor.role === 'werewolf' && seat.role === 'werewolf' ? -10 : 0;
    return {
      seatId: seat.seatId,
      score: suspicion + claimPressure + sameCampPenalty,
    };
  });

  scored.sort((left, right) => right.score - left.score);
  return scored[0].seatId;
}

export function chooseWitchAction(state: AuthorityState, witchSeatId: number) {
  const resources = state.witchResourcesBySeat[witchSeatId];
  const pendingVictim = state.nightState.pendingVictimId
    ? findSeat(state, state.nightState.pendingVictimId)
    : undefined;

  const shouldHeal =
    !resources.healUsed &&
    pendingVictim !== undefined &&
    (pendingVictim.seatId === HUMAN_SEAT_ID ||
      pendingVictim.claimedRole === 'seer' ||
      pendingVictim.claimedRole === 'witch' ||
      state.round === 1);

  let poisonTargetId: number | null = null;
  if (!resources.poisonUsed) {
    const targets = aliveOthers(state, witchSeatId)
      .map((seat) => ({
        seatId: seat.seatId,
        score: average(
          Object.values(state.aiBrains)
            .filter((brain) => brain.seatId !== seat.seatId)
            .map((brain) => brain.suspicion[seat.seatId] ?? 0.5),
        ),
      }))
      .filter((item) => item.score > 0.76)
      .sort((left, right) => right.score - left.score);

    poisonTargetId = targets[0]?.seatId ?? null;
  }

  return {
    heal: shouldHeal,
    poisonTargetId,
  };
}

export function chooseHunterShot(state: AuthorityState, hunterSeatId: number): number {
  const candidates = aliveOthers(state, hunterSeatId);
  const scored = candidates
    .map((seat) => ({
      seatId: seat.seatId,
      score: average(
        Object.values(state.aiBrains)
          .map((brain) => brain.suspicion[seat.seatId] ?? 0.48)
          .concat(seat.seatId === HUMAN_SEAT_ID ? [0.28] : []),
      ),
    }))
    .sort((left, right) => right.score - left.score);

  return scored[0]?.seatId ?? HUMAN_SEAT_ID;
}

export function buildAiSpeech(state: AuthorityState, actorSeatId: number): AiSpeechPlan {
  const actor = findSeat(state, actorSeatId);
  if (!actor) {
    return {
      text: '我这轮先过。',
      meta: {},
    };
  }

  const brain = state.aiBrains[actorSeatId] as AiBrain | undefined;
  const suspectSeatId = chooseVoteTarget(state, actorSeatId);
  const trustCandidates = aliveOthers(state, actorSeatId)
    .map((seat) => ({
      seatId: seat.seatId,
      score: 1 - (brain?.suspicion[seat.seatId] ?? 0.48),
    }))
    .sort((left, right) => right.score - left.score);
  const trustSeatId = trustCandidates[0]?.seatId;
  const suspectSeat = findSeat(state, suspectSeatId);
  const trustSeat = trustSeatId ? findSeat(state, trustSeatId) : undefined;
  const personality = actor.personalityId ? PERSONALITY_INFO[actor.personalityId] : undefined;
  const meta: SpeechMeta = {};

  if (actor.role === 'seer') {
    const wolfTargetId = checkedWolfTarget(state, actorSeatId);
    if (wolfTargetId) {
      meta.claim = 'seer';
      meta.suspectSeatId = wolfTargetId;
      return {
        text: `我给清晰信息，我是预言家，昨晚验了 ${wolfTargetId} 号，结果是狼人，今天直接出 ${wolfTargetId}。`,
        meta,
      };
    }
  }

  if (
    actor.role === 'werewolf' &&
    personality &&
    personality.bluffRate > 0.5 &&
    state.round >= 2 &&
    Math.abs(state.seed + actorSeatId + state.round) % 3 === 0
  ) {
    meta.claim = randomItem(['villager', 'hunter'], actorSeatId + state.round) as Exclude<Role, 'werewolf'>;
  }

  meta.suspectSeatId = suspectSeatId;
  if (trustSeat?.seatId !== suspectSeatId) {
    meta.trustSeatId = trustSeat?.seatId;
  }

  const personaText =
    actor.personalityId === 'aggressor'
      ? `我今天不接受 ${suspectSeat?.seatId} 号继续混过去。`
      : actor.personalityId === 'analyst'
        ? `${suspectSeat?.seatId} 号的逻辑断层最大，我会优先点他。`
        : actor.personalityId === 'chaotic'
          ? `场上节奏别被带偏，${suspectSeat?.seatId} 号和 ${trustSeat?.seatId} 号我只认一个。`
          : `我先保 ${trustSeat?.seatId} 号，${suspectSeat?.seatId} 号在我这里像问题位。`;

  const roleLead =
    meta.claim && meta.claim !== 'villager'
      ? `我先拍身份，我是${ROLE_LABELS[meta.claim]}。`
      : actor.role === 'werewolf'
        ? '我先给结论。'
        : `我站在${CAMP_LABELS.town}视角说。`;

  return {
    text: `${roleLead}${personaText}`,
    meta,
  };
}
