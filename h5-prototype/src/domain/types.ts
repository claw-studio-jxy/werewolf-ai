export type DemoScreen =
  | 'login'
  | 'lobby'
  | 'match'
  | 'roleReveal'
  | 'game'
  | 'review';

export type GameMode = 'quick' | 'ranked';
export type Role = 'werewolf' | 'seer' | 'witch' | 'hunter' | 'villager';
export type Camp = 'wolves' | 'town';
export type Phase =
  | 'idle'
  | 'matching'
  | 'roleReveal'
  | 'nightWolf'
  | 'nightSeer'
  | 'nightWitch'
  | 'daybreak'
  | 'daySpeech'
  | 'dayVote'
  | 'gameOver';

export type DeathReason = 'nightKill' | 'poison' | 'lynch' | 'hunterShot';
export type EventVisibility = 'public' | 'private';
export type PersonalityId = 'anchor' | 'aggressor' | 'analyst' | 'chaotic';
export type SeatTag = 'suspect' | 'trusted' | 'locked';
export type PlayerAction =
  | 'wait'
  | 'speak'
  | 'vote'
  | 'wolfKill'
  | 'seerCheck'
  | 'witch'
  | 'hunterShot';

export interface SpeechMeta {
  claim?: Exclude<Role, 'werewolf'>;
  suspectSeatId?: number;
  trustSeatId?: number;
}

export interface SeatState {
  seatId: number;
  nickname: string;
  isHuman: boolean;
  role: Role;
  camp: Camp;
  alive: boolean;
  claimedRole?: Exclude<Role, 'werewolf'>;
  deathReason?: DeathReason;
  eliminatedRound?: number;
  personalityId?: PersonalityId;
  personalityLabel?: string;
  accentHue: number;
}

export interface AiBrain {
  seatId: number;
  aggression: number;
  bluffRate: number;
  willingnessToClaim: number;
  trustBias: number;
  suspicion: Record<number, number>;
}

export interface SeerFinding {
  round: number;
  targetSeatId: number;
  result: Camp;
}

export interface WitchResources {
  healUsed: boolean;
  poisonUsed: boolean;
}

export interface GameEvent {
  id: string;
  round: number;
  phase: Phase;
  visibility: EventVisibility;
  ownerSeatId?: number;
  actorSeatId?: number;
  targetSeatId?: number;
  type:
    | 'system'
    | 'speech'
    | 'vote'
    | 'nightResult'
    | 'privateResult'
    | 'elimination'
    | 'gameOver';
  summary: string;
  detail: string;
  emphasis: 'low' | 'medium' | 'high';
  createdAt: number;
  meta?: SpeechMeta & {
    checkedCamp?: Camp;
    winner?: Camp;
    voteTargetId?: number;
  };
}

export interface VoteResolution {
  targetSeatId: number | null;
  tally: Record<number, number>;
}

export interface VoteState {
  selections: Record<number, number | null>;
  resolved?: VoteResolution;
}

export interface NightState {
  wolfTargetId: number | null;
  seerTargetId: number | null;
  pendingVictimId: number | null;
  witch: {
    healDecision: boolean | null;
    poisonTargetId: number | null;
  };
}

export interface ReviewTurningPoint {
  title: string;
  fact: string;
  impact: string;
}

export interface ReviewData {
  outcomeTitle: string;
  outcomeSubtitle: string;
  winner: Camp;
  turningPoints: ReviewTurningPoint[];
  advice: string;
}

export interface AuthorityState {
  roomId: string;
  seed: number;
  mode: GameMode;
  screen: DemoScreen;
  phase: Phase;
  round: number;
  dayCount: number;
  seats: SeatState[];
  aiBrains: Record<number, AiBrain>;
  timeline: GameEvent[];
  speechOrder: number[];
  speechCursor: number;
  currentSpeakerSeatId?: number;
  voteState: VoteState;
  nightState: NightState;
  seerFindings: Record<number, SeerFinding[]>;
  witchResourcesBySeat: Record<number, WitchResources>;
  pendingHunterSeatId?: number;
  pendingHunterContinuation?: 'nightResolution' | 'postVote';
  winner?: Camp;
  review?: ReviewData;
  statusHeadline: string;
  statusDescription: string;
  phaseEndsAt?: number;
  lastPublicMessage?: string;
}

export interface SeatView {
  seatId: number;
  nickname: string;
  alive: boolean;
  isHuman: boolean;
  voteTargetId?: number | null;
  claimedRole?: Exclude<Role, 'werewolf'>;
  revealedRole?: Role;
  personalityLabel?: string;
  accentHue: number;
  deathReason?: DeathReason;
}

export interface DebugSnapshot {
  seed: number;
  rolesBySeat: Record<number, Role>;
}

export interface PlayerScopedSnapshot {
  roomId: string;
  mode: GameMode;
  screen: DemoScreen;
  phase: Phase;
  round: number;
  dayCount: number;
  youSeatId: number;
  youRole: Role;
  youCamp: Camp;
  youAlive: boolean;
  teammateSeatIds: number[];
  seats: SeatView[];
  timeline: GameEvent[];
  speechOrder: number[];
  speechCursor: number;
  currentSpeakerSeatId?: number;
  availableAction: PlayerAction;
  availableTargets: number[];
  pendingNightTargetId?: number | null;
  seerFindings: SeerFinding[];
  witchResources: WitchResources;
  voteState: VoteState;
  statusHeadline: string;
  statusDescription: string;
  phaseEndsAt?: number;
  winner?: Camp;
  review?: ReviewData;
  speechPlaceholder: string;
  debug: DebugSnapshot;
}

export interface StartMatchConfig {
  nickname: string;
  mode: GameMode;
  preferredRole: Role | 'random';
}

export interface AiSpeechPlan {
  text: string;
  meta: SpeechMeta;
}
