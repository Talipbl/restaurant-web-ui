import React from 'react';
import LogisticsHeader from './LogisticsHeader';
import ErrorBoundary from '../common/ErrorBoundary';
import BranchFreezeAlert from '../common/BranchFreezeAlert';
import { useAuthSnapshot } from '../../auth/authService';
import { isHostUser } from '../../auth/hostAuthorization';

export interface LogisticsLayoutProps {
  children?: React.ReactNode;
}

export const LogisticsLayout: React.FC<LogisticsLayoutProps> = ({ children }) => {
  const { user } = useAuthSnapshot();
  const isHost = isHostUser(user);

  return (
    <div className="logistics-shell">
      <LogisticsHeader />
      {!isHost && <BranchFreezeAlert />}
      <main className="logistics-main-content">
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </div>
  );
};

export default LogisticsLayout;
