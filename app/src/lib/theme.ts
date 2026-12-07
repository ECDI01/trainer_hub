/** Brand colours shared with the website (wordpress-plugin/trainer-hub/assets/app/app.css). */
export const C = {
  hot: '#ff5a1f',
  hotDark: '#e04812',
  hotBg: '#fff0e9',
  side: '#16181d',
  bg: '#f4f5f7',
  card: '#ffffff',
  ink: '#121317',
  mut: '#5b6170',
  line: '#e3e5ea',
  soft: '#f0f1f4',
  good: '#127a3e',
  goodBg: '#e8f6ee',
  warn: '#8a5300',
  warnBg: '#fff4e0',
  bad: '#c4252b',
} as const;

/** Calendar colours by type, the same as the website calendar. */
export const CAL = {
  trainer: '#ff5a1f', // a program a trainer set for the client
  program: '#1d4ed8', // a program the member started themselves
  ai: '#15803d', // AI planner workout
  class: '#facc15', // booked class
} as const;
export const calText = (c: string) => (c === CAL.class ? '#3b2f00' : '#ffffff');

export const F = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;
