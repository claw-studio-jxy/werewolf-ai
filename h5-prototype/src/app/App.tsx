import { useEffect } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useDemoStore } from '../store/useDemoStore';
import { LoginPage } from '../pages/LoginPage';
import { LobbyPage } from '../pages/LobbyPage';
import { MatchPage } from '../pages/MatchPage';
import { RoleRevealPage } from '../pages/RoleRevealPage';
import { GamePage } from '../pages/GamePage';
import { ReviewPage } from '../pages/ReviewPage';

const ROUTE_BY_SCREEN = {
  login: '/login',
  lobby: '/lobby',
  match: '/match',
  roleReveal: '/role-reveal',
  game: '/game',
  review: '/review',
} as const;

export function App() {
  const navigate = useNavigate();
  const activeScreen = useDemoStore((state) => state.activeScreen);
  const boot = useDemoStore((state) => state.boot);

  useEffect(() => {
    boot();
  }, [boot]);

  useEffect(() => {
    navigate(ROUTE_BY_SCREEN[activeScreen], { replace: true });
  }, [activeScreen, navigate]);

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/lobby" element={<LobbyPage />} />
      <Route path="/match" element={<MatchPage />} />
      <Route path="/role-reveal" element={<RoleRevealPage />} />
      <Route path="/game" element={<GamePage />} />
      <Route path="/review" element={<ReviewPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
