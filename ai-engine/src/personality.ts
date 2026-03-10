/**
 * AI 人格系统
 *
 * 每个 AI 玩家拥有独立的人格配置，影响其决策风格：
 * - 逻辑强推型：抓矛盾、敢定狼坑
 * - 稳健保守型：信息不足不硬踩
 * - 控场带队型：节奏强、影响投票
 * - 反压对抗型：被踩后强势反击
 */

export enum PersonalityType {
  Aggressive = "aggressive",
  Conservative = "conservative",
  Leader = "leader",
  Reactive = "reactive",
}

export interface AIPlayerConfig {
  personalityType: PersonalityType;
  /** 0-1, higher = more willing to take risks */
  riskTolerance: number;
  /** 0-1, higher = more likely to make mistakes */
  errorBudget: number;
  /** 0-1, how strongly personality traits influence decisions */
  personalityStrength: number;
}

export interface AIDecision {
  actionType: string;
  targetId: string | null;
  confidence: number;
  reasoning: string[];
}

export const PERSONALITY_PRESETS: Record<PersonalityType, Omit<AIPlayerConfig, "personalityType">> =
  {
    [PersonalityType.Aggressive]: {
      riskTolerance: 0.8,
      errorBudget: 0.15,
      personalityStrength: 0.9,
    },
    [PersonalityType.Conservative]: {
      riskTolerance: 0.3,
      errorBudget: 0.1,
      personalityStrength: 0.7,
    },
    [PersonalityType.Leader]: {
      riskTolerance: 0.6,
      errorBudget: 0.12,
      personalityStrength: 0.85,
    },
    [PersonalityType.Reactive]: {
      riskTolerance: 0.7,
      errorBudget: 0.2,
      personalityStrength: 0.75,
    },
  };
