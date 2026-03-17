import { create } from 'zustand';
import { env } from '../config/env';
import { DemoAuthorityEngine } from '../domain/engine';
import type {
  DemoScreen,
  GameMode,
  PlayerScopedSnapshot,
  Role,
  SeatTag,
  StartMatchConfig,
} from '../domain/types';

type MicStatus = 'idle' | 'checking' | 'granted' | 'denied' | 'unsupported';
type ConnectionStatus = 'connected' | 'reconnecting';

interface ProfileState {
  nickname: string;
  mode: GameMode;
  preferredRole: Role | 'random';
}

interface AudioState {
  micStatus: MicStatus;
  audioUnlocked: boolean;
  lastError?: string;
}

interface DemoStore {
  booted: boolean;
  activeScreen: DemoScreen;
  profile: ProfileState;
  snapshot?: PlayerScopedSnapshot;
  engine?: DemoAuthorityEngine;
  audioState: AudioState;
  connectionStatus: ConnectionStatus;
  seatTags: Partial<Record<number, SeatTag>>;
  debugShowRoles: boolean;
  boot: () => void;
  updateProfile: (patch: Partial<ProfileState>) => void;
  enterLobby: () => void;
  startMatch: (mode?: GameMode) => void;
  confirmRoleReveal: () => void;
  submitSpeech: (text: string) => void;
  skipSpeech: () => void;
  submitVote: (targetSeatId: number) => void;
  submitWolfKill: (targetSeatId: number) => void;
  submitSeerCheck: (targetSeatId: number) => void;
  submitWitchDecision: (input: { heal: boolean; poisonTargetId: number | null }) => void;
  submitHunterShot: (targetSeatId: number) => void;
  returnToLobby: () => void;
  restartMatch: () => void;
  requestMicCheck: () => Promise<void>;
  unlockAudio: () => Promise<void>;
  setSeatTag: (seatId: number, tag?: SeatTag) => void;
  simulateReconnect: () => void;
  toggleDebugRoles: () => void;
}

const PROFILE_STORAGE_KEY = 'ai-werewolf-demo-profile';

const defaultProfile: ProfileState = {
  nickname: '测试玩家',
  mode: 'quick',
  preferredRole: 'random',
};

const persistProfile = (profile: ProfileState) => {
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
};

const loadProfile = () => {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      return defaultProfile;
    }
    return {
      ...defaultProfile,
      ...JSON.parse(raw),
    } satisfies ProfileState;
  } catch {
    return defaultProfile;
  }
};

const requestSilentUnlock = async () => {
  const audioContextCtor = (
    window as typeof window & {
      webkitAudioContext?: typeof AudioContext;
    }
  ).AudioContext ??
    (window as typeof window & {
      webkitAudioContext?: typeof AudioContext;
    }).webkitAudioContext;

  if (audioContextCtor) {
    const context = new audioContextCtor();
    await context.resume();
    await context.close();
  }

  if (env.enableBrowserTts && 'speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance('');
    utterance.volume = 0;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    window.speechSynthesis.cancel();
  }
};

