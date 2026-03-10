import {
  type GameState,
  type GameConfig,
  type Player,
  type RoundAction,
  type GameEvent,
  RoleType,
  GamePhase,
  PlayerStatus,
  DEFAULT_CONFIG,
} from "./types.js";

export class GameEngine {
  private state: GameState;

  constructor(gameId: string, config: GameConfig = DEFAULT_CONFIG) {
    this.state = {
      gameId,
      config,
      phase: GamePhase.Waiting,
      round: 0,
      players: [],
      events: [],
      actions: [],
      winner: null,
    };
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  addPlayer(id: string, name: string, isAI = false): Player | null {
    if (this.state.players.length >= this.state.config.playerCount) return null;
    if (this.state.phase !== GamePhase.Waiting) return null;

    const player: Player = {
      id,
      seatIndex: this.state.players.length,
      name,
      role: RoleType.Villager, // placeholder until assignment
      status: PlayerStatus.Alive,
      isAI,
    };
    this.state.players.push(player);
    return player;
  }

  assignRoles(): boolean {
    if (this.state.players.length !== this.state.config.playerCount) return false;

    const rolePool: RoleType[] = [];
    for (const [role, count] of Object.entries(this.state.config.roles)) {
      for (let i = 0; i < count; i++) {
        rolePool.push(role as RoleType);
      }
    }

    // Fisher-Yates shuffle
    for (let i = rolePool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rolePool[i], rolePool[j]] = [rolePool[j], rolePool[i]];
    }

    this.state.players.forEach((p, idx) => {
      p.role = rolePool[idx];
    });

    this.state.phase = GamePhase.RoleAssignment;
    this.emitEvent("roles_assigned", {});
    return true;
  }

  startNight(): boolean {
    if (
      this.state.phase !== GamePhase.RoleAssignment &&
      this.state.phase !== GamePhase.Settlement
    ) {
      return false;
    }

    this.state.round++;
    this.state.phase = GamePhase.Night;
    this.state.actions = [];
    this.emitEvent("night_start", { round: this.state.round });
    return true;
  }

  submitAction(action: RoundAction): boolean {
    const player = this.state.players.find((p) => p.id === action.playerId);
    if (!player || player.status !== PlayerStatus.Alive) return false;

    if (!this.isValidAction(player, action)) return false;

    this.state.actions.push(action);
    return true;
  }

  resolveNight(): GameEvent[] {
    if (this.state.phase !== GamePhase.Night) return [];

    const events: GameEvent[] = [];

    const killAction = this.state.actions.find((a) => a.actionType === "kill");
    const saveAction = this.state.actions.find((a) => a.actionType === "save");
    const poisonAction = this.state.actions.find((a) => a.actionType === "poison");

    if (killAction) {
      const isSaved = saveAction?.targetId === killAction.targetId;
      if (!isSaved) {
        this.killPlayer(killAction.targetId);
        events.push(this.createEvent("player_killed", { targetId: killAction.targetId }));
      } else {
        events.push(this.createEvent("player_saved", { targetId: killAction.targetId }));
      }
    }

    if (poisonAction) {
      this.killPlayer(poisonAction.targetId);
      events.push(this.createEvent("player_poisoned", { targetId: poisonAction.targetId }));
    }

    this.state.phase = GamePhase.Day;
    this.emitEvent("day_start", { round: this.state.round });
    events.forEach((e) => this.state.events.push(e));

    const winner = this.checkWinCondition();
    if (winner) {
      this.state.winner = winner;
      this.state.phase = GamePhase.GameOver;
      this.emitEvent("game_over", { winner });
    }

    return events;
  }

  submitVote(voterId: string, targetId: string): boolean {
    if (this.state.phase !== GamePhase.Vote) return false;

    const voter = this.state.players.find((p) => p.id === voterId);
    if (!voter || voter.status !== PlayerStatus.Alive) return false;

    this.state.actions.push({
      playerId: voterId,
      actionType: "vote",
      targetId,
      phase: GamePhase.Vote,
      round: this.state.round,
    });
    return true;
  }

  startVote(): boolean {
    if (this.state.phase !== GamePhase.Day) return false;
    this.state.phase = GamePhase.Vote;
    this.state.actions = this.state.actions.filter((a) => a.actionType !== "vote");
    this.emitEvent("vote_start", { round: this.state.round });
    return true;
  }

  resolveVote(): string | null {
    if (this.state.phase !== GamePhase.Vote) return null;

    const votes = this.state.actions.filter((a) => a.actionType === "vote");
    const tally = new Map<string, number>();

    for (const v of votes) {
      tally.set(v.targetId, (tally.get(v.targetId) ?? 0) + 1);
    }

    let maxVotes = 0;
    let exiled: string | null = null;
    let tied = false;

    for (const [targetId, count] of tally) {
      if (count > maxVotes) {
        maxVotes = count;
        exiled = targetId;
        tied = false;
      } else if (count === maxVotes) {
        tied = true;
      }
    }

    if (tied || !exiled) {
      this.emitEvent("vote_tied", { tally: Object.fromEntries(tally) });
      this.state.phase = GamePhase.Settlement;
      return null;
    }

    this.killPlayer(exiled);
    this.emitEvent("player_exiled", { targetId: exiled, votes: maxVotes });

    const winner = this.checkWinCondition();
    if (winner) {
      this.state.winner = winner;
      this.state.phase = GamePhase.GameOver;
      this.emitEvent("game_over", { winner });
    } else {
      this.state.phase = GamePhase.Settlement;
    }

    return exiled;
  }

  private killPlayer(playerId: string): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (player) player.status = PlayerStatus.Dead;
  }

  private checkWinCondition(): "werewolf" | "village" | null {
    const alive = this.state.players.filter((p) => p.status === PlayerStatus.Alive);
    const wolves = alive.filter((p) => p.role === RoleType.Werewolf);
    const villagers = alive.filter((p) => p.role !== RoleType.Werewolf);

    if (wolves.length === 0) return "village";
    if (wolves.length >= villagers.length) return "werewolf";
    return null;
  }

  private isValidAction(player: Player, action: RoundAction): boolean {
    switch (action.actionType) {
      case "kill":
        return player.role === RoleType.Werewolf;
      case "check":
        return player.role === RoleType.Seer;
      case "save":
      case "poison":
        return player.role === RoleType.Witch;
      case "shoot":
        return player.role === RoleType.Hunter;
      case "vote":
        return true;
      default:
        return false;
    }
  }

  private emitEvent(type: string, payload: Record<string, unknown>): void {
    this.state.events.push(this.createEvent(type, payload));
  }

  private createEvent(type: string, payload: Record<string, unknown>): GameEvent {
    return {
      type,
      round: this.state.round,
      phase: this.state.phase,
      timestamp: Date.now(),
      payload,
    };
  }
}
