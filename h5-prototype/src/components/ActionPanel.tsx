import { ROLE_LABELS } from '../domain/constants';
import { useEffect, useMemo, useState } from 'react';
import type { PlayerScopedSnapshot } from '../domain/types';
import styles from './ActionPanel.module.css';

interface ActionPanelProps {
  snapshot: PlayerScopedSnapshot;
  onSubmitSpeech: (text: string) => void;
  onSkipSpeech: () => void;
  onVote: (targetSeatId: number) => void;
  onWolfKill: (targetSeatId: number) => void;
  onSeerCheck: (targetSeatId: number) => void;
  onWitchDecision: (input: { heal: boolean; poisonTargetId: number | null }) => void;
  onHunterShot: (targetSeatId: number) => void;
}

const ACTION_TITLES = {
  wait: '等待中',
  speak: '你的发言',
  vote: '提交投票',
  wolfKill: '今晚袭击目标',
  seerCheck: '今晚查验目标',
  witch: '女巫行动',
  hunterShot: '猎人开枪',
} as const;

export function ActionPanel({
  snapshot,
  onSubmitSpeech,
  onSkipSpeech,
  onVote,
  onWolfKill,
  onSeerCheck,
  onWitchDecision,
  onHunterShot,
}: ActionPanelProps) {
  const [speechText, setSpeechText] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null);
  const [heal, setHeal] = useState(false);
  const [poisonTargetId, setPoisonTargetId] = useState<number | null>(null);

  useEffect(() => {
    setSelectedTarget(null);
    setHeal(false);
    setPoisonTargetId(null);
    if (snapshot.availableAction !== 'speak') {
      setSpeechText('');
    }
  }, [snapshot.phase, snapshot.availableAction]);

  const targetLabel = useMemo(
    () => Object.fromEntries(snapshot.seats.map((seat) => [seat.seatId, `${seat.seatId}号 ${seat.nickname}`])),
    [snapshot.seats],
  );

  const submitTargetAction = () => {
    if (selectedTarget === null) {
      return;
    }

    if (snapshot.availableAction === 'vote') {
      onVote(selectedTarget);
    }
    if (snapshot.availableAction === 'wolfKill') {
      onWolfKill(selectedTarget);
    }
    if (snapshot.availableAction === 'seerCheck') {
      onSeerCheck(selectedTarget);
    }
    if (snapshot.availableAction === 'hunterShot') {
      onHunterShot(selectedTarget);
    }
  };

  const renderRoleIntel = () => {
    if (snapshot.youRole === 'werewolf' && snapshot.teammateSeatIds.length > 0) {
      return (
        <div className={styles.block}>
          <span className={styles.label}>狼队视角</span>
          <p>你的队友：{snapshot.teammateSeatIds.map((seatId) => `${seatId}号`).join('、')}</p>
        </div>
      );
    }

    if (snapshot.youRole === 'seer' && snapshot.seerFindings.length > 0) {
      return (
        <div className={styles.block}>
          <span className={styles.label}>验人记录</span>
          <ul className={styles.log}>
            {snapshot.seerFindings.map((finding) => (
              <li key={`${finding.round}-${finding.targetSeatId}`}>
                第 {finding.round} 夜验 {finding.targetSeatId} 号：{finding.result === 'wolves' ? '狼人' : '好人'}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    return null;
  };

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h3>{ACTION_TITLES[snapshot.availableAction]}</h3>
          <p>{snapshot.statusDescription}</p>
        </div>
        <span className={styles.role}>你的身份：{ROLE_LABELS[snapshot.youRole]}</span>
      </div>

      {renderRoleIntel()}

      {snapshot.availableAction === 'speak' ? (
        <div className={styles.block}>
          <textarea
            value={speechText}
            onChange={(event) => setSpeechText(event.target.value)}
            placeholder={snapshot.speechPlaceholder}
            rows={5}
          />
          <div className={styles.inlineActions}>
            <button type="button" onClick={() => onSubmitSpeech(speechText)}>
              提交发言
            </button>
            <button type="button" className={styles.secondary} onClick={onSkipSpeech}>
              过麦
            </button>
          </div>
        </div>
      ) : null}

      {['vote', 'wolfKill', 'seerCheck', 'hunterShot'].includes(snapshot.availableAction) ? (
        <div className={styles.block}>
          <div className={styles.targetGrid}>
            {snapshot.availableTargets.map((seatId) => (
              <button
                key={seatId}
                type="button"
                className={selectedTarget === seatId ? styles.targetActive : ''}
                onClick={() => setSelectedTarget(seatId)}
              >
                {targetLabel[seatId]}
              </button>
            ))}
          </div>
          <button type="button" onClick={submitTargetAction} disabled={selectedTarget === null}>
            确认目标
          </button>
        </div>
      ) : null}

      {snapshot.availableAction === 'witch' ? (
        <div className={styles.block}>
          <div className={styles.tip}>
            今晚被袭击目标：
            {snapshot.pendingNightTargetId ? ` ${targetLabel[snapshot.pendingNightTargetId]}` : ' 无'}
          </div>
          <div className={styles.resourceRow}>
            <span>解药：{snapshot.witchResources.healUsed ? '已使用' : '可使用'}</span>
            <span>毒药：{snapshot.witchResources.poisonUsed ? '已使用' : '可使用'}</span>
          </div>
          {!snapshot.witchResources.healUsed && snapshot.pendingNightTargetId ? (
            <label className={styles.checkbox}>
              <input type="checkbox" checked={heal} onChange={(event) => setHeal(event.target.checked)} />
              使用解药救下 {targetLabel[snapshot.pendingNightTargetId]}
            </label>
          ) : null}
          {!snapshot.witchResources.poisonUsed ? (
            <>
              <div className={styles.subTitle}>毒药目标</div>
              <div className={styles.targetGrid}>
                {snapshot.availableTargets.map((seatId) => (
                  <button
                    key={seatId}
                    type="button"
                    className={poisonTargetId === seatId ? styles.targetActive : ''}
                    onClick={() => setPoisonTargetId(poisonTargetId === seatId ? null : seatId)}
                  >
                    {targetLabel[seatId]}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <button type="button" onClick={() => onWitchDecision({ heal, poisonTargetId })}>
            提交夜间行动
          </button>
        </div>
      ) : null}

      {snapshot.availableAction === 'wait' ? (
        <div className={styles.block}>
          <div className={styles.tip}>{snapshot.statusHeadline}</div>
          <p className={styles.waitingCopy}>
            当前由本地 authority engine 继续推进流程，你可以通过右侧时间线和私有分析区观察局面变化。
          </p>
        </div>
      ) : null}
    </section>
  );
}
