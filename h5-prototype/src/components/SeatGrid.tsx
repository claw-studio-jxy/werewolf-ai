import { ROLE_LABELS } from '../domain/constants';
import type { PlayerScopedSnapshot, SeatTag } from '../domain/types';
import styles from './SeatGrid.module.css';

interface SeatGridProps {
  snapshot: PlayerScopedSnapshot;
  seatTags: Partial<Record<number, SeatTag>>;
  showDebugRoles: boolean;
}

const TAG_LABELS: Record<SeatTag, string> = {
  suspect: '可疑',
  trusted: '可信',
  locked: '锁定',
};

export function SeatGrid({ snapshot, seatTags, showDebugRoles }: SeatGridProps) {
  return (
    <div className={styles.grid}>
      {snapshot.seats.map((seat) => {
        const isCurrentSpeaker = snapshot.currentSpeakerSeatId === seat.seatId;
        const isPendingTarget = snapshot.pendingNightTargetId === seat.seatId;
        const displayRole =
          seat.revealedRole ?? (showDebugRoles ? snapshot.debug.rolesBySeat[seat.seatId] : undefined);

        return (
          <article
            key={seat.seatId}
            className={[
              styles.card,
              seat.isHuman ? styles.human : '',
              !seat.alive ? styles.dead : '',
              isCurrentSpeaker ? styles.current : '',
              isPendingTarget ? styles.pending : '',
            ].join(' ')}
            style={{ ['--seat-accent' as string]: `${seat.accentHue}deg` }}
          >
            <div className={styles.cardTop}>
              <span className={styles.seatId}>{seat.seatId}</span>
              <span className={styles.vote}>
                {seat.voteTargetId ? `投 ${seat.voteTargetId} 号` : '未投票'}
              </span>
            </div>
            <h4>{seat.nickname}</h4>
            <div className={styles.meta}>
              <span>{seat.alive ? '存活' : `出局 · ${seat.deathReason ?? '未知'}`}</span>
              <span>{seat.isHuman ? '你' : seat.personalityLabel ?? 'AI'}</span>
            </div>
            {seat.claimedRole ? <div className={styles.claim}>公开身份：{ROLE_LABELS[seat.claimedRole]}</div> : null}
            {displayRole ? <div className={styles.role}>真实身份：{ROLE_LABELS[displayRole]}</div> : null}
            {seatTags[seat.seatId] ? <div className={styles.tag}>{TAG_LABELS[seatTags[seat.seatId]!]}</div> : null}
          </article>
        );
      })}
    </div>
  );
}
