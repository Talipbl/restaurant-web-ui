import React from 'react';
import WorkspaceShell from '../layout/WorkspaceShell';
import { ThemeProvider } from '../../context/ThemeContext';
import { RestaurantProvider } from '../../context/RestaurantContext';

export interface AppLayoutProps {
  children?: React.ReactNode;
}

export const AppLayoutContent: React.FC<AppLayoutProps> = ({ children }) => (
  <RestaurantProvider>
    <WorkspaceShell>{children}</WorkspaceShell>
  </RestaurantProvider>
);

export const AppLayout: React.FC<AppLayoutProps> = (props) => (
  <ThemeProvider>
    <AppLayoutContent {...props} />
  </ThemeProvider>
);

export default AppLayout;
