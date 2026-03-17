import { env } from '../config/env';
import {
  analyzeSpeech,
  applySpeechMetaToBrains,
  applyVoteImpact,
  buildAiSpeech,
  chooseHunterShot,
  chooseSeerCheck,
  chooseVoteTarget,
  chooseWitchAction,
  chooseWolfTarget,
} from './ai';
import { HUMAN_SEAT_ID, PHASE_LABELS, SPEECH_HINTS, STATUS_COPY, campOf } from './constants';
import { buildReview } from './review';
import { createDemoSetup } from './setup';
import type {
  AuthorityState,
  Camp,
  DeathReason,
  GameEvent,
  GameMode,
  Phase,
  PlayerAction,
  PlayerScopedSnapshot,
  Role,
  SeatState,
  StartMatchConfig,
  VoteState,
  WitchResources,
} from './types';

type Listener = (snapshot: PlayerScopedSnapshot) => void;

const DURATION_MS = {
  matching: 2400,
  nightAction: 12000,
  nightTransition: 1200,
  daybreak: 2400,
  aiSpeech: 1800,
  humanSpeech: 45000,
  vote: 18000,
  hunter: 15000,
  interRound: 1800,
} as const;

const scaleMs = (ms: number) => Math.max(800, Math.round(ms / Math.max(env.demoSpeed, 0.5)));

const now = () => Date.now();

const createEmptyVoteState = (seats: SeatState[]): VoteState => ({
  selections: Object.fromEntries(seats.filter((seat) => seat.alive).map((seat) => [seat.seatId, null])),
});

const aliveSeats = (state: AuthorityState) => state.seats.filter((seat) => seat.alive);

const findSeat = (state: AuthorityState, seatId: number) =>
  state.seats.find((seat) => seat.seatId === seatId);

const roleSeat = (state: AuthorityState, role: Role) =>
  state.seats.find((seat) => seat.role === role);

const aliveRoleSeat = (state: AuthorityState, role: Role) =>
  state.seats.find((seat) => seat.role === role && seat.alive);

export class DemoAuthorityEngine {
  private state: AuthorityState;

  private listeners = new Set<Listener>();

  private timeoutIds = new Set<number>();

  private eventCounter = 0;

