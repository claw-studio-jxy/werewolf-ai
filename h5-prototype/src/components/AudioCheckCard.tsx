import { env } from '../config/env';
import { useDemoStore } from '../store/useDemoStore';
import styles from './AudioCheckCard.module.css';

const MIC_LABELS = {
  idle: '待检测',
  checking: '检测中',
  granted: '已授权',
  denied: '已拒绝',
  unsupported: '不支持',
} as const;

export function AudioCheckCard() {
  const audioState = useDemoStore((state) => state.audioState);
  const requestMicCheck = useDemoStore((state) => state.requestMicCheck);
  const unlockAudio = useDemoStore((state) => state.unlockAudio);

  return (
    <section className={styles.card}>
      <div className={styles.header}>
        <div>
          <h3>语音预检测</h3>
          <p>大厅先做麦克风权限和音频解锁，后续接 RTC / Capacitor 时可直接沿用。</p>
        </div>
        <span className={styles.badge}>{env.enableMicPrecheck ? '启用中' : '已关闭'}</span>
      </div>
      <div className={styles.statusRow}>
        <div>
          <span className={styles.label}>麦克风</span>
          <strong>{MIC_LABELS[audioState.micStatus]}</strong>
        </div>
        <div>
          <span className={styles.label}>音频解锁</span>
          <strong>{audioState.audioUnlocked ? '已完成' : '未完成'}</strong>
        </div>
      </div>
      {audioState.lastError ? <p className={styles.error}>{audioState.lastError}</p> : null}
      <div className={styles.actions}>
        <button type="button" onClick={() => void requestMicCheck()}>
          申请麦克风
        </button>
        <button type="button" className={styles.secondary} onClick={() => void unlockAudio()}>
          解锁音频播放
        </button>
      </div>
    </section>
  );
}
