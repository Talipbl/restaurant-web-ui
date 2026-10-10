import React from 'react';
import OperationalHeader from './OperationalHeader';
import ErrorBoundary from '../common/ErrorBoundary';
import BranchFreezeAlert from '../common/BranchFreezeAlert';
import { useAuthSnapshot } from '../../auth/authService';
import { isHostUser } from '../../auth/hostAuthorization';
import { OperationalHeaderProvider } from './OperationalHeaderContext';

export interface OperationalLayoutProps {
  children?: React.ReactNode;
}

export const OperationalLayout: React.FC<OperationalLayoutProps> = ({ children }) => {
  const { user } = useAuthSnapshot();
  const isHost = isHostUser(user);

  return (
    <OperationalHeaderProvider>
      <div className="operational-shell">
        <OperationalHeader />
        {!isHost && <BranchFreezeAlert />}
        <main className="operational-main-content">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    </OperationalHeaderProvider>
  );
};

export default OperationalLayout;
