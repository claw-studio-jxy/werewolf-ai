/**
 * Shared protocol types for client-server communication.
 */

export enum MessageType {
  JoinRoom = "join_room",
  LeaveRoom = "leave_room",
  GameStart = "game_start",
  RoleReveal = "role_reveal",
  NightAction = "night_action",
  DaySpeech = "day_speech",
  Vote = "vote",
  VoteResult = "vote_result",
  GameEvent = "game_event",
  GameOver = "game_over",
  Heartbeat = "heartbeat",
}

export interface WsMessage<T = unknown> {
  type: MessageType;
  payload: T;
  timestamp: number;
  seq: number;
}
