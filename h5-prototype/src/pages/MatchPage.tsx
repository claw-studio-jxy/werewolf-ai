import { LayoutShell } from '../components/LayoutShell';
import { useDemoStore } from '../store/useDemoStore';
import styles from './MatchPage.module.css';

export function MatchPage() {
  const snapshot = useDemoStore((state) => state.snapshot);
  const profile = useDemoStore((state) => state.profile);

  return (
    <LayoutShell
      title="正在组局"
      subtitle="原型阶段直接在本地组建 10 人房，并用 AI 补满剩余座位。完成后会自动进入身份揭示页。"
      aside={
        <div className={styles.aside}>
          <h3>当前配置</h3>
          <p>昵称：{profile.nickname}</p>
          <p>模式：{profile.mode === 'quick' ? '快速模式' : '排位模式'}</p>
          <p>优先身份：{profile.preferredRole}</p>
        </div>
      }
    >
      <div className={styles.panel}>
        <div className={styles.spinner} />
        <strong>{snapshot?.statusHeadline ?? '组局中'}</strong>
        <p>{snapshot?.statusDescription ?? '正在创建测试房间与 AI 名单。'}</p>
        <div className={styles.progress}>
          {Array.from({ length: 10 }).map((_, index) => (
            <span key={index} className={styles.dot} />
          ))}
        </div>
      </div>
    </LayoutShell>
  );
}
