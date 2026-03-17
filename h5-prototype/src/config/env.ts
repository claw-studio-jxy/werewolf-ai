const booleanFlag = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) {
    return fallback;
  }

  return value.toLowerCase() === 'true';
};

const numberFlag = (value: string | undefined, fallback: number) => {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const env = {
  appEnv: import.meta.env.VITE_APP_ENV ?? 'local',
  demoMode: import.meta.env.VITE_DEMO_MODE ?? 'mock',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000',
  wsUrl: import.meta.env.VITE_WS_URL ?? 'ws://localhost:3000/ws',
  rtcProvider: import.meta.env.VITE_RTC_PROVIDER ?? 'mock',
  rtcAppId: import.meta.env.VITE_RTC_APP_ID ?? '',
  rtcChannelPrefix: import.meta.env.VITE_RTC_CHANNEL_PREFIX ?? 'werewolf-demo',
  enableMicPrecheck: booleanFlag(import.meta.env.VITE_ENABLE_MIC_PRECHECK, true),
  enableBrowserTts: booleanFlag(import.meta.env.VITE_ENABLE_BROWSER_TTS, true),
  enableDebugPanel: booleanFlag(import.meta.env.VITE_ENABLE_DEBUG_PANEL, true),
  demoSpeed: numberFlag(import.meta.env.VITE_DEMO_SPEED, 1),
};
