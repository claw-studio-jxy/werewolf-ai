import type { PlayerScopedSnapshot, SeatTag } from '../domain/types';
import styles from './PrivateNotebook.module.css';

interface PrivateNotebookProps {
  snapshot: PlayerScopedSnapshot;
  seatTags: Partial<Record<number, SeatTag>>;
  onTag: (seatId: number, tag?: SeatTag) => void;
}

const OPTIONS: Array<{ key: SeatTag; label: string }> = [
  { key: 'trusted', label: '可信' },
  { key: 'suspect', label: '可疑' },
  { key: 'locked', label: '锁定' },
];

export function PrivateNotebook({ snapshot, seatTags, onTag }: PrivateNotebookProps) {
  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <h3>私有分析区</h3>
        <span>仅本地显示，不写入权威状态</span>
      </div>
      <div className={styles.list}>
        {snapshot.seats.map((seat) => (
          <div key={seat.seatId} className={styles.row}>
            <div>
              <strong>
                {seat.seatId}号 {seat.nickname}
              </strong>
              <div className={styles.meta}>{seat.alive ? '存活' : '已出局'}</div>
            </div>
            <div className={styles.actions}>
              {OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={seatTags[seat.seatId] === option.key ? styles.active : ''}
                  onClick={() => onTag(seat.seatId, option.key)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
