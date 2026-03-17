import type { Camp, PersonalityId, Phase, Role } from './types';

export const SEAT_COUNT = 10;
export const HUMAN_SEAT_ID = 1;

export const ROLE_LABELS: Record<Role, string> = {
  werewolf: '狼人',
  seer: '预言家',
  witch: '女巫',
  hunter: '猎人',
  villager: '村民',
};

export const CAMP_LABELS: Record<Camp, string> = {
  wolves: '狼人阵营',
  town: '好人阵营',
};

export const PHASE_LABELS: Record<Phase, string> = {
  idle: '待机',
  matching: '匹配中',
  roleReveal: '身份揭示',
  nightWolf: '狼人行动',
  nightSeer: '预言家行动',
  nightWitch: '女巫行动',
  daybreak: '天亮结算',
  daySpeech: '白天发言',
  dayVote: '白天投票',
  gameOver: '对局结束',
};

export const PERSONALITY_INFO: Record<
  PersonalityId,
  { label: string; aggression: number; bluffRate: number; willingnessToClaim: number; trustBias: number }
> = {
  anchor: {
    label: '控场位',
    aggression: 0.62,
    bluffRate: 0.34,
    willingnessToClaim: 0.52,
    trustBias: 0.58,
  },
  aggressor: {
    label: '冲锋位',
    aggression: 0.88,
    bluffRate: 0.58,
    willingnessToClaim: 0.66,
    trustBias: 0.42,
  },
  analyst: {
    label: '分析位',
    aggression: 0.48,
    bluffRate: 0.22,
    willingnessToClaim: 0.44,
    trustBias: 0.74,
  },
  chaotic: {
    label: '搅局位',
    aggression: 0.72,
    bluffRate: 0.46,
    willingnessToClaim: 0.38,
    trustBias: 0.32,
  },
};

export const AI_NAME_POOL = [
  '灰弧',
  '北栈',
  '回声',
  '冷杉',
  '潮汐',
  '斜塔',
  '暮钟',
  '焰尾',
  '雾港',
  '镜井',
  '寒枝',
  '沙砾',
  '折线',
  '夜舷',
  '白塔',
  '刻痕',
];

export const ROLE_DECK: Role[] = [
  'werewolf',
  'werewolf',
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'villager',
  'villager',
  'villager',
  'villager',
];

export const SPEECH_HINTS: Record<Role, string> = {
  werewolf: '例如：我今天先点 4 号，他的逻辑和票型都不干净。',
  seer: '例如：我昨晚验了 7 号，结果偏狼，今天先出 7。',
  witch: '例如：我先给结论，7 号像狼，我会跟这轮票型。',
  hunter: '例如：我先保 3 号，今天重点看 8 号的站边变化。',
  villager: '例如：我站边 2 号，但 6 号这轮发言让我很难认好。',
};

export const STATUS_COPY = {
  matchingTitle: '正在组局',
  matchingDescription: '优先补齐 9 名 AI 玩家，准备进入 10 人标准板子。',
  roleRevealTitle: '身份已发放',
  roleRevealDescription: '查看你的阵营目标，确认后开始第一夜。',
};

export const campOf = (role: Role): Camp => (role === 'werewolf' ? 'wolves' : 'town');
