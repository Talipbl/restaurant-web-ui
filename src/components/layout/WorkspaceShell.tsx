import React from 'react';
import { useRouterState } from '@tanstack/react-router';
import { getRouteWorkspaceGroup, type WorkspaceGroup } from '../../config/navigation';
import OperationalLayout from './OperationalLayout';
import LogisticsLayout from './LogisticsLayout';
import ManagementLayout from './ManagementLayout';

export interface WorkspaceShellProps {
  children?: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({ children }) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const group: WorkspaceGroup = getRouteWorkspaceGroup(pathname);

  if (group === 'operational') {
    return <OperationalLayout>{children}</OperationalLayout>;
  }

  if (group === 'logistics') {
    return <LogisticsLayout>{children}</LogisticsLayout>;
  }

  return <ManagementLayout>{children}</ManagementLayout>;
};

export default WorkspaceShell;
