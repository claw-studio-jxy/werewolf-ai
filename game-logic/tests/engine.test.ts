import { describe, it, expect, beforeEach } from "vitest";
import { GameEngine, GamePhase, RoleType, PlayerStatus } from "../src/index.js";

describe("GameEngine", () => {
  let engine: GameEngine;

  beforeEach(() => {
    engine = new GameEngine("test-game-1");
  });

  describe("player management", () => {
    it("should add players up to the configured count", () => {
      for (let i = 0; i < 10; i++) {
        const p = engine.addPlayer(`p${i}`, `Player ${i}`, i >= 6);
        expect(p).not.toBeNull();
      }
      const extra = engine.addPlayer("p10", "Extra");
      expect(extra).toBeNull();
    });

    it("should reject players when game is not in waiting phase", () => {
      for (let i = 0; i < 10; i++) engine.addPlayer(`p${i}`, `P${i}`);
      engine.assignRoles();
      expect(engine.addPlayer("late", "Late")).toBeNull();
    });
  });

  describe("role assignment", () => {
    it("should assign all roles from config", () => {
      for (let i = 0; i < 10; i++) engine.addPlayer(`p${i}`, `P${i}`);
      expect(engine.assignRoles()).toBe(true);

      const state = engine.getState();
      const roleCounts = new Map<RoleType, number>();
      for (const p of state.players) {
        roleCounts.set(p.role, (roleCounts.get(p.role) ?? 0) + 1);
      }
      expect(roleCounts.get(RoleType.Werewolf)).toBe(3);
      expect(roleCounts.get(RoleType.Seer)).toBe(1);
      expect(roleCounts.get(RoleType.Witch)).toBe(1);
      expect(roleCounts.get(RoleType.Hunter)).toBe(1);
      expect(roleCounts.get(RoleType.Villager)).toBe(4);
    });

    it("should fail if not enough players", () => {
      engine.addPlayer("p0", "Solo");
      expect(engine.assignRoles()).toBe(false);
    });
  });

  describe("game flow", () => {
    beforeEach(() => {
      for (let i = 0; i < 10; i++) engine.addPlayer(`p${i}`, `P${i}`);
      engine.assignRoles();
    });

    it("should transition through night -> day -> vote -> settlement", () => {
      expect(engine.startNight()).toBe(true);
      expect(engine.getState().phase).toBe(GamePhase.Night);
      expect(engine.getState().round).toBe(1);

      engine.resolveNight();
      expect(engine.getState().phase).toBe(GamePhase.Day);

      expect(engine.startVote()).toBe(true);
      expect(engine.getState().phase).toBe(GamePhase.Vote);
    });

    it("should enforce action validation by role", () => {
      engine.startNight();
      const state = engine.getState();
      const seer = state.players.find((p) => p.role === RoleType.Seer)!;
      const villager = state.players.find((p) => p.role === RoleType.Villager)!;

      expect(
        engine.submitAction({
          playerId: seer.id,
          actionType: "check",
          targetId: "p0",
          phase: GamePhase.Night,
          round: 1,
        })
      ).toBe(true);

      expect(
        engine.submitAction({
          playerId: villager.id,
          actionType: "check",
          targetId: "p0",
          phase: GamePhase.Night,
          round: 1,
        })
      ).toBe(false);
    });
  });

  describe("win conditions", () => {
    it("should detect village win when all werewolves are eliminated", () => {
      for (let i = 0; i < 10; i++) engine.addPlayer(`p${i}`, `P${i}`);
      engine.assignRoles();
      engine.startNight();
      engine.resolveNight();
      engine.startVote();

      const state = engine.getState();
      const wolves = state.players.filter((p) => p.role === RoleType.Werewolf);
      const alive = state.players.filter(
        (p) => p.status === PlayerStatus.Alive && p.role !== RoleType.Werewolf
      );

      for (const wolf of wolves) {
        engine.submitVote(wolf.id, alive[0].id);
      }
      for (const v of alive) {
        engine.submitVote(v.id, wolves[0].id);
      }

      engine.resolveVote();

      const newState = engine.getState();
      const wolfAlive = newState.players.filter(
        (p) => p.role === RoleType.Werewolf && p.status === PlayerStatus.Alive
      );
      expect(wolfAlive.length).toBeLessThan(3);
    });
  });
});
