import { PColor } from './gameLogic';

export type PlayerTheme = {
  main: string;
  light: string;
  dark: string;
};

export const THEME: Record<PColor, PlayerTheme> = {
  red: { main: '#E0262B', light: '#FF8A8A', dark: '#8E1015' },
  green: { main: '#12A34A', light: '#6BE394', dark: '#08622B' },
  yellow: { main: '#F8D31C', light: '#FFF58A', dark: '#B79600' },
  blue: { main: '#1E9FF0', light: '#8ED6FF', dark: '#0A5CA8' },
};

export const GOLD = '#FFC21A';
export const RING_RED = '#E5252A';
