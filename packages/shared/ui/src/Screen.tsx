import { View } from '@tamagui/core';
import type { ReactNode } from 'react';

export function Screen({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <View
      flex={1}
      backgroundColor="background"
      alignItems="center"
      justifyContent="center"
      padding="screen"
    >
      {children}
    </View>
  );
}
