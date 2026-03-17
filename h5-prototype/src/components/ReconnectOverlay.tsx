import styles from './ReconnectOverlay.module.css';

interface ReconnectOverlayProps {
  visible: boolean;
}

export function ReconnectOverlay({ visible }: ReconnectOverlayProps) {
  if (!visible) {
    return null;
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <strong>重连恢复中</strong>
        <p>正在用“最近快照 + 增量事件”恢复房间状态，并同步当前 phase。</p>
      </div>
    </div>
  );
}
