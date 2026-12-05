import { useState, useEffect } from 'react';

export type TouchBreakpoint = 'phone' | 'tablet' | 'terminal';

export interface TouchBreakpointInfo {
  breakpoint: TouchBreakpoint;
  isPhone: boolean;
  isTablet: boolean;
  isTerminal: boolean;
  width: number;
}

const getBreakpoint = (width: number): TouchBreakpoint => {
  if (width < 600) return 'phone';
  if (width < 1024) return 'tablet';
  return 'terminal';
};

export function useTouchBreakpoint(): TouchBreakpointInfo {
  const [width, setWidth] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth;
    }
    return 1440; // Default desktop/terminal
  });

  useEffect(() => {
    const handleResize = () => {
      setWidth(window.innerWidth);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const breakpoint = getBreakpoint(width);

  return {
    breakpoint,
    isPhone: breakpoint === 'phone',
    isTablet: breakpoint === 'tablet',
    isTerminal: breakpoint === 'terminal',
    width,
  };
}

export default useTouchBreakpoint;
