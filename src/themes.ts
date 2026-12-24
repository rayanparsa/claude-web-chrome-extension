export const TOKENS = [
  'comment', 'keyword', 'string', 'number', 'function', 'type', 'variable', 'meta', 'added', 'removed',
] as const;
export type Token = (typeof TOKENS)[number];
export type Palette = Record<Token | 'bg' | 'fg', string>;

const palette = (bg: string, fg: string, ...c: string[]): Palette =>
  Object.assign({ bg, fg }, Object.fromEntries(TOKENS.map((t, i) => [t, c[i] ?? fg]))) as Palette;

const githubLight = palette('#f6f8fa', '#1f2328', '#59636e', '#cf222e', '#0a3069', '#0550ae', '#8250df', '#953800', '#0550ae', '#59636e', '#116329', '#82071e');
const githubDark = palette('#0d1117', '#e6edf3', '#9198a1', '#ff7b72', '#a5d6ff', '#79c0ff', '#d2a8ff', '#ffa657', '#79c0ff', '#9198a1', '#7ee787', '#ffa198');
const oneLight = palette('#fafafa', '#383a42', '#75767d', '#a626a4', '#3f7f3e', '#986801', '#3565d6', '#a06600', '#c9362b', '#0e74a8', '#3f7f3e', '#c9362b');
const oneDark = palette('#282c34', '#abb2bf', '#8b93a3', '#c678dd', '#98c379', '#d19a66', '#61afef', '#e5c07b', '#e06c75', '#56b6c2', '#98c379', '#e06c75');
const latte = palette('#eff1f5', '#4c4f69', '#6c6f85', '#8839ef', '#2f7a1f', '#c44a06', '#1e66f5', '#a5660f', '#b9304a', '#127277', '#2f7a1f', '#d20f39');
const mocha = palette('#1e1e2e', '#cdd6f4', '#9399b2', '#cba6f7', '#a6e3a1', '#fab387', '#89b4fa', '#f9e2af', '#eba0ac', '#94e2d5', '#a6e3a1', '#f38ba8');
const dracula = palette('#282a36', '#f8f8f2', '#8f9bc4', '#ff79c6', '#f1fa8c', '#bd93f9', '#50fa7b', '#8be9fd', '#ffb86c', '#8be9fd', '#50fa7b', '#ff6e6e');
const nord = palette('#2e3440', '#d8dee9', '#8c99b0', '#81a1c1', '#a3be8c', '#b48ead', '#88c0d0', '#8fbcbb', '#d8dee9', '#d08770', '#a3be8c', '#d97780');

export type CodeThemeId = 'claude' | 'github' | 'one' | 'catppuccin' | 'dracula' | 'nord';

export const CODE_THEMES: Record<CodeThemeId, { label: string; light?: Palette; dark?: Palette }> = {
  claude: { label: "Claude's own colors" },
  github: { label: 'GitHub', light: githubLight, dark: githubDark },
  one: { label: 'One', light: oneLight, dark: oneDark },
  catppuccin: { label: 'Catppuccin', light: latte, dark: mocha },
  dracula: { label: 'Dracula (always dark)', light: dracula, dark: dracula },
  nord: { label: 'Nord (always dark)', light: nord, dark: nord },
};
