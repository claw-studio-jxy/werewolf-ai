import { LayoutShell } from '../components/LayoutShell';
import { ROLE_LABELS } from '../domain/constants';
import { useDemoStore } from '../store/useDemoStore';
import styles from './RoleRevealPage.module.css';

const ROLE_OBJECTIVES = {
  werewolf: '和其他狼人一起存活到狼人数不少于好人数。',
  seer: '每晚查验一名玩家，利用公开信息带队放逐狼人。',
  witch: '掌握一次解药和一次毒药，平衡信息与资源价值。',
  hunter: '被夜杀或放逐后，可以带走一名存活玩家。',
  villager: '通过发言、站边和投票协助神职找出全部狼人。',
} as const;

export function RoleRevealPage() {
  const snapshot = useDemoStore((state) => state.snapshot);
  const confirmRoleReveal = useDemoStore((state) => state.confirmRoleReveal);

  if (!snapshot) {
    return null;
  }

  return (
    <LayoutShell
      title="身份揭示"
      subtitle="大厅页保留了音频预检，真正进局后开始走昼夜状态机。这里展示的是 player-scoped 私有身份信息。"
    >
      <div className={styles.card}>
        <span className={styles.eyebrow}>Seat #{snapshot.youSeatId}</span>
        <h2>{ROLE_LABELS[snapshot.youRole]}</h2>
        <p>{ROLE_OBJECTIVES[snapshot.youRole]}</p>
        {snapshot.youRole === 'werewolf' && snapshot.teammateSeatIds.length > 0 ? (
          <div className={styles.info}>你的狼队队友：{snapshot.teammateSeatIds.map((item) => `${item}号`).join('、')}</div>
        ) : null}
        <button type="button" onClick={confirmRoleReveal}>
          进入第一夜
        </button>
      </div>
    </LayoutShell>
  );
}
