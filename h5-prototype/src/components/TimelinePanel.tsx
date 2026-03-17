import type { GameEvent } from '../domain/types';
import styles from './TimelinePanel.module.css';

interface TimelinePanelProps {
  events: GameEvent[];
}

const EVENT_LABELS: Record<GameEvent['type'], string> = {
  system: '系统',
  speech: '发言',
  vote: '投票',
  nightResult: '结算',
  privateResult: '私有',
  elimination: '出局',
  gameOver: '结束',
};

export function TimelinePanel({ events }: TimelinePanelProps) {
  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <h3>时间线</h3>
        <span>{events.length} 条事件</span>
      </div>
      <div className={styles.list}>
        {[...events].reverse().map((event) => (
          <article key={event.id} className={styles.item}>
            <div className={styles.itemTop}>
              <span className={styles.type}>{EVENT_LABELS[event.type]}</span>
              <span className={styles.round}>R{event.round}</span>
            </div>
            <strong>{event.summary}</strong>
            <p>{event.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
