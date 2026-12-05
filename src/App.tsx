import React from 'react';
import './lib/i18n/i18n';
import { QueryClientProvider } from '@tanstack/react-query';
import queryClient from './api/queryClient';
import { AbpProvider } from './context/AbpContext';
import { UnsavedChangesProvider } from './context/UnsavedChangesContext';
import { ThemeProvider } from './context/ThemeContext';
import { BranchConnectionProvider } from './context/BranchConnectionContext';
import { AppRouter } from './router';

const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AbpProvider>
        <BranchConnectionProvider>
          <UnsavedChangesProvider>
            <ThemeProvider>
              <AppRouter />
            </ThemeProvider>
          </UnsavedChangesProvider>
        </BranchConnectionProvider>
      </AbpProvider>
    </QueryClientProvider>
  );
};

export default App;
