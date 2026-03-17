import { LayoutShell } from '../components/LayoutShell';
import { ROLE_LABELS } from '../domain/constants';
import { useDemoStore } from '../store/useDemoStore';
import styles from './ReviewPage.module.css';

export function ReviewPage() {
  const snapshot = useDemoStore((state) => state.snapshot);
  const restartMatch = useDemoStore((state) => state.restartMatch);
  const returnToLobby = useDemoStore((state) => state.returnToLobby);

  if (!snapshot?.review) {
    return null;
  }

  return (
    <LayoutShell
      title={snapshot.review.outcomeTitle}
      subtitle={snapshot.review.outcomeSubtitle}
      aside={
        <div className={styles.aside}>
          <h3>完整身份表</h3>
          <div className={styles.roleList}>
            {snapshot.seats.map((seat) => (
              <div key={seat.seatId} className={styles.roleRow}>
                <strong>
                  {seat.seatId}号 {seat.nickname}
                </strong>
                <span>{ROLE_LABELS[snapshot.debug.rolesBySeat[seat.seatId]]}</span>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <div className={styles.stack}>
        <section className={styles.summary}>
          <h3>关键转折点</h3>
          <div className={styles.points}>
            {snapshot.review.turningPoints.map((point) => (
              <article key={point.title} className={styles.point}>
                <strong>{point.title}</strong>
                <p>{point.fact}</p>
                <span>{point.impact}</span>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.advice}>
          <h3>复盘建议</h3>
          <p>{snapshot.review.advice}</p>
        </section>

        <div className={styles.actions}>
          <button type="button" onClick={restartMatch}>
            再来一局
          </button>
          <button type="button" className={styles.secondary} onClick={returnToLobby}>
            返回大厅
          </button>
        </div>
      </div>
    </LayoutShell>
  );
}
