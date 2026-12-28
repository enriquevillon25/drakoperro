import { defaultConfig } from '@tamagui/config/v6';
import { createFont, createTamagui } from '@tamagui/core';
import { naturalCare } from './natural-care';

const nunito = createFont({
  family: 'NunitoSans',
  size: { ...defaultConfig.fonts.body.size, ...naturalCare.type },
  lineHeight: defaultConfig.fonts.body.lineHeight,
  weight: { 4: '400', 6: '600', 7: '700' },
  letterSpacing: defaultConfig.fonts.body.letterSpacing,
  face: {
    400: { normal: 'NunitoSans' },
    600: { normal: 'NunitoSansSemiBold' },
    700: { normal: 'NunitoSansBold' },
  },
});
const light = naturalCare.color.light;

export const tamaguiConfig = createTamagui({
  ...defaultConfig,
  settings: {
    ...defaultConfig.settings,
    onlyAllowShorthands: false,
    shouldAddPrefersColorThemes: false,
    styleCompat: 'react-native',
  },
  fonts: { ...defaultConfig.fonts, body: nunito, heading: nunito },
  tokens: {
    ...defaultConfig.tokens,
    color: { ...defaultConfig.tokens.color, ...light },
    space: { ...defaultConfig.tokens.space, ...naturalCare.space },
    radius: { ...defaultConfig.tokens.radius, ...naturalCare.radius },
  },
  themes: {
    light: {
      ...defaultConfig.themes.light,
      background: light.background,
      color: light.text,
      borderColor: light.border,
      surface: light.surface,
      textMuted: light.textMuted,
      primary: light.primary,
    },
  },
});

type DrakoTamaguiConfig = typeof tamaguiConfig;
declare module '@tamagui/core' {
  interface TamaguiCustomConfig extends DrakoTamaguiConfig {}
}