export const useDemoStore = create<DemoStore>((set, get) => ({
  booted: false,
  activeScreen: 'login',
  profile: defaultProfile,
  audioState: {
    micStatus: 'idle',
    audioUnlocked: false,
  },
  connectionStatus: 'connected',
  seatTags: {},
  debugShowRoles: false,
  boot: () => {
    if (get().booted) {
      return;
    }

    const profile = loadProfile();
    set({
      booted: true,
      profile,
      activeScreen: 'login',
    });
  },
  updateProfile: (patch) => {
    const nextProfile = {
      ...get().profile,
      ...patch,
    };
    persistProfile(nextProfile);
    set({
      profile: nextProfile,
    });
  },
  enterLobby: () => {
    const profile = get().profile;
    persistProfile(profile);
    set({
      activeScreen: 'lobby',
    });
  },
  startMatch: (mode) => {
    const previousEngine = get().engine;
    previousEngine?.destroy();

    const profile = {
      ...get().profile,
      mode: mode ?? get().profile.mode,
    };
    persistProfile(profile);
    const config: StartMatchConfig = {
      nickname: profile.nickname,
      mode: profile.mode,
      preferredRole: profile.preferredRole,
    };

    const engine = new DemoAuthorityEngine(config);
    engine.subscribe((snapshot) => {
      set({
        snapshot,
        activeScreen: snapshot.screen,
        connectionStatus: 'connected',
      });
    });

    engine.start();

    set({
      engine,
      profile,
      snapshot: engine.getSnapshot(),
      activeScreen: 'match',
      seatTags: {},
    });
  },
  confirmRoleReveal: () => {
    get().engine?.confirmRoleReveal();
  },
  submitSpeech: (text) => {
    get().engine?.submitSpeech(text);
  },
  skipSpeech: () => {
    get().engine?.skipSpeech();
  },
  submitVote: (targetSeatId) => {
    get().engine?.submitVote(targetSeatId);
  },
  submitWolfKill: (targetSeatId) => {
    get().engine?.submitWolfKill(targetSeatId);
  },
  submitSeerCheck: (targetSeatId) => {
    get().engine?.submitSeerCheck(targetSeatId);
  },
  submitWitchDecision: (input) => {
    get().engine?.submitWitchDecision(input);
  },
  submitHunterShot: (targetSeatId) => {
    get().engine?.submitHunterShot(targetSeatId);
  },
  returnToLobby: () => {
    get().engine?.destroy();
    set({
      engine: undefined,
      snapshot: undefined,
      activeScreen: 'lobby',
      connectionStatus: 'connected',
      seatTags: {},
    });
  },
  restartMatch: () => {
    get().startMatch(get().profile.mode);
  },
  requestMicCheck: async () => {
    if (!env.enableMicPrecheck) {
      set({
        audioState: {
          ...get().audioState,
          micStatus: 'unsupported',
          lastError: '当前环境未启用麦克风预检测。',
        },
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      set({
        audioState: {
          ...get().audioState,
          micStatus: 'unsupported',
          lastError: '当前浏览器不支持 getUserMedia。',
        },
      });
      return;
    }

    set({
      audioState: {
        ...get().audioState,
        micStatus: 'checking',
        lastError: undefined,
      },
    });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }

      set({
        audioState: {
          ...get().audioState,
          micStatus: 'granted',
          lastError: undefined,
        },
      });
    } catch (error) {
      set({
        audioState: {
          ...get().audioState,
          micStatus: 'denied',
          lastError: error instanceof Error ? error.message : '麦克风权限被拒绝。',
        },
      });
    }
  },
  unlockAudio: async () => {
    try {
      await requestSilentUnlock();
      set({
        audioState: {
          ...get().audioState,
          audioUnlocked: true,
          lastError: undefined,
        },
      });
    } catch (error) {
      set({
        audioState: {
          ...get().audioState,
          audioUnlocked: false,
          lastError: error instanceof Error ? error.message : '音频解锁失败。',
        },
      });
    }
  },
  setSeatTag: (seatId, tag) => {
    set((state) => ({
      seatTags: {
        ...state.seatTags,
        [seatId]: state.seatTags[seatId] === tag ? undefined : tag,
      },
    }));
  },
  simulateReconnect: () => {
    if (!get().engine || get().connectionStatus === 'reconnecting') {
      return;
    }

    set({
      connectionStatus: 'reconnecting',
    });

    window.setTimeout(() => {
      const engine = get().engine;
      if (!engine) {
        return;
      }

      set({
        snapshot: engine.getSnapshot(),
        connectionStatus: 'connected',
      });
    }, 1600);
  },
  toggleDebugRoles: () => {
    set((state) => ({
      debugShowRoles: !state.debugShowRoles,
    }));
  },
}));
