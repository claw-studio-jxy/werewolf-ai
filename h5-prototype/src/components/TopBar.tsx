import { useEffect, useState } from 'react';
import { PHASE_LABELS } from '../domain/constants';
import type { PlayerScopedSnapshot } from '../domain/types';
import styles from './TopBar.module.css';

interface TopBarProps {
  snapshot: PlayerScopedSnapshot;
}

export function TopBar({ snapshot }: TopBarProps) {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const countdown =
    snapshot.phaseEndsAt !== undefined
      ? Math.max(0, Math.ceil((snapshot.phaseEndsAt - nowMs) / 1000))
      : null;

  return (
    <div className={styles.bar}>
      <div>
        <div className={styles.label}>房间</div>
        <strong>{snapshot.roomId}</strong>
      </div>
      <div>
        <div className={styles.label}>轮次</div>
        <strong>
          第 {snapshot.round} 轮 / 第 {snapshot.dayCount} 天
        </strong>
      </div>
      <div>
        <div className={styles.label}>Phase</div>
        <strong>{PHASE_LABELS[snapshot.phase]}</strong>
      </div>
      <div>
        <div className={styles.label}>倒计时</div>
        <strong>{countdown === null ? '实时推进' : `${countdown}s`}</strong>
      </div>
    </div>
  );
}
