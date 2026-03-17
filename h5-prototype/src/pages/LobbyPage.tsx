import { LayoutShell } from '../components/LayoutShell';
import { AudioCheckCard } from '../components/AudioCheckCard';
import { env } from '../config/env';
import { useDemoStore } from '../store/useDemoStore';
import styles from './LobbyPage.module.css';

export function LobbyPage() {
  const profile = useDemoStore((state) => state.profile);
  const updateProfile = useDemoStore((state) => state.updateProfile);
  const startMatch = useDemoStore((state) => state.startMatch);

  return (
    <LayoutShell
      title="原型大厅"
      subtitle="先做浏览器本地可体验版，之后再把 API / WS / RTC 实现替换掉。当前页面也预留了音频预检、环境配置和双模式入口。"
      aside={
        <div className={styles.config}>
          <h3>环境预留</h3>
          <dl>
            <div>
              <dt>API</dt>
              <dd>{env.apiBaseUrl}</dd>
            </div>
            <div>
              <dt>WebSocket</dt>
              <dd>{env.wsUrl}</dd>
            </div>
            <div>
              <dt>RTC Provider</dt>
              <dd>{env.rtcProvider}</dd>
            </div>
            <div>
              <dt>RTC App ID</dt>
              <dd>{env.rtcAppId || '待配置'}</dd>
            </div>
          </dl>
        </div>
      }
    >
      <div className={styles.stack}>
        <section className={styles.card}>
          <h3>当前测试配置</h3>
          <div className={styles.formRow}>
            <label>
              <span>昵称</span>
              <input
                value={profile.nickname}
                onChange={(event) => updateProfile({ nickname: event.target.value })}
              />
            </label>
            <label>
              <span>优先身份</span>
              <select
                value={profile.preferredRole}
                onChange={(event) =>
                  updateProfile({
                    preferredRole: event.target.value as typeof profile.preferredRole,
                  })
                }
              >
                <option value="random">随机</option>
                <option value="werewolf">狼人</option>
                <option value="seer">预言家</option>
                <option value="witch">女巫</option>
                <option value="hunter">猎人</option>
                <option value="villager">村民</option>
              </select>
            </label>
          </div>
        </section>

        <AudioCheckCard />

        <section className={styles.modes}>
          <article>
            <strong>快速模式</strong>
            <p>强调验证开局速度和一局完整体验，AI 补位更积极，适合本地快速试玩。</p>
            <button type="button" onClick={() => startMatch('quick')}>
              开始快速原型局
            </button>
          </article>
          <article>
            <strong>排位模式</strong>
            <p>界面上保留正式版的公平竞技入口，但当前仍走本地 mock 对局，不写 MMR。</p>
            <button type="button" onClick={() => startMatch('ranked')}>
              开始排位原型局
            </button>
          </article>
        </section>
      </div>
    </LayoutShell>
  );
}
