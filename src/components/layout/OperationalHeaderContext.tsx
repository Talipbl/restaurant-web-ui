import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface OperationalHeaderInfo {
  title?: string;
  subtitle?: string;
}

export interface OperationalHeaderContextType {
  headerInfo: OperationalHeaderInfo | null;
  setHeaderInfo: (info: OperationalHeaderInfo | null) => void;
}

const OperationalHeaderContext = createContext<OperationalHeaderContextType | undefined>(undefined);

export const OperationalHeaderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [headerInfo, setHeaderInfoState] = useState<OperationalHeaderInfo | null>(null);

  const setHeaderInfo = useCallback((info: OperationalHeaderInfo | null) => {
    setHeaderInfoState((prev) => {
      if (prev?.title === info?.title && prev?.subtitle === info?.subtitle) {
        return prev;
      }
      return info;
    });
  }, []);

  return (
    <OperationalHeaderContext.Provider value={{ headerInfo, setHeaderInfo }}>
      {children}
    </OperationalHeaderContext.Provider>
  );
};

export function useOperationalHeader(): OperationalHeaderContextType {
  const ctx = useContext(OperationalHeaderContext);
  if (!ctx) {
    return {
      headerInfo: null,
      setHeaderInfo: () => {},
    };
  }
  return ctx;
}

export function useSetOperationalHeader(info: OperationalHeaderInfo | null) {
  const { setHeaderInfo } = useOperationalHeader();

  const title = info?.title;
  const subtitle = info?.subtitle;

  useEffect(() => {
    if (title !== undefined || subtitle !== undefined) {
      setHeaderInfo({ title, subtitle });
    }
    return () => {
      setHeaderInfo(null);
    };
  }, [title, subtitle, setHeaderInfo]);
}

