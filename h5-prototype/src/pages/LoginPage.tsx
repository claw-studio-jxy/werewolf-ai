import { FormEvent } from 'react';
import { LayoutShell } from '../components/LayoutShell';
import { useDemoStore } from '../store/useDemoStore';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const profile = useDemoStore((state) => state.profile);
  const updateProfile = useDemoStore((state) => state.updateProfile);
  const enterLobby = useDemoStore((state) => state.enterLobby);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    enterLobby();
  };

  return (
    <LayoutShell
      title="先把一局跑通"
      subtitle="按 H5 技术方案落地了一个本地 authority engine Demo，先验证 10 人标准板子的昼夜、发言、投票、夜技和复盘闭环。"
      aside={
        <div className={styles.aside}>
          <h3>本地原型范围</h3>
          <ul>
            <li>10 人标准板：狼人 3、预言家 1、女巫 1、猎人 1、村民 4</li>
            <li>前端内置权威规则引擎，后续可替换成 WebSocket + 服务端</li>
            <li>语音链路先做麦克风预检和浏览器 TTS，占位 RTC/ASR/TTS 配置</li>
          </ul>
        </div>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span>测试昵称</span>
          <input
            value={profile.nickname}
            onChange={(event) => updateProfile({ nickname: event.target.value })}
            placeholder="输入你的测试昵称"
          />
        </label>

        <div className={styles.row}>
          <label className={styles.field}>
            <span>默认模式</span>
            <select
              value={profile.mode}
              onChange={(event) => updateProfile({ mode: event.target.value as typeof profile.mode })}
            >
              <option value="quick">快速模式</option>
              <option value="ranked">排位模式</option>
            </select>
          </label>
          <label className={styles.field}>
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

        <div className={styles.cards}>
          <article>
            <strong>服务端权威</strong>
            <p>前端不本地裁定胜负，只消费 player-scoped 快照。</p>
          </article>
          <article>
            <strong>AI 可犯错</strong>
            <p>AI 只读公开局面和私有身份能力，不看隐藏真相。</p>
          </article>
          <article>
            <strong>复盘闭环</strong>
            <p>基于事件日志输出 3 个转折点和 1 条建议。</p>
          </article>
        </div>

        <button className={styles.submit} type="submit">
          进入原型大厅
        </button>
      </form>
    </LayoutShell>
  );
}
