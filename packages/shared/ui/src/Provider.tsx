import { TamaguiProvider } from '@tamagui/core';
import type { ReactNode } from 'react';
import { tamaguiConfig } from './tamagui.config';

export function DrakoProvider({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {children}
    </TamaguiProvider>
  );
}
