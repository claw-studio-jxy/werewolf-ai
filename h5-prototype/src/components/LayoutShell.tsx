import { ReactNode } from 'react';
import { env } from '../config/env';
import styles from './LayoutShell.module.css';

interface LayoutShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  aside?: ReactNode;
}

export function LayoutShell({ title, subtitle, children, aside }: LayoutShellProps) {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <div className={styles.eyebrow}>AI-Werewolf H5 Prototype</div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <div className={styles.meta}>
          <span>{env.appEnv}</span>
          <span>{env.demoMode}</span>
          <span>{env.rtcProvider}</span>
        </div>
      </div>
      <div className={aside ? styles.grid : styles.single}>
        <main className={styles.main}>{children}</main>
        {aside ? <aside className={styles.aside}>{aside}</aside> : null}
      </div>
    </div>
  );
}
