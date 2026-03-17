import { CAMP_LABELS, ROLE_LABELS } from './constants';
import type { AuthorityState, GameEvent, ReviewData, ReviewTurningPoint } from './types';

const publicEvents = (state: AuthorityState) => state.timeline.filter((event) => event.visibility === 'public');

const findSeatLabel = (state: AuthorityState, seatId: number) => {
  const seat = state.seats.find((item) => item.seatId === seatId);
  return seat ? `${seat.seatId}号 ${seat.nickname}` : `${seatId}号`;
};

const collectTurningPoints = (state: AuthorityState): ReviewTurningPoint[] => {
  const points: ReviewTurningPoint[] = [];
  const events = publicEvents(state);
  const wolfElimination = events.find(
    (event) => event.type === 'elimination' && event.targetSeatId && state.seats.find((seat) => seat.seatId === event.targetSeatId)?.camp === 'wolves',
  );
  const highPressureNight = events.find(
    (event) => event.type === 'nightResult' && event.summary.includes('昨夜') && !event.summary.includes('平安夜'),
  );
  const decisiveVote = [...events]
    .reverse()
    .find((event) => event.type === 'vote' && event.targetSeatId !== undefined);

  if (highPressureNight) {
    points.push({
      title: '首个夜晚的信息断层',
      fact: highPressureNight.summary,
      impact: '夜间减员会直接改变白天可用发言量，也会重置场上站边压力。',
    });
  }

  if (wolfElimination) {
    points.push({
      title: '狼人首次暴露',
      fact: wolfElimination.summary,
      impact: '这是全局最强的票型校准点，后续站边几乎都围绕这次出局展开。',
    });
  }

  if (decisiveVote) {
    points.push({
      title: '最后一轮票型定局',
      fact: decisiveVote.summary,
      impact: '终盘票型暴露了阵营站位，决定了白天是否还能追回局势。',
    });
  }

  while (points.length < 3) {
    points.push({
      title: '节奏保持',
      fact: '本局通过顺序发言和集中投票完成了完整闭环。',
      impact: '原型阶段优先验证的是信息流是否清晰，这一项已经跑通。',
    });
  }

  return points.slice(0, 3);
};

const buildAdvice = (state: AuthorityState, playerSeatId: number) => {
  const player = state.seats.find((seat) => seat.seatId === playerSeatId);
  const playerSpeech = state.timeline.filter(
    (event) => event.type === 'speech' && event.actorSeatId === playerSeatId,
  );
  const playerVotes = state.timeline.filter(
    (event) => event.type === 'vote' && event.actorSeatId === playerSeatId,
  );

  if (!player) {
    return '下一局优先保留你的发言结论和投票理由，复盘价值会更高。';
  }

  if (player.role === 'seer' && playerSpeech.length <= 1) {
    return '你是预言家时，拿到查杀后要更早把验人信息抛出来，否则白天很难形成有效票型。';
  }

  if (player.role === 'witch' && !state.witchResourcesBySeat[playerSeatId]?.healUsed) {
    return '女巫本局保守偏多，下一局可以更早把解药价值换成白天信息优势。';
  }

  if (player.role === 'werewolf' && state.winner !== 'wolves') {
    return '狼人视角下，你需要更早给队友制造可跟的公共逻辑，而不是只做防守发言。';
  }

  if (playerVotes.length === 0) {
    return '你本局缺少有效投票记录，下一局至少要把票投出去并明确原因，方便复盘判断站边质量。';
  }

  return '下一局优先把“站边对象、怀疑对象、投票理由”三件事说完整，AI 才更容易围绕你的信息流产生反馈。';
};

export function buildReview(state: AuthorityState, playerSeatId: number): ReviewData {
  const player = state.seats.find((seat) => seat.seatId === playerSeatId);
  const winner = state.winner ?? 'town';

  return {
    outcomeTitle: winner === player?.camp ? '本局胜利' : '本局失利',
    outcomeSubtitle: `${CAMP_LABELS[winner]} 获胜，你的身份是 ${ROLE_LABELS[player?.role ?? 'villager']}。`,
    winner,
    turningPoints: collectTurningPoints(state),
    advice: buildAdvice(state, playerSeatId),
  };
}
