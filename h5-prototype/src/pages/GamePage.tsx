import { useEffect, useRef } from 'react';
import { ActionPanel } from '../components/ActionPanel';
import { LayoutShell } from '../components/LayoutShell';
import { PrivateNotebook } from '../components/PrivateNotebook';
import { ReconnectOverlay } from '../components/ReconnectOverlay';
import { SeatGrid } from '../components/SeatGrid';
import { TimelinePanel } from '../components/TimelinePanel';
import { TopBar } from '../components/TopBar';
import { env } from '../config/env';
import { useDemoStore } from '../store/useDemoStore';
import styles from './GamePage.module.css';

export function GamePage() {
  const snapshot = useDemoStore((state) => state.snapshot);
  const seatTags = useDemoStore((state) => state.seatTags);
  const debugShowRoles = useDemoStore((state) => state.debugShowRoles);
  const connectionStatus = useDemoStore((state) => state.connectionStatus);
  const setSeatTag = useDemoStore((state) => state.setSeatTag);
  const submitSpeech = useDemoStore((state) => state.submitSpeech);
  const skipSpeech = useDemoStore((state) => state.skipSpeech);
  const submitVote = useDemoStore((state) => state.submitVote);
  const submitWolfKill = useDemoStore((state) => state.submitWolfKill);
  const submitSeerCheck = useDemoStore((state) => state.submitSeerCheck);
  const submitWitchDecision = useDemoStore((state) => state.submitWitchDecision);
  const submitHunterShot = useDemoStore((state) => state.submitHunterShot);
  const simulateReconnect = useDemoStore((state) => state.simulateReconnect);
  const toggleDebugRoles = useDemoStore((state) => state.toggleDebugRoles);
  const returnToLobby = useDemoStore((state) => state.returnToLobby);

  const spokenEventIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!snapshot || !env.enableBrowserTts || !('speechSynthesis' in window)) {
      return;
    }

    const latestAiSpeech = [...snapshot.timeline]
      .reverse()
      .find((event) => event.type === 'speech' && event.actorSeatId !== snapshot.youSeatId);

    if (!latestAiSpeech || latestAiSpeech.id === spokenEventIdRef.current) {
      return;
    }

    spokenEventIdRef.current = latestAiSpeech.id;
    const utterance = new SpeechSynthesisUtterance(latestAiSpeech.detail);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.03;
    utterance.pitch = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [snapshot]);

  if (!snapshot) {
    return null;
  }

  return (
    <>
      <LayoutShell
        title={snapshot.statusHeadline}
        subtitle={snapshot.statusDescription}
        aside={
          <div className={styles.asideStack}>
            <TimelinePanel events={snapshot.timeline} />
            <PrivateNotebook snapshot={snapshot} seatTags={seatTags} onTag={setSeatTag} />
          </div>
        }
      >
        <div className={styles.stack}>
          <TopBar snapshot={snapshot} />

          <div className={styles.tools}>
            <button type="button" onClick={simulateReconnect}>
              模拟断线恢复
            </button>
            {env.enableDebugPanel ? (
              <button type="button" onClick={toggleDebugRoles}>
                {debugShowRoles ? '关闭调试透视' : '开启调试透视'}
              </button>
            ) : null}
            <button type="button" onClick={returnToLobby}>
              返回大厅
            </button>
          </div>

          <SeatGrid snapshot={snapshot} seatTags={seatTags} showDebugRoles={debugShowRoles} />

          <ActionPanel
            snapshot={snapshot}
            onSubmitSpeech={submitSpeech}
            onSkipSpeech={skipSpeech}
            onVote={submitVote}
            onWolfKill={submitWolfKill}
            onSeerCheck={submitSeerCheck}
            onWitchDecision={submitWitchDecision}
            onHunterShot={submitHunterShot}
          />
        </div>
      </LayoutShell>

      <ReconnectOverlay visible={connectionStatus === 'reconnecting'} />
    </>
  );
}