  constructor(config: StartMatchConfig) {
    const setup = createDemoSetup(config);
    const seerSeatId = setup.seats.find((seat) => seat.role === 'seer')?.seatId;
    const witchSeatId = setup.seats.find((seat) => seat.role === 'witch')?.seatId;
    const witchResourcesBySeat: Record<number, WitchResources> = {};
    const seerFindings: Record<number, AuthorityState['seerFindings'][number]> = {};

    if (seerSeatId) {
      seerFindings[seerSeatId] = [];
    }

    if (witchSeatId) {
      witchResourcesBySeat[witchSeatId] = {
        healUsed: false,
        poisonUsed: false,
      };
    }

    this.state = {
      roomId: setup.roomId,
      seed: setup.seed,
      mode: config.mode,
      screen: 'match',
      phase: 'idle',
      round: 1,
      dayCount: 0,
      seats: setup.seats,
      aiBrains: setup.aiBrains,
      timeline: [],
      speechOrder: [],
      speechCursor: 0,
      voteState: createEmptyVoteState(setup.seats),
      nightState: {
        wolfTargetId: null,
        seerTargetId: null,
        pendingVictimId: null,
        witch: {
          healDecision: null,
          poisonTargetId: null,
        },
      },
      seerFindings,
      witchResourcesBySeat,
      statusHeadline: STATUS_COPY.matchingTitle,
      statusDescription: STATUS_COPY.matchingDescription,
    };
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  start() {
    this.transitionStatus(
      'match',
      'matching',
      STATUS_COPY.matchingTitle,
      STATUS_COPY.matchingDescription,
      scaleMs(DURATION_MS.matching),
    );

    this.emit();
    this.schedule(scaleMs(DURATION_MS.matching), () => this.completeMatch());
  }

  destroy() {
    this.clearTimers();
    this.listeners.clear();
  }

  getSnapshot(): PlayerScopedSnapshot {
    const playerSeat = findSeat(this.state, HUMAN_SEAT_ID)!;
    const visibleTimeline = this.state.timeline.filter(
      (event) => event.visibility === 'public' || event.ownerSeatId === HUMAN_SEAT_ID,
    );
    const availableAction = this.resolveAvailableAction(playerSeat);
    const debugRoles = Object.fromEntries(this.state.seats.map((seat) => [seat.seatId, seat.role])) as Record<
      number,
      Role
    >;

    return {
      roomId: this.state.roomId,
      mode: this.state.mode,
      screen: this.state.screen,
      phase: this.state.phase,
      round: this.state.round,
      dayCount: this.state.dayCount,
      youSeatId: HUMAN_SEAT_ID,
      youRole: playerSeat.role,
      youCamp: playerSeat.camp,
      youAlive: playerSeat.alive,
      teammateSeatIds:
        playerSeat.role === 'werewolf'
          ? this.state.seats
              .filter((seat) => seat.role === 'werewolf' && seat.seatId !== HUMAN_SEAT_ID)
              .map((seat) => seat.seatId)
          : [],
      seats: this.state.seats.map((seat) => ({
        seatId: seat.seatId,
        nickname: seat.nickname,
        alive: seat.alive,
        isHuman: seat.isHuman,
        voteTargetId: this.state.voteState.selections[seat.seatId] ?? null,
        claimedRole: seat.claimedRole,
        revealedRole:
          this.state.phase === 'gameOver' || seat.seatId === HUMAN_SEAT_ID || (playerSeat.role === 'werewolf' && seat.role === 'werewolf')
            ? seat.role
            : undefined,
        personalityLabel: seat.personalityLabel,
        accentHue: seat.accentHue,
        deathReason: seat.deathReason,
      })),
      timeline: visibleTimeline,
      speechOrder: this.state.speechOrder,
      speechCursor: this.state.speechCursor,
      currentSpeakerSeatId: this.state.currentSpeakerSeatId,
      availableAction,
      availableTargets: this.resolveAvailableTargets(playerSeat, availableAction),
      pendingNightTargetId: this.state.nightState.pendingVictimId,
      seerFindings: this.state.seerFindings[HUMAN_SEAT_ID] ?? [],
      witchResources: this.state.witchResourcesBySeat[HUMAN_SEAT_ID] ?? {
        healUsed: true,
        poisonUsed: true,
      },
      voteState: this.state.voteState,
      statusHeadline: this.state.statusHeadline,
      statusDescription: this.state.statusDescription,
      phaseEndsAt: this.state.phaseEndsAt,
      winner: this.state.winner,
      review: this.state.review,
      speechPlaceholder: SPEECH_HINTS[playerSeat.role],
      debug: {
        seed: this.state.seed,
        rolesBySeat: debugRoles,
      },
    };
  }

  confirmRoleReveal() {
    if (this.state.phase !== 'roleReveal') {
      return;
    }

    this.beginNightPhase();
  }

  submitSpeech(text: string) {
    if (
      this.state.phase !== 'daySpeech' ||
      this.state.currentSpeakerSeatId !== HUMAN_SEAT_ID ||
      !findSeat(this.state, HUMAN_SEAT_ID)?.alive
    ) {
      return;
    }

    const trimmed = text.trim();
    const finalText = trimmed || '我这轮先过，不给多余信息。';
    const meta = analyzeSpeech(finalText);

    this.recordSpeech(HUMAN_SEAT_ID, finalText, meta);
    this.state.speechCursor += 1;
    this.emit();
    this.schedule(scaleMs(500), () => this.advanceSpeechTurn());
  }

  skipSpeech() {
    this.submitSpeech('');
  }

  submitVote(targetSeatId: number) {
    if (this.state.phase !== 'dayVote' || !findSeat(this.state, HUMAN_SEAT_ID)?.alive) {
      return;
    }

    if (!this.resolveAvailableTargets(findSeat(this.state, HUMAN_SEAT_ID)!, 'vote').includes(targetSeatId)) {
      return;
    }

    this.state.voteState.selections[HUMAN_SEAT_ID] = targetSeatId;
    this.emit();
    this.maybeResolveVote();
  }

  submitWolfKill(targetSeatId: number) {
    if (this.state.phase !== 'nightWolf' || findSeat(this.state, HUMAN_SEAT_ID)?.role !== 'werewolf') {
      return;
    }

    this.lockWolfTarget(targetSeatId);
  }

  submitSeerCheck(targetSeatId: number) {
    if (this.state.phase !== 'nightSeer' || findSeat(this.state, HUMAN_SEAT_ID)?.role !== 'seer') {
      return;
    }

    this.resolveSeerCheck(HUMAN_SEAT_ID, targetSeatId);
    this.schedule(scaleMs(DURATION_MS.nightTransition), () => this.beginWitchPhase());
  }

  submitWitchDecision(input: { heal: boolean; poisonTargetId: number | null }) {
    if (this.state.phase !== 'nightWitch' || findSeat(this.state, HUMAN_SEAT_ID)?.role !== 'witch') {
      return;
    }

    this.resolveWitchAction(HUMAN_SEAT_ID, input.heal, input.poisonTargetId);
    this.schedule(scaleMs(DURATION_MS.nightTransition), () => this.resolveNight());
  }

  submitHunterShot(targetSeatId: number) {
    if (this.state.pendingHunterSeatId !== HUMAN_SEAT_ID) {
      return;
    }

    this.resolveHunterShot(HUMAN_SEAT_ID, targetSeatId);
  }

  private completeMatch() {
    this.addEvent({
      visibility: 'public',
      type: 'system',
      summary: '房间组建完成',
      detail: '9 名 AI 已补齐，标准 10 人板子即将开始。',
      emphasis: 'medium',
    });

    this.transitionStatus(
      'roleReveal',
      'roleReveal',
      STATUS_COPY.roleRevealTitle,
      STATUS_COPY.roleRevealDescription,
    );

    this.emit();
  }

  private beginNightPhase() {
    this.clearTimers();
    this.state.voteState = createEmptyVoteState(this.state.seats);
    this.state.speechOrder = [];
    this.state.speechCursor = 0;
    this.state.currentSpeakerSeatId = undefined;
    this.state.nightState = {
      wolfTargetId: null,
      seerTargetId: null,
      pendingVictimId: null,
      witch: {
        healDecision: null,
        poisonTargetId: null,
      },
    };

    this.transitionStatus(
      'game',
      'nightWolf',
      `第 ${this.state.round} 夜`,
      '狼队正在锁定目标，规则裁定由本地 authority engine 负责。',
      scaleMs(DURATION_MS.nightAction),
    );

    this.addEvent({
      visibility: 'public',
      type: 'system',
      summary: `第 ${this.state.round} 夜开始`,
      detail: '进入夜间阶段，公共语音关闭，只保留行动与结算。',
      emphasis: 'low',
    });

    this.emit();

    const defaultTargetId = chooseWolfTarget(this.state);
    const humanWolfAlive = findSeat(this.state, HUMAN_SEAT_ID)?.alive && findSeat(this.state, HUMAN_SEAT_ID)?.role === 'werewolf';

    if (humanWolfAlive) {
      this.schedule(scaleMs(DURATION_MS.nightAction), () => this.lockWolfTarget(defaultTargetId));
      return;
    }

    this.schedule(scaleMs(DURATION_MS.nightTransition), () => this.lockWolfTarget(defaultTargetId));
  }

  private lockWolfTarget(targetSeatId: number) {
    if (this.state.phase !== 'nightWolf') {
      return;
    }

    const availableTargets = this.resolveAvailableTargets(findSeat(this.state, HUMAN_SEAT_ID)!, 'wolfKill');
    const chosenTarget = availableTargets.includes(targetSeatId) ? targetSeatId : chooseWolfTarget(this.state);

    this.state.nightState.wolfTargetId = chosenTarget;
    this.state.nightState.pendingVictimId = chosenTarget;
    if (findSeat(this.state, HUMAN_SEAT_ID)?.role === 'werewolf') {
      this.addEvent({
        visibility: 'private',
        ownerSeatId: HUMAN_SEAT_ID,
        type: 'privateResult',
        summary: `狼队已锁定 ${chosenTarget} 号`,
        detail: '当前原型按“发言位单讲 + 夜间结构化行动”处理，不展示狼队讨论详情。',
        emphasis: 'medium',
      });
    }

    this.emit();
    this.schedule(scaleMs(DURATION_MS.nightTransition), () => this.beginSeerPhase());
  }

  private beginSeerPhase() {
    const seer = aliveRoleSeat(this.state, 'seer');
    if (!seer) {
      this.beginWitchPhase();
      return;
    }

    this.transitionStatus(
      'game',
      'nightSeer',
      `第 ${this.state.round} 夜：预言家行动`,
      '预言家可查验一名存活玩家，结果只在私有信息中可见。',
      scaleMs(DURATION_MS.nightAction),
    );

    this.emit();

    if (seer.isHuman) {
      const fallbackTarget = chooseSeerCheck(this.state, HUMAN_SEAT_ID);
      this.schedule(scaleMs(DURATION_MS.nightAction), () => this.submitSeerCheck(fallbackTarget));
      return;
    }

    this.schedule(scaleMs(DURATION_MS.nightTransition), () => {
      const targetSeatId = chooseSeerCheck(this.state, seer.seatId);
      this.resolveSeerCheck(seer.seatId, targetSeatId);
      this.schedule(scaleMs(DURATION_MS.nightTransition), () => this.beginWitchPhase());
    });
  }

  private resolveSeerCheck(seerSeatId: number, targetSeatId: number) {
    const targetSeat = findSeat(this.state, targetSeatId);
    if (!targetSeat) {
      return;
    }

    if (!(seerSeatId in this.state.seerFindings)) {
      this.state.seerFindings[seerSeatId] = [];
    }

    this.state.nightState.seerTargetId = targetSeatId;
    this.state.seerFindings[seerSeatId].push({
      round: this.state.round,
      targetSeatId,
      result: targetSeat.camp,
    });

    this.addEvent({
      visibility: 'private',
      ownerSeatId: seerSeatId,
      type: 'privateResult',
      targetSeatId,
      summary: `你查验了 ${targetSeatId} 号`,
      detail: `结果：${targetSeat.camp === 'wolves' ? '狼人' : '好人'}。`,
      emphasis: 'high',
      meta: {
        checkedCamp: targetSeat.camp,
      },
    });

    this.emit();
  }

  private beginWitchPhase() {
    const witch = aliveRoleSeat(this.state, 'witch');
    if (!witch) {
      this.resolveNight();
      return;
    }

    const witchResources = this.state.witchResourcesBySeat[witch.seatId];
    const canHeal = !witchResources.healUsed && this.state.nightState.pendingVictimId !== null;
    const canPoison = !witchResources.poisonUsed;

    if (!canHeal && !canPoison) {
      this.resolveNight();
      return;
    }

    this.transitionStatus(
      'game',
      'nightWitch',
      `第 ${this.state.round} 夜：女巫行动`,
      canHeal
        ? `今晚被袭击的是 ${this.state.nightState.pendingVictimId} 号，你可以选择是否使用解药。`
        : '你没有解药，但仍可选择是否使用毒药。',
      scaleMs(DURATION_MS.nightAction),
    );

    this.emit();

    if (witch.isHuman) {
      const fallback = chooseWitchAction(this.state, HUMAN_SEAT_ID);
      this.schedule(scaleMs(DURATION_MS.nightAction), () => this.submitWitchDecision(fallback));
      return;
    }

    this.schedule(scaleMs(DURATION_MS.nightTransition), () => {
      const action = chooseWitchAction(this.state, witch.seatId);
      this.resolveWitchAction(witch.seatId, action.heal, action.poisonTargetId);
      this.schedule(scaleMs(DURATION_MS.nightTransition), () => this.resolveNight());
    });
  }

  private resolveWitchAction(witchSeatId: number, heal: boolean, poisonTargetId: number | null) {
    const resources = this.state.witchResourcesBySeat[witchSeatId];
    if (!resources) {
      return;
    }

    const canHeal = !resources.healUsed && this.state.nightState.pendingVictimId !== null;
    const canPoison = !resources.poisonUsed;

    this.state.nightState.witch.healDecision = canHeal ? heal : false;
    this.state.nightState.witch.poisonTargetId = canPoison ? poisonTargetId : null;

    if (heal && canHeal) {
      resources.healUsed = true;
    }

    if (poisonTargetId && canPoison) {
      resources.poisonUsed = true;
    }

    if (witchSeatId === HUMAN_SEAT_ID) {
      this.addEvent({
        visibility: 'private',
        ownerSeatId: HUMAN_SEAT_ID,
        type: 'privateResult',
        summary: '女巫行动已提交',
        detail: heal
          ? `你选择使用解药，目标是 ${this.state.nightState.pendingVictimId} 号。`
          : poisonTargetId
            ? `你选择对 ${poisonTargetId} 号使用毒药。`
            : '你选择今夜不开药。',
        emphasis: 'medium',
      });
    }

    this.emit();
  }

  private resolveNight() {
    this.clearTimers();

    const deaths: Array<{ seatId: number; reason: DeathReason }> = [];
    const wolfTargetId = this.state.nightState.wolfTargetId;
    const saved = this.state.nightState.witch.healDecision === true;

    if (wolfTargetId && !saved) {
      deaths.push({
        seatId: wolfTargetId,
        reason: 'nightKill',
      });
    }

    const poisonTargetId = this.state.nightState.witch.poisonTargetId;
    if (poisonTargetId && !deaths.some((item) => item.seatId === poisonTargetId)) {
      deaths.push({
        seatId: poisonTargetId,
        reason: 'poison',
      });
    }

    for (const death of deaths) {
      this.markSeatDead(death.seatId, death.reason);
    }

    const nightSummary =
      deaths.length === 0
        ? '天亮了，昨夜是平安夜。'
        : `天亮了，昨夜倒牌：${deaths.map((item) => `${item.seatId}号`).join('、')}。`;

    this.addEvent({
      visibility: 'public',
      type: 'nightResult',
      summary: nightSummary,
      detail: saved && wolfTargetId ? '女巫成功使用了解药。' : '进入白天发言阶段。',
      emphasis: deaths.length > 0 ? 'high' : 'medium',
    });

    this.transitionStatus(
      'game',
      'daybreak',
      `第 ${this.state.round} 天亮了`,
      nightSummary,
      scaleMs(DURATION_MS.daybreak),
    );

    const hunterDeath = deaths.find((item) => findSeat(this.state, item.seatId)?.role === 'hunter');
    if (hunterDeath) {
      this.queueHunterShot(hunterDeath.seatId, 'nightResolution');
      return;
    }

    this.afterNightResolution();
  }

  private afterNightResolution() {
    if (this.checkWinner()) {
      return;
    }

    this.state.dayCount += 1;
    this.emit();
    this.schedule(scaleMs(DURATION_MS.daybreak), () => this.beginDaySpeech());
  }

  private beginDaySpeech() {
    if (this.state.phase === 'gameOver') {
      return;
    }

    const alive = aliveSeats(this.state).map((seat) => seat.seatId);
    const offset = (this.state.round - 1) % alive.length;
    this.state.speechOrder = [...alive.slice(offset), ...alive.slice(0, offset)];
    this.state.speechCursor = 0;
    this.state.currentSpeakerSeatId = undefined;

    this.transitionStatus(
      'game',
      'daySpeech',
      `第 ${this.state.dayCount} 天：顺序发言`,
      '所有存活玩家依次发言，发言结束后进入统一投票。',
    );

    this.emit();
    this.advanceSpeechTurn();
  }

  private advanceSpeechTurn() {
    this.clearTimers();

    if (this.state.speechCursor >= this.state.speechOrder.length) {
      this.beginVotePhase();
      return;
    }

    const speakerSeatId = this.state.speechOrder[this.state.speechCursor];
    const speakerSeat = findSeat(this.state, speakerSeatId);
    if (!speakerSeat?.alive) {
      this.state.speechCursor += 1;
      this.advanceSpeechTurn();
      return;
    }

    this.state.currentSpeakerSeatId = speakerSeatId;

    if (speakerSeat.isHuman) {
      this.transitionStatus(
        'game',
        'daySpeech',
        `轮到你发言`,
        '你可以输入一段发言文本，AI 会基于你的公开信息调整站边与投票。',
        scaleMs(DURATION_MS.humanSpeech),
      );
      this.emit();
      this.schedule(scaleMs(DURATION_MS.humanSpeech), () => this.skipSpeech());
      return;
    }

    this.transitionStatus(
      'game',
      'daySpeech',
      `${speakerSeat.seatId}号 ${speakerSeat.nickname} 发言中`,
      `${speakerSeat.personalityLabel ?? 'AI'} 正在根据公开局面输出结构化立场。`,
      scaleMs(DURATION_MS.aiSpeech),
    );

    this.emit();
    this.schedule(scaleMs(DURATION_MS.aiSpeech), () => {
      const speechPlan = buildAiSpeech(this.state, speakerSeatId);
      this.recordSpeech(speakerSeatId, speechPlan.text, speechPlan.meta);
      this.state.speechCursor += 1;
      this.emit();
      this.schedule(scaleMs(450), () => this.advanceSpeechTurn());
    });
  }

  private recordSpeech(actorSeatId: number, text: string, meta: GameEvent['meta']) {
    const actor = findSeat(this.state, actorSeatId);
    if (!actor) {
      return;
    }

    if (meta?.claim && actor.claimedRole === undefined) {
      actor.claimedRole = meta.claim;
    }

    this.addEvent({
      visibility: 'public',
      actorSeatId,
      type: 'speech',
      summary: `${actorSeatId}号 ${actor.nickname} 发言`,
      detail: text,
      emphasis: meta?.claim || meta?.suspectSeatId ? 'medium' : 'low',
      meta,
    });

    applySpeechMetaToBrains(this.state, actorSeatId, meta ?? {});
  }

  private beginVotePhase() {
    this.clearTimers();
    this.state.currentSpeakerSeatId = undefined;
    this.state.voteState = createEmptyVoteState(this.state.seats);

    this.transitionStatus(
      'game',
      'dayVote',
      `第 ${this.state.dayCount} 天：投票`,
      '白天统一投票放逐，若平票则本轮无人出局。',
      scaleMs(DURATION_MS.vote),
    );

    this.emit();

    const alive = aliveSeats(this.state);
    let delay = 600;
    for (const seat of alive.filter((item) => !item.isHuman)) {
      this.schedule(scaleMs(delay), () => this.castAiVote(seat.seatId));
      delay += 260;
    }

    const humanAlive = findSeat(this.state, HUMAN_SEAT_ID)?.alive;
    if (humanAlive) {
      this.schedule(scaleMs(DURATION_MS.vote), () => {
        if (this.state.voteState.selections[HUMAN_SEAT_ID] === null) {
          const fallbackTarget = chooseVoteTarget(this.state, HUMAN_SEAT_ID);
          this.submitVote(fallbackTarget);
        }
      });
    } else {
      this.schedule(scaleMs(delay + 450), () => this.resolveVotes());
    }
  }

  private castAiVote(seatId: number) {
    if (this.state.phase !== 'dayVote' || this.state.voteState.selections[seatId] !== null) {
      return;
    }

    const targetSeatId = chooseVoteTarget(this.state, seatId);
    this.state.voteState.selections[seatId] = targetSeatId;
    this.emit();
    this.maybeResolveVote();
  }

  private maybeResolveVote() {
    const alive = aliveSeats(this.state);
    const allDone = alive.every((seat) => this.state.voteState.selections[seat.seatId] !== null);
    if (allDone) {
      this.schedule(scaleMs(500), () => this.resolveVotes());
    }
  }

  private resolveVotes() {
    if (this.state.phase !== 'dayVote') {
      return;
    }

    this.clearTimers();

    const tally: Record<number, number> = {};
    for (const voteTargetId of Object.values(this.state.voteState.selections)) {
      if (!voteTargetId) {
        continue;
      }
      tally[voteTargetId] = (tally[voteTargetId] ?? 0) + 1;
    }

    const ordered = Object.entries(tally)
      .map(([seatId, count]) => ({ seatId: Number(seatId), count }))
      .sort((left, right) => right.count - left.count);

    let eliminatedSeatId: number | null = null;
    if (ordered.length > 0) {
      eliminatedSeatId = ordered[0].count === ordered[1]?.count ? null : ordered[0].seatId;
    }

    this.state.voteState.resolved = {
      targetSeatId: eliminatedSeatId,
      tally,
    };

    const detail =
      ordered.length === 0
        ? '本轮未形成有效投票。'
        : ordered.map((item) => `${item.seatId}号 ${item.count}票`).join('，');

    this.addEvent({
      visibility: 'public',
      type: 'vote',
      targetSeatId: eliminatedSeatId ?? undefined,
      summary: eliminatedSeatId ? `投票定案：${eliminatedSeatId}号被放逐。` : '投票结果：平票，无人出局。',
      detail,
      emphasis: eliminatedSeatId ? 'high' : 'medium',
      meta: {
        voteTargetId: eliminatedSeatId ?? undefined,
      },
    });

    if (eliminatedSeatId) {
      const voters = Object.entries(this.state.voteState.selections)
        .filter(([, value]) => value === eliminatedSeatId)
        .map(([seatId]) => Number(seatId));
      applyVoteImpact(this.state, eliminatedSeatId, voters);
      this.markSeatDead(eliminatedSeatId, 'lynch');
      const eliminatedSeat = findSeat(this.state, eliminatedSeatId);

      this.addEvent({
        visibility: 'public',
        type: 'elimination',
        targetSeatId: eliminatedSeatId,
        summary: `${eliminatedSeatId}号 ${eliminatedSeat?.nickname ?? ''} 被放逐出局`,
        detail: '放逐结果由 authority engine 统一裁定，客户端只镜像状态。',
        emphasis: 'high',
      });

      if (eliminatedSeat?.role === 'hunter') {
        this.queueHunterShot(eliminatedSeatId, 'postVote');
        return;
      }
    }

    this.afterVoteResolution();
  }

  private afterVoteResolution() {
    if (this.checkWinner()) {
      return;
    }

    this.state.round += 1;
    this.transitionStatus(
      'game',
      'daybreak',
      '本轮已结算',
      '即将进入下一夜，客户端将保留时间线和私有标记。',
      scaleMs(DURATION_MS.interRound),
    );
    this.emit();
    this.schedule(scaleMs(DURATION_MS.interRound), () => this.beginNightPhase());
  }

  private queueHunterShot(hunterSeatId: number, continuation: 'nightResolution' | 'postVote') {
    this.state.pendingHunterSeatId = hunterSeatId;
    this.state.pendingHunterContinuation = continuation;

    if (hunterSeatId === HUMAN_SEAT_ID) {
      this.transitionStatus(
        'game',
        this.state.phase,
        '你已阵亡，可发动猎人技能',
        '选择一名存活玩家带走；若不操作，系统将在倒计时结束时自动处理。',
        scaleMs(DURATION_MS.hunter),
      );
      this.emit();
      this.schedule(scaleMs(DURATION_MS.hunter), () => {
        const fallbackTarget = chooseHunterShot(this.state, HUMAN_SEAT_ID);
        this.submitHunterShot(fallbackTarget);
      });
      return;
    }

    this.emit();
    this.schedule(scaleMs(900), () => {
      const targetSeatId = chooseHunterShot(this.state, hunterSeatId);
      this.resolveHunterShot(hunterSeatId, targetSeatId);
    });
  }

  private resolveHunterShot(hunterSeatId: number, targetSeatId: number) {
    const targetSeat = findSeat(this.state, targetSeatId);
    if (!targetSeat || !targetSeat.alive) {
      return;
    }

    this.clearTimers();
    this.markSeatDead(targetSeatId, 'hunterShot');

    this.addEvent({
      visibility: 'public',
      actorSeatId: hunterSeatId,
      targetSeatId,
      type: 'elimination',
      summary: `猎人反击：${targetSeatId}号倒牌`,
      detail: `${hunterSeatId}号触发猎人技能，带走了 ${targetSeat.nickname}。`,
      emphasis: 'high',
    });

    const continuation = this.state.pendingHunterContinuation;
    this.state.pendingHunterSeatId = undefined;
    this.state.pendingHunterContinuation = undefined;

    if (this.checkWinner()) {
      return;
    }

    if (continuation === 'nightResolution') {
      this.afterNightResolution();
      return;
    }

    this.afterVoteResolution();
  }

  private markSeatDead(seatId: number, reason: DeathReason) {
    const seat = findSeat(this.state, seatId);
    if (!seat || !seat.alive) {
      return;
    }

    seat.alive = false;
    seat.deathReason = reason;
    seat.eliminatedRound = this.state.round;
  }

  private checkWinner() {
    const aliveWolves = this.state.seats.filter((seat) => seat.alive && seat.role === 'werewolf').length;
    const aliveTown = this.state.seats.filter((seat) => seat.alive && seat.role !== 'werewolf').length;

    if (aliveWolves === 0) {
      this.finishGame('town');
      return true;
    }

    if (aliveWolves >= aliveTown) {
      this.finishGame('wolves');
      return true;
    }

    return false;
  }

  private finishGame(winner: Camp) {
    this.clearTimers();
    this.state.winner = winner;
    this.state.review = buildReview(this.state, HUMAN_SEAT_ID);
    this.transitionStatus(
      'review',
      'gameOver',
      `${PHASE_LABELS.gameOver}`,
      `${winner === 'wolves' ? '狼人阵营' : '好人阵营'} 获胜，对局已进入复盘页。`,
    );

    this.addEvent({
      visibility: 'public',
      type: 'gameOver',
      summary: `${winner === 'wolves' ? '狼人阵营' : '好人阵营'} 获胜`,
      detail: '复盘会从事件日志中提取关键转折点，并给出 1 条行动建议。',
      emphasis: 'high',
      meta: {
        winner,
      },
    });

    this.emit();
  }

  private resolveAvailableAction(playerSeat: SeatState): PlayerAction {
    if (this.state.pendingHunterSeatId === HUMAN_SEAT_ID) {
      return 'hunterShot';
    }

    if (!playerSeat.alive) {
      return 'wait';
    }

    if (this.state.phase === 'nightWolf' && playerSeat.role === 'werewolf') {
      return 'wolfKill';
    }

    if (this.state.phase === 'nightSeer' && playerSeat.role === 'seer') {
      return 'seerCheck';
    }

    if (this.state.phase === 'nightWitch' && playerSeat.role === 'witch') {
      return 'witch';
    }

    if (this.state.phase === 'daySpeech' && this.state.currentSpeakerSeatId === HUMAN_SEAT_ID) {
      return 'speak';
    }

    if (this.state.phase === 'dayVote') {
      return 'vote';
    }

    return 'wait';
  }

  private resolveAvailableTargets(playerSeat: SeatState, action: PlayerAction) {
    if (action === 'vote' || action === 'hunterShot' || action === 'seerCheck') {
      const aliveTargetIds = aliveSeats(this.state)
        .filter((seat) => seat.seatId !== playerSeat.seatId)
        .map((seat) => seat.seatId);

      if (action !== 'seerCheck') {
        return aliveTargetIds;
      }

      const checkedTargets = new Set(
        (this.state.seerFindings[playerSeat.seatId] ?? []).map((finding) => finding.targetSeatId),
      );
      return aliveTargetIds.filter((seatId) => !checkedTargets.has(seatId));
    }

    if (action === 'wolfKill') {
      return aliveSeats(this.state)
        .filter((seat) => seat.seatId !== playerSeat.seatId && campOf(seat.role) !== 'wolves')
        .map((seat) => seat.seatId);
    }

    if (action === 'witch') {
      return aliveSeats(this.state)
        .filter((seat) => seat.seatId !== playerSeat.seatId)
        .map((seat) => seat.seatId);
    }

    return [];
  }

  private transitionStatus(
    screen: PlayerScopedSnapshot['screen'],
    phase: Phase,
    headline: string,
    description: string,
    durationMs?: number,
  ) {
    this.state.screen = screen;
    this.state.phase = phase;
    this.state.statusHeadline = headline;
    this.state.statusDescription = description;
    this.state.phaseEndsAt = durationMs ? now() + durationMs : undefined;
  }

  private addEvent(
    input: Omit<GameEvent, 'id' | 'createdAt' | 'round' | 'phase'> & Partial<Pick<GameEvent, 'round' | 'phase'>>,
  ) {
    this.eventCounter += 1;
    this.state.timeline.push({
      id: `evt-${this.eventCounter}`,
      createdAt: now(),
      round: input.round ?? this.state.round,
      phase: input.phase ?? this.state.phase,
      ...input,
    });
    if (input.visibility === 'public') {
      this.state.lastPublicMessage = input.summary;
    }
  }

  private schedule(ms: number, callback: () => void) {
    const timeoutId = window.setTimeout(() => {
      this.timeoutIds.delete(timeoutId);
      callback();
    }, ms);
    this.timeoutIds.add(timeoutId);
    return timeoutId;
  }

  private clearTimers() {
    for (const timeoutId of this.timeoutIds) {
      window.clearTimeout(timeoutId);
    }
    this.timeoutIds.clear();
  }

  private emit() {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
