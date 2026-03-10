export enum RoleType {
  Werewolf = "werewolf",
  Seer = "seer",
  Witch = "witch",
  Hunter = "hunter",
  Villager = "villager",
}

export enum GamePhase {
  Waiting = "waiting",
  RoleAssignment = "role_assignment",
  Night = "night",
  Day = "day",
  Vote = "vote",
  Settlement = "settlement",
  GameOver = "game_over",
}

export enum PlayerStatus {
  Alive = "alive",
  Dead = "dead",
  Disconnected = "disconnected",
}

export interface Player {
  id: string;
  seatIndex: number;
  name: string;
  role: RoleType;
  status: PlayerStatus;
  isAI: boolean;
}

export interface GameConfig {
  playerCount: number;
  roles: Record<RoleType, number>;
  speechDurationSec: number;
  voteDurationSec: number;
  nightDurationSec: number;
}

export interface RoundAction {
  playerId: string;
  actionType: "kill" | "check" | "save" | "poison" | "shoot" | "vote";
  targetId: string;
  phase: GamePhase;
  round: number;
}

export interface GameEvent {
  type: string;
  round: number;
  phase: GamePhase;
  timestamp: number;
  payload: Record<string, unknown>;
}

export interface GameState {
  gameId: string;
  config: GameConfig;
  phase: GamePhase;
  round: number;
  players: Player[];
  events: GameEvent[];
  actions: RoundAction[];
  winner: "werewolf" | "village" | null;
}

export const DEFAULT_CONFIG: GameConfig = {
  playerCount: 10,
  roles: {
    [RoleType.Werewolf]: 3,
    [RoleType.Seer]: 1,
    [RoleType.Witch]: 1,
    [RoleType.Hunter]: 1,
    [RoleType.Villager]: 4,
  },
  speechDurationSec: 60,
  voteDurationSec: 30,
  nightDurationSec: 30,
};
