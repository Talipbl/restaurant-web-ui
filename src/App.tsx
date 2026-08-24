import React from 'react';
import './lib/i18n/i18n';
import { QueryClientProvider } from '@tanstack/react-query';
import queryClient from './api/queryClient';
import { AuthProvider } from './auth/authService';
import { AbpProvider } from './context/AbpContext';
import { UnsavedChangesProvider } from './context/UnsavedChangesContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppRouter } from './router';

const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AbpProvider>
          <UnsavedChangesProvider>
            <ThemeProvider>
              <AppRouter />
            </ThemeProvider>
          </UnsavedChangesProvider>
        </AbpProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
