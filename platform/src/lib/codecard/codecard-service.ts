import Prism from 'prismjs';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-markdown';

export type CardMode = 'code' | 'prompt';

export type CodeLanguage =
  | 'typescript'
  | 'tsx'
  | 'javascript'
  | 'python'
  | 'go'
  | 'rust'
  | 'java'
  | 'cpp'
  | 'sql'
  | 'bash'
  | 'json'
  | 'yaml'
  | 'html'
  | 'css'
  | 'markdown'
  | 'plaintext';

export type CardThemeId =
  | 'midnight'
  | 'dracula'
  | 'nord'
  | 'monokai'
  | 'tokyo-night'
  | 'catppuccin'
  | 'github-light'
  | 'paper-warm'
  | 'solarized-light';

export type BackgroundPresetId =
  | 'crimson'
  | 'sunset'
  | 'ocean'
  | 'aurora'
  | 'lavender'
  | 'obsidian'
  | 'minimal-light'
  | 'transparent';

export type WindowStyle = 'macos' | 'macos-mono' | 'minimal' | 'none';

export type AspectRatioPreset = 'auto' | '16:9' | '4:3' | '3:4' | '1:1';

export type ExportScale = 1 | 2 | 3;

export interface CodeCardOptions {
  mode: CardMode;
  language: CodeLanguage;
  promptTag: string;
  title: string;
  theme: CardThemeId;
  background: BackgroundPresetId;
  windowStyle: WindowStyle;
  aspectRatio: AspectRatioPreset;
  padding: number;
  contentPadding: number;
  cardWidth: number;
  fontSize: number;
  borderRadius: number;
  canvasBorderRadius: number;
  showLineNumbers: boolean;
  showBackground: boolean;
  showWatermark: boolean;
  watermarkText: string;
  highlightLines: string;
  scale: ExportScale;
}

export interface CodeCardDimensions {
  logicalWidth: number;
  logicalHeight: number;
  exportWidth: number;
  exportHeight: number;
  lineCount: number;
}

export interface TokenPalette {
  plain: string;
  comment: string;
  keyword: string;
  string: string;
  number: string;
  function: string;
  operator: string;
  className: string;
  property: string;
  punctuation: string;
  variable: string;
  tag: string;
  // Prompt-specific semantic tokens
  heading: string;
  placeholder: string;
  placeholderBg: string;
  role: string;
  bold: string;
}

export interface CardThemeMeta {
  id: CardThemeId;
  label: string;
  isDark: boolean;
  windowBg: string;
  headerBg: string;
  borderColor: string;
  titleColor: string;
  lineNumberColor: string;
  badgeBg: string;
  badgeText: string;
  highlightBg: string;
  highlightBar: string;
  watermarkColor: string;
  tokens: TokenPalette;
}

export interface BackgroundPresetMeta {
  id: BackgroundPresetId;
  labelZh: string;
  labelEn: string;
  cssPreview: string;
  isTransparent?: boolean;
  stops: Array<{ offset: number; color: string }>;
  angleDeg: number;
  glows?: Array<{ x: number; y: number; r: number; color: string }>;
  watermarkOnBg: string;
}

export interface LanguageOption {
  id: CodeLanguage;
  label: string;
  prismKey: string | null;
  defaultExt: string;
}

export interface CardTemplate {
  id: string;
  mode: CardMode;
  labelZh: string;
  labelEn: string;
  language: CodeLanguage;
  promptTag: string;
  title: string;
  titleEn?: string;
  content: string;
  contentEn?: string;
  highlightLines?: string;
}

export const CODE_LANGUAGES: LanguageOption[] = [
  { id: 'typescript', label: 'TypeScript', prismKey: 'typescript', defaultExt: 'ts' },
  { id: 'tsx', label: 'TSX / React', prismKey: 'tsx', defaultExt: 'tsx' },
  { id: 'javascript', label: 'JavaScript', prismKey: 'javascript', defaultExt: 'js' },
  { id: 'python', label: 'Python', prismKey: 'python', defaultExt: 'py' },
  { id: 'go', label: 'Go', prismKey: 'go', defaultExt: 'go' },
  { id: 'rust', label: 'Rust', prismKey: 'rust', defaultExt: 'rs' },
  { id: 'java', label: 'Java', prismKey: 'java', defaultExt: 'java' },
  { id: 'cpp', label: 'C / C++', prismKey: 'cpp', defaultExt: 'cpp' },
  { id: 'sql', label: 'SQL', prismKey: 'sql', defaultExt: 'sql' },
  { id: 'bash', label: 'Bash / Shell', prismKey: 'bash', defaultExt: 'sh' },
  { id: 'json', label: 'JSON', prismKey: 'json', defaultExt: 'json' },
  { id: 'yaml', label: 'YAML', prismKey: 'yaml', defaultExt: 'yml' },
  { id: 'html', label: 'HTML / XML', prismKey: 'markup', defaultExt: 'html' },
  { id: 'css', label: 'CSS', prismKey: 'css', defaultExt: 'css' },
  { id: 'markdown', label: 'Markdown', prismKey: 'markdown', defaultExt: 'md' },
  { id: 'plaintext', label: 'Plain Text', prismKey: null, defaultExt: 'txt' },
];

export const CARD_THEMES: CardThemeMeta[] = [
  {
    id: 'midnight',
    label: 'Midnight',
    isDark: true,
    windowBg: 'rgba(18, 19, 24, 0.94)',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    titleColor: 'rgba(255, 255, 255, 0.62)',
    lineNumberColor: 'rgba(255, 255, 255, 0.28)',
    badgeBg: 'rgba(255, 255, 255, 0.08)',
    badgeText: 'rgba(255, 255, 255, 0.72)',
    highlightBg: 'rgba(56, 189, 248, 0.14)',
    highlightBar: '#38bdf8',
    watermarkColor: 'rgba(255, 255, 255, 0.45)',
    tokens: {
      plain: '#e6edf3',
      comment: '#7d8590',
      keyword: '#ff7b72',
      string: '#a5d6ff',
      number: '#79c0ff',
      function: '#d2a8ff',
      operator: '#ff7b72',
      className: '#ffa657',
      property: '#79c0ff',
      punctuation: '#8b949e',
      variable: '#ffa657',
      tag: '#7ee787',
      heading: '#ff8a80',
      placeholder: '#ffd580',
      placeholderBg: 'rgba(255, 213, 128, 0.16)',
      role: '#7ee787',
      bold: '#ffffff',
    },
  },
  {
    id: 'dracula',
    label: 'Dracula',
    isDark: true,
    windowBg: 'rgba(30, 31, 41, 0.95)',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(189, 147, 249, 0.22)',
    titleColor: 'rgba(248, 248, 242, 0.65)',
    lineNumberColor: 'rgba(98, 114, 164, 0.75)',
    badgeBg: 'rgba(189, 147, 249, 0.16)',
    badgeText: '#d7b8ff',
    highlightBg: 'rgba(189, 147, 249, 0.15)',
    highlightBar: '#bd93f9',
    watermarkColor: 'rgba(248, 248, 242, 0.45)',
    tokens: {
      plain: '#f8f8f2',
      comment: '#6272a4',
      keyword: '#ff79c6',
      string: '#f1fa8c',
      number: '#bd93f9',
      function: '#50fa7b',
      operator: '#ff79c6',
      className: '#8be9fd',
      property: '#8be9fd',
      punctuation: '#b6b8d6',
      variable: '#ffb86c',
      tag: '#ff79c6',
      heading: '#ff79c6',
      placeholder: '#f1fa8c',
      placeholderBg: 'rgba(241, 250, 140, 0.14)',
      role: '#50fa7b',
      bold: '#ffffff',
    },
  },
  {
    id: 'nord',
    label: 'Nord',
    isDark: true,
    windowBg: 'rgba(36, 41, 51, 0.95)',
    headerBg: 'rgba(255, 255, 255, 0.025)',
    borderColor: 'rgba(136, 192, 208, 0.2)',
    titleColor: 'rgba(216, 222, 233, 0.68)',
    lineNumberColor: 'rgba(129, 161, 193, 0.42)',
    badgeBg: 'rgba(136, 192, 208, 0.14)',
    badgeText: '#88c0d0',
    highlightBg: 'rgba(136, 192, 208, 0.14)',
    highlightBar: '#88c0d0',
    watermarkColor: 'rgba(216, 222, 233, 0.45)',
    tokens: {
      plain: '#eceff4',
      comment: '#6d7a94',
      keyword: '#81a1c1',
      string: '#a3be8c',
      number: '#b48ead',
      function: '#88c0d0',
      operator: '#81a1c1',
      className: '#8fbcbb',
      property: '#88c0d0',
      punctuation: '#9aa5ba',
      variable: '#d08770',
      tag: '#81a1c1',
      heading: '#88c0d0',
      placeholder: '#ebcb8b',
      placeholderBg: 'rgba(235, 203, 139, 0.16)',
      role: '#a3be8c',
      bold: '#ffffff',
    },
  },
  {
    id: 'monokai',
    label: 'Monokai',
    isDark: true,
    windowBg: 'rgba(34, 35, 30, 0.95)',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    titleColor: 'rgba(248, 248, 242, 0.62)',
    lineNumberColor: 'rgba(144, 144, 138, 0.55)',
    badgeBg: 'rgba(166, 226, 46, 0.14)',
    badgeText: '#a6e22e',
    highlightBg: 'rgba(102, 217, 239, 0.14)',
    highlightBar: '#66d9ef',
    watermarkColor: 'rgba(248, 248, 242, 0.45)',
    tokens: {
      plain: '#f8f8f2',
      comment: '#88846f',
      keyword: '#f92672',
      string: '#e6db74',
      number: '#ae81ff',
      function: '#a6e22e',
      operator: '#f92672',
      className: '#66d9ef',
      property: '#66d9ef',
      punctuation: '#b5b5ab',
      variable: '#fd971f',
      tag: '#f92672',
      heading: '#f92672',
      placeholder: '#e6db74',
      placeholderBg: 'rgba(230, 219, 116, 0.16)',
      role: '#a6e22e',
      bold: '#ffffff',
    },
  },
  {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    isDark: true,
    windowBg: 'rgba(26, 27, 38, 0.96)',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(122, 162, 247, 0.22)',
    titleColor: 'rgba(192, 202, 245, 0.68)',
    lineNumberColor: 'rgba(86, 95, 137, 0.78)',
    badgeBg: 'rgba(122, 162, 247, 0.15)',
    badgeText: '#7aa2f7',
    highlightBg: 'rgba(122, 162, 247, 0.15)',
    highlightBar: '#7aa2f7',
    watermarkColor: 'rgba(192, 202, 245, 0.45)',
    tokens: {
      plain: '#c0caf5',
      comment: '#565f89',
      keyword: '#bb9af7',
      string: '#9ece6a',
      number: '#ff9e64',
      function: '#7aa2f7',
      operator: '#89ddff',
      className: '#2ac3de',
      property: '#73daca',
      punctuation: '#89ddff',
      variable: '#e0af68',
      tag: '#f7768e',
      heading: '#7aa2f7',
      placeholder: '#e0af68',
      placeholderBg: 'rgba(224, 175, 104, 0.16)',
      role: '#9ece6a',
      bold: '#ffffff',
    },
  },
  {
    id: 'catppuccin',
    label: 'Catppuccin',
    isDark: true,
    windowBg: 'rgba(30, 30, 46, 0.96)',
    headerBg: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(203, 166, 247, 0.22)',
    titleColor: 'rgba(205, 214, 244, 0.68)',
    lineNumberColor: 'rgba(108, 112, 134, 0.78)',
    badgeBg: 'rgba(203, 166, 247, 0.16)',
    badgeText: '#cba6f7',
    highlightBg: 'rgba(137, 180, 250, 0.15)',
    highlightBar: '#89b4fa',
    watermarkColor: 'rgba(205, 214, 244, 0.45)',
    tokens: {
      plain: '#cdd6f4',
      comment: '#6c7086',
      keyword: '#cba6f7',
      string: '#a6e3a1',
      number: '#fab387',
      function: '#89b4fa',
      operator: '#89dceb',
      className: '#f9e2af',
      property: '#94e2d5',
      punctuation: '#9399b2',
      variable: '#f38ba8',
      tag: '#f38ba8',
      heading: '#cba6f7',
      placeholder: '#f9e2af',
      placeholderBg: 'rgba(249, 226, 175, 0.16)',
      role: '#a6e3a1',
      bold: '#ffffff',
    },
  },
  {
    id: 'github-light',
    label: 'GitHub Light',
    isDark: false,
    windowBg: 'rgba(255, 255, 255, 0.96)',
    headerBg: 'rgba(24, 24, 27, 0.025)',
    borderColor: 'rgba(24, 24, 27, 0.1)',
    titleColor: '#52525b',
    lineNumberColor: '#a1a1aa',
    badgeBg: 'rgba(24, 24, 27, 0.06)',
    badgeText: '#3f3f46',
    highlightBg: 'rgba(59, 130, 246, 0.1)',
    highlightBar: '#3b82f6',
    watermarkColor: 'rgba(24, 24, 27, 0.4)',
    tokens: {
      plain: '#24292f',
      comment: '#6e7781',
      keyword: '#cf222e',
      string: '#0a3069',
      number: '#0550ae',
      function: '#8250df',
      operator: '#cf222e',
      className: '#953800',
      property: '#0550ae',
      punctuation: '#57606a',
      variable: '#953800',
      tag: '#116329',
      heading: '#cf222e',
      placeholder: '#9a3412',
      placeholderBg: 'rgba(251, 146, 60, 0.18)',
      role: '#0f766e',
      bold: '#111827',
    },
  },
  {
    id: 'paper-warm',
    label: 'Warm Paper',
    isDark: false,
    windowBg: 'rgba(253, 251, 247, 0.97)',
    headerBg: 'rgba(120, 100, 75, 0.04)',
    borderColor: 'rgba(120, 100, 75, 0.15)',
    titleColor: '#6b5e50',
    lineNumberColor: '#b0a292',
    badgeBg: 'rgba(229, 33, 41, 0.09)',
    badgeText: '#b91c1c',
    highlightBg: 'rgba(59, 130, 246, 0.1)',
    highlightBar: '#3b82f6',
    watermarkColor: 'rgba(68, 57, 45, 0.45)',
    tokens: {
      plain: '#2e261f',
      comment: '#8b7d6e',
      keyword: '#c81e3a',
      string: '#2c6e49',
      number: '#9a3412',
      function: '#6d28d9',
      operator: '#c81e3a',
      className: '#b45309',
      property: '#1d4ed8',
      punctuation: '#7a6c5d',
      variable: '#b45309',
      tag: '#2c6e49',
      heading: '#c81e3a',
      placeholder: '#9a3412',
      placeholderBg: 'rgba(234, 88, 12, 0.14)',
      role: '#0f766e',
      bold: '#1c1510',
    },
  },
  {
    id: 'solarized-light',
    label: 'Solarized',
    isDark: false,
    windowBg: 'rgba(253, 246, 227, 0.97)',
    headerBg: 'rgba(147, 161, 161, 0.08)',
    borderColor: 'rgba(147, 161, 161, 0.3)',
    titleColor: '#657b83',
    lineNumberColor: '#93a1a1',
    badgeBg: 'rgba(38, 139, 210, 0.12)',
    badgeText: '#268bd2',
    highlightBg: 'rgba(38, 139, 210, 0.11)',
    highlightBar: '#268bd2',
    watermarkColor: 'rgba(101, 123, 131, 0.5)',
    tokens: {
      plain: '#586e75',
      comment: '#93a1a1',
      keyword: '#859900',
      string: '#2aa198',
      number: '#d33682',
      function: '#268bd2',
      operator: '#859900',
      className: '#b58900',
      property: '#268bd2',
      punctuation: '#657b83',
      variable: '#cb4b16',
      tag: '#268bd2',
      heading: '#cb4b16',
      placeholder: '#b58900',
      placeholderBg: 'rgba(181, 137, 0, 0.15)',
      role: '#2aa198',
      bold: '#073642',
    },
  },
];

export const BACKGROUND_PRESETS: BackgroundPresetMeta[] = [
  {
    id: 'crimson',
    labelZh: '珊瑚绯红',
    labelEn: 'Coral',
    cssPreview: 'linear-gradient(135deg, #fda4af 0%, #f43f5e 48%, #881337 100%)',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#fb7185' },
      { offset: 0.48, color: '#e11d48' },
      { offset: 1, color: '#881337' },
    ],
    glows: [
      { x: 0.16, y: 0.16, r: 0.58, color: 'rgba(253, 186, 116, 0.36)' },
      { x: 0.86, y: 0.84, r: 0.52, color: 'rgba(192, 132, 252, 0.24)' },
    ],
    watermarkOnBg: 'rgba(255, 255, 255, 0.74)',
  },
  {
    id: 'sunset',
    labelZh: '落日霞光',
    labelEn: 'Sunset',
    cssPreview: 'linear-gradient(135deg, #fdba74 0%, #f43f5e 50%, #6366f1 100%)',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#fb923c' },
      { offset: 0.5, color: '#ec4899' },
      { offset: 1, color: '#6366f1' },
    ],
    glows: [
      { x: 0.18, y: 0.18, r: 0.55, color: 'rgba(254, 240, 138, 0.32)' },
      { x: 0.84, y: 0.82, r: 0.55, color: 'rgba(56, 189, 248, 0.22)' },
    ],
    watermarkOnBg: 'rgba(255, 255, 255, 0.78)',
  },
  {
    id: 'ocean',
    labelZh: '深海极光',
    labelEn: 'Ocean',
    cssPreview: 'linear-gradient(135deg, #38bdf8 0%, #3b82f6 48%, #312e81 100%)',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#38bdf8' },
      { offset: 0.5, color: '#2563eb' },
      { offset: 1, color: '#1e1b4b' },
    ],
    glows: [
      { x: 0.15, y: 0.2, r: 0.5, color: 'rgba(165, 243, 252, 0.32)' },
      { x: 0.85, y: 0.85, r: 0.55, color: 'rgba(129, 140, 248, 0.28)' },
    ],
    watermarkOnBg: 'rgba(255, 255, 255, 0.74)',
  },
  {
    id: 'aurora',
    labelZh: '翡翠极光',
    labelEn: 'Aurora',
    cssPreview: 'linear-gradient(135deg, #5eead4 0%, #0d9488 50%, #1e3a8a 100%)',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#2dd4bf' },
      { offset: 0.5, color: '#0d9488' },
      { offset: 1, color: '#1e3a8a' },
    ],
    glows: [
      { x: 0.2, y: 0.18, r: 0.52, color: 'rgba(167, 243, 208, 0.34)' },
      { x: 0.84, y: 0.82, r: 0.52, color: 'rgba(56, 189, 248, 0.24)' },
    ],
    watermarkOnBg: 'rgba(255, 255, 255, 0.74)',
  },
  {
    id: 'lavender',
    labelZh: '奶油紫雾',
    labelEn: 'Candy',
    cssPreview: 'linear-gradient(135deg, #fbcfe8 0%, #c4b5fd 50%, #93c5fd 100%)',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#f9a8d4' },
      { offset: 0.5, color: '#a78bfa' },
      { offset: 1, color: '#93c5fd' },
    ],
    glows: [
      { x: 0.18, y: 0.18, r: 0.55, color: 'rgba(255, 241, 242, 0.42)' },
      { x: 0.82, y: 0.82, r: 0.5, color: 'rgba(224, 242, 254, 0.32)' },
    ],
    watermarkOnBg: 'rgba(30, 27, 75, 0.55)',
  },
  {
    id: 'obsidian',
    labelZh: '纯黑背景',
    labelEn: 'Pure Black',
    cssPreview: '#000000',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#000000' },
      { offset: 1, color: '#000000' },
    ],
    watermarkOnBg: 'rgba(255, 255, 255, 0.5)',
  },
  {
    id: 'minimal-light',
    labelZh: '纯白背景',
    labelEn: 'Pure White',
    cssPreview: '#ffffff',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#ffffff' },
      { offset: 1, color: '#ffffff' },
    ],
    watermarkOnBg: 'rgba(39, 39, 42, 0.45)',
  },
  {
    id: 'transparent',
    labelZh: '透明背景',
    labelEn: 'Transparent',
    cssPreview:
      'repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%) 50% / 10px 10px',
    isTransparent: true,
    angleDeg: 135,
    stops: [],
    watermarkOnBg: 'rgba(113, 113, 122, 0.6)',
  },
];

export const CARD_TEMPLATES: CardTemplate[] = [
  {
    id: 'ts-debounce',
    mode: 'code',
    labelZh: 'TypeScript Hook',
    labelEn: 'TypeScript Hook',
    language: 'typescript',
    promptTag: 'TypeScript',
    title: 'useLocalRender.ts',
    content: `import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delay = 120): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}`,
  },
  {
    id: 'python-ai',
    mode: 'code',
    labelZh: 'Python 异步',
    labelEn: 'Python Async',
    language: 'python',
    promptTag: 'Python',
    title: 'stream_chat.py',
    content: `import asyncio
from typing import AsyncIterator

async def stream_tokens(prompt: str) -> AsyncIterator[str]:
    """Stream model output locally with zero blocking."""
    for chunk in prompt.split():
        await asyncio.sleep(0.05)
        yield f"{chunk} "

# Run: asyncio.run(main())`,
  },
  {
    id: 'sql-analytics',
    mode: 'code',
    labelZh: 'SQL 查询',
    labelEn: 'SQL Query',
    language: 'sql',
    promptTag: 'SQL',
    title: 'daily_active.sql',
    content: `SELECT
  DATE_TRUNC('day', created_at) AS day,
  COUNT(DISTINCT user_id) AS dau,
  COUNT(*) AS total_events
FROM tool_usage_logs
WHERE created_at >= NOW() - INTERVAL '7 days'
GROUP BY 1
ORDER BY 1 DESC;`,
  },
  {
    id: 'prompt-xhs',
    mode: 'prompt',
    labelZh: '小红书爆款提示词',
    labelEn: 'Social Thread Prompt',
    language: 'markdown',
    promptTag: 'System Prompt',
    title: 'xiaohongshu-copywriter.prompt',
    titleEn: 'social-thread-writer.prompt',
    content: `# 角色：高转化技术干货博主
任务：将以下技术主题改写为适合小红书发布的高赞图文笔记。

输入主题：{{topic}}
目标读者：[开发者 / 独立创作者 / AI 效率玩家]

输出要求：
- 标题：给出 3 个带情绪价值与数字对比的吸睛标题
- 正文：分 3 个核心痛点 + 解决方案，每段不超过 3 行
- 结尾：补充 1 句自然引导收藏与评论的互动话术`,
    contentEn: `# Role: Technical Growth Writer
Goal: Turn the following topic into a high-engagement X / social thread.

Input Topic: {{topic}}
Audience: [Developers / Indie Makers / AI Builders]

Output Requirements:
- Hook: Write **3 scroll-stopping hooks** backed by concrete numbers
- Body: Break down 3 core pain points + actionable fixes (max 3 lines each)
- CTA: End with 1 natural prompt encouraging bookmarks and replies`,
  },
  {
    id: 'prompt-codereview',
    mode: 'prompt',
    labelZh: '代码审查 Prompt',
    labelEn: 'Code Review Prompt',
    language: 'markdown',
    promptTag: 'Claude / GPT',
    title: 'senior-code-review.prompt',
    content: `# 角色：资深全栈架构师
目标：审查 <diff> 中的代码改动，重点排查逻辑缺陷、边界条件与可维护性问题。

约束：
- 优先指出真实 Bug、竞态条件与安全隐患，忽略无关代码风格细节
- 每条问题请注明精确行号，并给出可直接替换的精简修复方案
- 输出格式：**严重程度** -> **根因分析** -> **建议修改**`,
    contentEn: `Role: Principal Staff Software Engineer
Goal: Review <diff> for correctness, edge cases, and maintainability.

Constraints:
- Prioritize real bugs, race conditions, and security issues over style nitpicks
- Cite exact line numbers and provide a concise patch for each finding
- Output format: **Severity** -> **Root Cause** -> **Suggested Fix**`,
  },
];

export const DEFAULT_CODECARD_OPTIONS: CodeCardOptions = {
  mode: 'code',
  language: 'typescript',
  promptTag: 'System Prompt',
  title: 'useLocalRender.ts',
  theme: 'midnight',
  background: 'crimson',
  windowStyle: 'macos',
  aspectRatio: 'auto',
  padding: 48,
  contentPadding: 24,
  cardWidth: 680,
  fontSize: 14,
  borderRadius: 16,
  canvasBorderRadius: 16,
  showLineNumbers: true,
  showBackground: true,
  showWatermark: true,
  watermarkText: 'ichenghub.cn',
  highlightLines: '',
  scale: 2,
};

export const INITIAL_CODECARD_CONTENT = CARD_TEMPLATES[0].content;

export function getThemeMeta(id: CardThemeId): CardThemeMeta {
  return CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0];
}

export function getBackgroundMeta(id: BackgroundPresetId): BackgroundPresetMeta {
  return BACKGROUND_PRESETS.find((b) => b.id === id) ?? BACKGROUND_PRESETS[0];
}

export function getLanguageMeta(id: CodeLanguage): LanguageOption {
  return CODE_LANGUAGES.find((l) => l.id === id) ?? CODE_LANGUAGES[0];
}

export type LineMarkKind = 'focus' | 'add' | 'remove';

/**
 * Parse line highlight specs such as "2, 5-7, +8, -3-4":
 * - plain numbers/ranges => 'focus' (theme accent blue/cyan)
 * - prefixed with '+'    => 'add' (diff green)
 * - prefixed with '-'    => 'remove' (diff red)
 */
export function parseHighlightLines(spec: string): Map<number, LineMarkKind> {
  const result = new Map<number, LineMarkKind>();
  if (!spec.trim()) return result;

  const parts = spec.split(/[,，\s]+/);
  for (const rawPart of parts) {
    if (!rawPart) continue;
    let kind: LineMarkKind = 'focus';
    let part = rawPart;
    if (part.startsWith('+')) {
      kind = 'add';
      part = part.slice(1);
    } else if (part.startsWith('-')) {
      kind = 'remove';
      part = part.slice(1);
    }

    const rangeMatch = /^(\d+)-(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Math.max(1, Number(rangeMatch[1]));
      const end = Math.min(500, Number(rangeMatch[2]));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let i = lo; i <= hi; i += 1) {
        result.set(i, kind);
      }
    } else if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n >= 1 && n <= 500) result.set(n, kind);
    }
  }
  return result;
}

function getLineMarkColors(
  kind: LineMarkKind,
  theme: CardThemeMeta
): { bg: string; bar: string } {
  if (kind === 'add') {
    return theme.isDark
      ? { bg: 'rgba(34, 197, 94, 0.15)', bar: '#4ade80' }
      : { bg: 'rgba(34, 197, 94, 0.12)', bar: '#16a34a' };
  }
  if (kind === 'remove') {
    return theme.isDark
      ? { bg: 'rgba(244, 63, 94, 0.16)', bar: '#fb7185' }
      : { bg: 'rgba(244, 63, 94, 0.11)', bar: '#e11d48' };
  }
  return { bg: theme.highlightBg, bar: theme.highlightBar };
}

interface StyledSpan {
  text: string;
  color: string;
  bold?: boolean;
  italic?: boolean;
  bgColor?: string;
}

function mapPrismTypeToColor(type: string, palette: TokenPalette): {
  color: string;
  italic?: boolean;
  bold?: boolean;
} {
  switch (type) {
    case 'comment':
    case 'prolog':
    case 'doctype':
    case 'cdata':
      return { color: palette.comment, italic: true };
    case 'keyword':
    case 'atrule':
    case 'important':
    case 'selector':
    case 'deleted':
      return { color: palette.keyword };
    case 'string':
    case 'char':
    case 'attr-value':
    case 'regex':
    case 'inserted':
      return { color: palette.string };
    case 'number':
    case 'boolean':
    case 'constant':
    case 'symbol':
      return { color: palette.number };
    case 'function':
    case 'function-variable':
    case 'method':
      return { color: palette.function };
    case 'operator':
    case 'entity':
    case 'url':
      return { color: palette.operator };
    case 'class-name':
    case 'builtin':
    case 'maybe-class-name':
    case 'namespace':
      return { color: palette.className };
    case 'property':
    case 'attr-name':
    case 'key':
      return { color: palette.property };
    case 'punctuation':
      return { color: palette.punctuation };
    case 'variable':
    case 'parameter':
      return { color: palette.variable };
    case 'tag':
      return { color: palette.tag };
    case 'title':
      return { color: palette.heading, bold: true };
    case 'bold':
      return { color: palette.bold, bold: true };
    default:
      return { color: palette.plain };
  }
}

function flattenPrismTokens(
  tokens: Array<string | Prism.Token>,
  palette: TokenPalette,
  inheritedType?: string
): Array<{ text: string; color: string; bold?: boolean; italic?: boolean }> {
  const out: Array<{ text: string; color: string; bold?: boolean; italic?: boolean }> = [];

  for (const token of tokens) {
    if (typeof token === 'string') {
      const style = inheritedType
        ? mapPrismTypeToColor(inheritedType, palette)
        : { color: palette.plain };
      out.push({ text: token, ...style });
    } else {
      const effectiveType = token.type || inheritedType;
      if (typeof token.content === 'string') {
        const style = mapPrismTypeToColor(effectiveType || '', palette);
        out.push({ text: token.content, ...style });
      } else if (Array.isArray(token.content)) {
        out.push(...flattenPrismTokens(token.content, palette, effectiveType));
      } else {
        out.push(...flattenPrismTokens([token.content], palette, effectiveType));
      }
    }
  }
  return out;
}

function tokenizeCodeLines(
  code: string,
  language: CodeLanguage,
  palette: TokenPalette
): StyledSpan[][] {
  const normalized = code.replace(/\r\n/g, '\n');
  const langMeta = getLanguageMeta(language);
  const grammar = langMeta.prismKey ? Prism.languages[langMeta.prismKey] : null;

  if (!grammar) {
    return normalized.split('\n').map((line) => [{ text: line, color: palette.plain }]);
  }

  const rawTokens = Prism.tokenize(normalized, grammar);
  const flat = flattenPrismTokens(rawTokens, palette);

  const lines: StyledSpan[][] = [[]];
  for (const span of flat) {
    const parts = span.text.split('\n');
    for (let i = 0; i < parts.length; i += 1) {
      if (i > 0) lines.push([]);
      if (parts[i].length > 0) {
        lines[lines.length - 1].push({
          text: parts[i],
          color: span.color,
          bold: span.bold,
          italic: span.italic,
        });
      }
    }
  }
  return lines;
}

/**
 * Semantic tokenizer for AI Prompts: highlights headings, role prefixes,
 * template variables {{var}} / [placeholder] / <tag>, **bold**, and `inline code`.
 */
function tokenizePromptLines(text: string, palette: TokenPalette): StyledSpan[][] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const inlineRegex = /(\{\{[^}]+\}\}|\[[^\]\n]{1,32}\]|<[a-zA-Z0-9_-]{1,24}>|\*\*[^*\n]+\*\*|`[^`\n]+`)/g;
  const rolePrefixRegex = /^(\s*(?:System|User|Assistant|Role|Goal|Task|Context|Constraints|Output|Output Requirements|Format|Input Topic|Audience|角色|任务|目标|背景|约束|输入主题|目标读者|输出要求|要求|示例)\s*[:：])(.*)$/i;

  return lines.map((line) => {
    if (!line) return [];

    // Heading line
    if (/^\s*#{1,3}\s+/.test(line)) {
      return [{ text: line, color: palette.heading, bold: true }];
    }

    const spans: StyledSpan[] = [];
    let rest = line;

    // Role / section prefix
    const roleMatch = rolePrefixRegex.exec(line);
    if (roleMatch) {
      spans.push({ text: roleMatch[1], color: palette.role, bold: true });
      rest = roleMatch[2];
    } else {
      // List bullet prefix
      const bulletMatch = /^(\s*(?:[-*•]|\d+\.)\s+)(.*)$/.exec(line);
      if (bulletMatch) {
        spans.push({ text: bulletMatch[1], color: palette.keyword, bold: true });
        rest = bulletMatch[2];
      }
    }

    // Inline tokens
    let lastIdx = 0;
    inlineRegex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = inlineRegex.exec(rest)) !== null) {
      if (match.index > lastIdx) {
        spans.push({ text: rest.slice(lastIdx, match.index), color: palette.plain });
      }
      const token = match[0];
      if (token.startsWith('**') && token.endsWith('**')) {
        spans.push({
          text: token.slice(2, -2),
          color: palette.bold,
          bold: true,
        });
      } else if (token.startsWith('`') && token.endsWith('`')) {
        spans.push({
          text: token,
          color: palette.function,
          bgColor: palette.placeholderBg,
        });
      } else {
        spans.push({
          text: token,
          color: palette.placeholder,
          bold: true,
          bgColor: palette.placeholderBg,
        });
      }
      lastIdx = match.index + token.length;
    }

    if (lastIdx < rest.length) {
      spans.push({ text: rest.slice(lastIdx), color: palette.plain });
    }

    return spans;
  });
}

interface WrappedVisualLine {
  sourceLineNumber: number;
  isFirstWrap: boolean;
  markKind: LineMarkKind | null;
  spans: StyledSpan[];
}

interface ComputedLayout {
  canvasWidth: number;
  canvasHeight: number;
  cardX: number;
  cardY: number;
  cardWidth: number;
  cardHeight: number;
  headerHeight: number;
  bodyPadX: number;
  bodyPadTop: number;
  bodyPadBottom: number;
  lineHeight: number;
  gutterWidth: number;
  fontFamily: string;
  visualLines: WrappedVisualLine[];
  sourceLineCount: number;
}

const CODE_FONT_FAMILY =
  '"JetBrains Mono", "Fira Code", "SF Mono", Menlo, Monaco, Consolas, "PingFang SC", "Microsoft YaHei", monospace';
const PROMPT_FONT_FAMILY =
  '"Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

function buildCanvasFont(
  fontSize: number,
  fontFamily: string,
  bold?: boolean,
  italic?: boolean
): string {
  const style = italic ? 'italic ' : '';
  const weight = bold ? '600 ' : '400 ';
  return `${style}${weight}${fontSize}px ${fontFamily}`;
}

function wrapStyledLines(
  ctx: CanvasRenderingContext2D,
  sourceLines: StyledSpan[][],
  maxTextWidth: number,
  fontSize: number,
  fontFamily: string,
  highlightedMap: Map<number, LineMarkKind>
): WrappedVisualLine[] {
  const visualLines: WrappedVisualLine[] = [];

  for (let lineIdx = 0; lineIdx < sourceLines.length; lineIdx += 1) {
    const sourceLineNumber = lineIdx + 1;
    const markKind = highlightedMap.get(sourceLineNumber) ?? null;
    const spans = sourceLines[lineIdx];

    if (spans.length === 0) {
      visualLines.push({
        sourceLineNumber,
        isFirstWrap: true,
        markKind,
        spans: [],
      });
      continue;
    }

    let currentLineSpans: StyledSpan[] = [];
    let currentWidth = 0;
    let isFirstWrap = true;

    const flushLine = () => {
      visualLines.push({
        sourceLineNumber,
        isFirstWrap,
        markKind,
        spans: currentLineSpans,
      });
      currentLineSpans = [];
      currentWidth = 0;
      isFirstWrap = false;
    };

    for (const span of spans) {
      ctx.font = buildCanvasFont(fontSize, fontFamily, span.bold, span.italic);
      // Replace tabs with 2 spaces for consistent visual width
      const expanded = span.text.replace(/\t/g, '  ');
      const fullWidth = ctx.measureText(expanded).width;

      if (currentWidth + fullWidth <= maxTextWidth) {
        currentLineSpans.push({ ...span, text: expanded });
        currentWidth += fullWidth;
        continue;
      }

      // Character-by-character wrapping (handles CJK & long identifiers safely)
      let buffer = '';
      for (const ch of expanded) {
        const chWidth = ctx.measureText(ch).width;
        if (currentWidth + chWidth > maxTextWidth && (buffer.length > 0 || currentLineSpans.length > 0)) {
          if (buffer.length > 0) {
            currentLineSpans.push({ ...span, text: buffer });
            buffer = '';
          }
          flushLine();
        }
        buffer += ch;
        currentWidth += chWidth;
      }
      if (buffer.length > 0) {
        currentLineSpans.push({ ...span, text: buffer });
      }
    }

    if (currentLineSpans.length > 0 || isFirstWrap) {
      visualLines.push({
        sourceLineNumber,
        isFirstWrap,
        markKind,
        spans: currentLineSpans,
      });
    }
  }

  return visualLines;
}

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  return canvas.getContext('2d');
}

function computeLayout(
  ctx: CanvasRenderingContext2D,
  content: string,
  options: CodeCardOptions
): ComputedLayout {
  const theme = getThemeMeta(options.theme);
  const fontFamily = options.mode === 'prompt' ? PROMPT_FONT_FAMILY : CODE_FONT_FAMILY;
  const lineHeight = Math.round(options.fontSize * (options.mode === 'prompt' ? 1.78 : 1.65));

  const sourceLines =
    options.mode === 'prompt'
      ? tokenizePromptLines(content, theme.tokens)
      : tokenizeCodeLines(content, options.language, theme.tokens);

  const sourceLineCount = Math.max(1, sourceLines.length);
  const showNumbers = options.showLineNumbers && options.mode === 'code';
  const digits = String(sourceLineCount).length;
  const gutterWidth = showNumbers ? Math.max(28, digits * (options.fontSize * 0.65) + 18) : 0;

  const headerHeight = options.windowStyle === 'none' ? 0 : 44;
  const bodyPadX = Math.max(8, Math.min(48, options.contentPadding));
  const bodyPadTop =
    options.windowStyle === 'none'
      ? bodyPadX
      : Math.max(8, Math.round(bodyPadX * 0.72));
  const bodyPadBottom = bodyPadX;

  const cardWidth = Math.max(360, Math.min(1040, options.cardWidth));
  const maxTextWidth = Math.max(160, cardWidth - bodyPadX * 2 - gutterWidth);

  const highlightedSet = parseHighlightLines(options.highlightLines);
  const visualLines = wrapStyledLines(
    ctx,
    sourceLines,
    maxTextWidth,
    options.fontSize,
    fontFamily,
    highlightedSet
  );

  const contentHeight = Math.max(1, visualLines.length) * lineHeight;
  let finalCardWidth = cardWidth;
  let finalCardHeight = headerHeight + bodyPadTop + contentHeight + bodyPadBottom;

  const isTransparentCanvas =
    !options.showBackground || Boolean(getBackgroundMeta(options.background).isTransparent);
  const effectivePadding = options.showBackground ? options.padding : 0;
  // 当底部留白充足（>=28px）时，水印直接排布在底部留白内，开关水印不引起画布高度跳动
  const watermarkAllowance =
    options.showWatermark &&
    options.watermarkText.trim() &&
    !isTransparentCanvas &&
    effectivePadding < 28
      ? 24 - Math.min(24, effectivePadding)
      : 0;

  const ratioMap: Record<Exclude<AspectRatioPreset, 'auto'>, number> = {
    '16:9': 16 / 9,
    '4:3': 4 / 3,
    '3:4': 3 / 4,
    '1:1': 1,
  };

  let canvasWidth: number;
  let canvasHeight: number;

  if (isTransparentCanvas) {
    // 无渐变底图（透明背景或关闭背景）时，比例直接作用于代码窗口本身
    if (options.aspectRatio !== 'auto') {
      const targetRatio = ratioMap[options.aspectRatio];
      const currentCardRatio = finalCardWidth / finalCardHeight;
      if (currentCardRatio < targetRatio) {
        finalCardWidth = Math.ceil(finalCardHeight * targetRatio);
      } else if (currentCardRatio > targetRatio) {
        finalCardHeight = Math.ceil(finalCardWidth / targetRatio);
      }
    }
    canvasWidth = finalCardWidth + effectivePadding * 2;
    canvasHeight = finalCardHeight + effectivePadding * 2;
  } else {
    // 有渐变背景时，比例作用于整张渐变画布，代码窗口保持紧凑居中
    canvasWidth = finalCardWidth + effectivePadding * 2;
    canvasHeight = finalCardHeight + effectivePadding * 2 + watermarkAllowance;
    if (options.aspectRatio !== 'auto') {
      const targetRatio = ratioMap[options.aspectRatio];
      const currentRatio = canvasWidth / canvasHeight;
      if (currentRatio < targetRatio) {
        canvasWidth = Math.ceil(canvasHeight * targetRatio);
      } else if (currentRatio > targetRatio) {
        canvasHeight = Math.ceil(canvasWidth / targetRatio);
      }
    }
  }

  const cardX = Math.round((canvasWidth - finalCardWidth) / 2);
  const cardY = Math.round((canvasHeight - finalCardHeight - watermarkAllowance / 2) / 2);

  return {
    canvasWidth,
    canvasHeight,
    cardX,
    cardY,
    cardWidth: finalCardWidth,
    cardHeight: finalCardHeight,
    headerHeight,
    bodyPadX,
    bodyPadTop,
    bodyPadBottom,
    lineHeight,
    gutterWidth,
    fontFamily,
    visualLines,
    sourceLineCount,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  preset: BackgroundPresetMeta
) {
  if (preset.isTransparent || preset.stops.length === 0) {
    return;
  }

  const rad = (preset.angleDeg * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const halfLen = Math.hypot(width, height) / 2;
  const x0 = cx - Math.cos(rad) * halfLen;
  const y0 = cy - Math.sin(rad) * halfLen;
  const x1 = cx + Math.cos(rad) * halfLen;
  const y1 = cy + Math.sin(rad) * halfLen;

  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const stop of preset.stops) {
    grad.addColorStop(stop.offset, stop.color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (preset.glows) {
    const baseRadius = Math.max(width, height);
    for (const glow of preset.glows) {
      const gx = glow.x * width;
      const gy = glow.y * height;
      const gr = glow.r * baseRadius;
      const radial = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      radial.addColorStop(0, glow.color);
      radial.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
    }
  }
}

function toOpaqueColor(color: string): string {
  const match = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*[\d.]+\s*\)$/.exec(color.trim());
  if (!match) return color;
  return `rgb(${match[1]}, ${match[2]}, ${match[3]})`;
}

export function renderCardToCanvas(
  canvas: HTMLCanvasElement,
  content: string,
  options: CodeCardOptions,
  overrideScale?: ExportScale
): CodeCardDimensions | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const scale = overrideScale ?? options.scale;
  const layout = computeLayout(ctx, content, options);
  const theme = getThemeMeta(options.theme);
  const bgPreset = getBackgroundMeta(options.background);
  const isTransparentCanvas = !options.showBackground || Boolean(bgPreset.isTransparent);
  const effectiveRadius = options.borderRadius;
  const effectiveWindowBg = isTransparentCanvas ? toOpaqueColor(theme.windowBg) : theme.windowBg;

  canvas.width = Math.round(layout.canvasWidth * scale);
  canvas.height = Math.round(layout.canvasHeight * scale);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);

  // 1. Background
  if (options.showBackground && !bgPreset.isTransparent) {
    if (options.canvasBorderRadius > 0) {
      ctx.save();
      drawRoundedRectPath(
        ctx,
        0,
        0,
        layout.canvasWidth,
        layout.canvasHeight,
        options.canvasBorderRadius
      );
      ctx.clip();
      drawBackground(ctx, layout.canvasWidth, layout.canvasHeight, bgPreset);
      ctx.restore();
    } else {
      drawBackground(ctx, layout.canvasWidth, layout.canvasHeight, bgPreset);
    }
  }

  // 2. Window card drop shadow (only when there is breathing room around the card so shadow won't clip)
  const hasShadowRoom = layout.cardX >= 16 && layout.cardY >= 16;
  if (hasShadowRoom) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 22;
    drawRoundedRectPath(
      ctx,
      layout.cardX,
      layout.cardY,
      layout.cardWidth,
      layout.cardHeight,
      effectiveRadius
    );
    ctx.fillStyle = effectiveWindowBg;
    ctx.fill();
    ctx.restore();
  }

  // 3. Clip inside card
  ctx.save();
  drawRoundedRectPath(
    ctx,
    layout.cardX,
    layout.cardY,
    layout.cardWidth,
    layout.cardHeight,
    effectiveRadius
  );
  ctx.fillStyle = effectiveWindowBg;
  ctx.fill();
  ctx.clip();

  // 4. Header bar
  if (options.windowStyle !== 'none') {
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(layout.cardX, layout.cardY, layout.cardWidth, layout.headerHeight);

    // Subtle bottom divider
    ctx.fillStyle = theme.borderColor;
    ctx.fillRect(
      layout.cardX,
      layout.cardY + layout.headerHeight - 1,
      layout.cardWidth,
      1
    );

    const headerCenterY = layout.cardY + layout.headerHeight / 2;

    // Traffic lights
    if (options.windowStyle === 'macos' || options.windowStyle === 'macos-mono') {
      const dotColors =
        options.windowStyle === 'macos'
          ? ['#ff5f56', '#ffbd2e', '#27c93f']
          : theme.isDark
            ? ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.22)']
            : ['rgba(24,24,27,0.18)', 'rgba(24,24,27,0.18)', 'rgba(24,24,27,0.18)'];

      dotColors.forEach((color, idx) => {
        ctx.beginPath();
        ctx.arc(layout.cardX + 20 + idx * 20, headerCenterY, 6, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    }

    // Window title
    const titleText = options.title.trim();
    if (titleText) {
      ctx.font = `500 12.5px ${PROMPT_FONT_FAMILY}`;
      ctx.fillStyle = theme.titleColor;
      ctx.textBaseline = 'middle';
      ctx.textAlign = options.windowStyle === 'minimal' ? 'left' : 'center';
      const titleX =
        options.windowStyle === 'minimal'
          ? layout.cardX + 20
          : layout.cardX + layout.cardWidth / 2;
      ctx.fillText(titleText, titleX, headerCenterY, layout.cardWidth - 190);
    }

    // Language / Prompt badge pill on right
    const badgeLabel =
      options.mode === 'prompt'
        ? options.promptTag.trim() || 'Prompt'
        : getLanguageMeta(options.language).label;

    if (badgeLabel) {
      ctx.font = `500 11px ${PROMPT_FONT_FAMILY}`;
      const textW = ctx.measureText(badgeLabel).width;
      const pillW = textW + 16;
      const pillH = 22;
      const pillX = layout.cardX + layout.cardWidth - 16 - pillW;
      const pillY = headerCenterY - pillH / 2;

      drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 999);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();

      ctx.fillStyle = theme.badgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeLabel, pillX + pillW / 2, headerCenterY + 0.5);
    }
  }

  // 5. Render lines
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const bodyStartY = layout.cardY + layout.headerHeight + layout.bodyPadTop;
  const textStartX = layout.cardX + layout.bodyPadX + layout.gutterWidth;

  for (let i = 0; i < layout.visualLines.length; i += 1) {
    const vLine = layout.visualLines[i];
    const rowTop = bodyStartY + i * layout.lineHeight;
    const rowMidY = rowTop + layout.lineHeight / 2;

    // Highlighted / diff line background + left bar
    if (vLine.markKind) {
      const mark = getLineMarkColors(vLine.markKind, theme);
      ctx.fillStyle = mark.bg;
      ctx.fillRect(layout.cardX, rowTop, layout.cardWidth, layout.lineHeight);
      ctx.fillStyle = mark.bar;
      ctx.fillRect(layout.cardX, rowTop, 3, layout.lineHeight);
    }

    // Line number
    if (layout.gutterWidth > 0 && vLine.isFirstWrap) {
      ctx.font = buildCanvasFont(options.fontSize * 0.9, CODE_FONT_FAMILY);
      ctx.fillStyle = theme.lineNumberColor;
      ctx.textAlign = 'right';
      ctx.fillText(
        String(vLine.sourceLineNumber),
        textStartX - 16,
        rowMidY
      );
      ctx.textAlign = 'left';
    }

    // Spans
    let cursorX = textStartX;
    for (const span of vLine.spans) {
      ctx.font = buildCanvasFont(options.fontSize, layout.fontFamily, span.bold, span.italic);
      const w = ctx.measureText(span.text).width;

      if (span.bgColor) {
        drawRoundedRectPath(
          ctx,
          cursorX - 3,
          rowMidY - options.fontSize * 0.68,
          w + 6,
          options.fontSize * 1.36,
          4
        );
        ctx.fillStyle = span.bgColor;
        ctx.fill();
      }

      ctx.fillStyle = span.color;
      ctx.fillText(span.text, cursorX, rowMidY);
      cursorX += w;
    }
  }

  ctx.restore(); // end card clip

  // 6. Crisp card border
  drawRoundedRectPath(
    ctx,
    layout.cardX + 0.5,
    layout.cardY + 0.5,
    layout.cardWidth - 1,
    layout.cardHeight - 1,
    effectiveRadius
  );
  ctx.strokeStyle = theme.borderColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 7. Subtle watermark
  const watermark = options.watermarkText.trim();
  if (options.showWatermark && watermark) {
    ctx.font = `500 11.5px ${PROMPT_FONT_FAMILY}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    if (options.showBackground && !bgPreset.isTransparent) {
      const bottomSpace = layout.canvasHeight - (layout.cardY + layout.cardHeight);
      const wmY = layout.cardY + layout.cardHeight + Math.max(14, Math.min(22, bottomSpace / 2));
      ctx.fillStyle = bgPreset.watermarkOnBg;
      ctx.fillText(
        watermark,
        layout.cardX + layout.cardWidth - 4,
        wmY
      );
    } else {
      ctx.fillStyle = theme.watermarkColor;
      ctx.fillText(
        watermark,
        layout.cardX + layout.cardWidth - 16,
        layout.cardY + layout.cardHeight - 12
      );
    }
  }

  ctx.restore();

  return {
    logicalWidth: layout.canvasWidth,
    logicalHeight: layout.canvasHeight,
    exportWidth: Math.round(layout.canvasWidth * scale),
    exportHeight: Math.round(layout.canvasHeight * scale),
    lineCount: layout.sourceLineCount,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a standalone, scalable vector SVG representation of the card.
 */
export function renderCardToSvg(content: string, options: CodeCardOptions): string | null {
  const ctx = getMeasureContext();
  if (!ctx) return null;

  const layout = computeLayout(ctx, content, options);
  const theme = getThemeMeta(options.theme);
  const bgPreset = getBackgroundMeta(options.background);
  const { canvasWidth: w, canvasHeight: h, cardX, cardY, cardWidth, cardHeight } = layout;
  const isTransparentCanvas = !options.showBackground || Boolean(bgPreset.isTransparent);
  const effectiveRadius = options.borderRadius;
  const effectiveWindowBg = isTransparentCanvas ? toOpaqueColor(theme.windowBg) : theme.windowBg;

  const defs: string[] = [];
  const parts: string[] = [];

  // Background gradient + glows
  if (options.showBackground && !bgPreset.isTransparent && bgPreset.stops.length > 0) {
    const stopsXml = bgPreset.stops
      .map((s) => `<stop offset="${Math.round(s.offset * 100)}%" stop-color="${s.color}"/>`)
      .join('');
    defs.push(
      `<linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">${stopsXml}</linearGradient>`
    );

    const bgParts: string[] = [`<rect width="${w}" height="${h}" fill="url(#bg-grad)"/>`];

    if (bgPreset.glows) {
      bgPreset.glows.forEach((glow, idx) => {
        const gid = `bg-glow-${idx}`;
        defs.push(
          `<radialGradient id="${gid}" cx="${Math.round(glow.x * 100)}%" cy="${Math.round(glow.y * 100)}%" r="${Math.round(glow.r * 100)}%">` +
            `<stop offset="0%" stop-color="${glow.color}"/>` +
            `<stop offset="100%" stop-color="rgba(0,0,0,0)"/>` +
            `</radialGradient>`
        );
        bgParts.push(`<rect width="${w}" height="${h}" fill="url(#${gid})"/>`);
      });
    }

    if (options.canvasBorderRadius > 0) {
      const cr = Math.min(options.canvasBorderRadius, w / 2, h / 2);
      defs.push(
        `<clipPath id="canvas-clip"><rect width="${w}" height="${h}" rx="${cr}" ry="${cr}"/></clipPath>`
      );
      parts.push(`<g clip-path="url(#canvas-clip)">${bgParts.join('')}</g>`);
    } else {
      parts.push(...bgParts);
    }
  }

  // Drop shadow & clip path
  defs.push(
    `<filter id="card-shadow" x="-20%" y="-20%" width="140%" height="150%">` +
      `<feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#000000" flood-opacity="0.32"/>` +
      `</filter>`
  );
  defs.push(
    `<clipPath id="card-clip"><rect x="${cardX}" y="${cardY}" width="${cardWidth}" height="${cardHeight}" rx="${effectiveRadius}" ry="${effectiveRadius}"/></clipPath>`
  );

  // Card body
  const hasShadowRoom = cardX >= 16 && cardY >= 16;
  const shadowAttr = hasShadowRoom ? ' filter="url(#card-shadow)"' : '';
  parts.push(
    `<rect x="${cardX}" y="${cardY}" width="${cardWidth}" height="${cardHeight}" rx="${effectiveRadius}" ry="${effectiveRadius}" fill="${effectiveWindowBg}"${shadowAttr}/>`
  );

  const innerParts: string[] = [];

  // Header
  if (options.windowStyle !== 'none') {
    const headerCenterY = cardY + layout.headerHeight / 2;
    innerParts.push(
      `<rect x="${cardX}" y="${cardY}" width="${cardWidth}" height="${layout.headerHeight}" fill="${theme.headerBg}"/>`
    );
    innerParts.push(
      `<line x1="${cardX}" y1="${cardY + layout.headerHeight - 0.5}" x2="${cardX + cardWidth}" y2="${cardY + layout.headerHeight - 0.5}" stroke="${theme.borderColor}" stroke-width="1"/>`
    );

    if (options.windowStyle === 'macos' || options.windowStyle === 'macos-mono') {
      const dotColors =
        options.windowStyle === 'macos'
          ? ['#ff5f56', '#ffbd2e', '#27c93f']
          : theme.isDark
            ? ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.22)']
            : ['rgba(24,24,27,0.18)', 'rgba(24,24,27,0.18)', 'rgba(24,24,27,0.18)'];
      dotColors.forEach((c, idx) => {
        innerParts.push(
          `<circle cx="${cardX + 20 + idx * 20}" cy="${headerCenterY}" r="6" fill="${c}"/>`
        );
      });
    }

    const titleText = options.title.trim();
    if (titleText) {
      const anchor = options.windowStyle === 'minimal' ? 'start' : 'middle';
      const titleX = options.windowStyle === 'minimal' ? cardX + 20 : cardX + cardWidth / 2;
      innerParts.push(
        `<text x="${titleX}" y="${headerCenterY}" text-anchor="${anchor}" dominant-baseline="central" font-family="${escapeXml(PROMPT_FONT_FAMILY)}" font-size="12.5" font-weight="500" fill="${theme.titleColor}">${escapeXml(titleText)}</text>`
      );
    }

    const badgeLabel =
      options.mode === 'prompt'
        ? options.promptTag.trim() || 'Prompt'
        : getLanguageMeta(options.language).label;
    if (badgeLabel) {
      ctx.font = `500 11px ${PROMPT_FONT_FAMILY}`;
      const pillW = Math.ceil(ctx.measureText(badgeLabel).width + 16);
      const pillH = 22;
      const pillX = cardX + cardWidth - 16 - pillW;
      const pillY = headerCenterY - pillH / 2;
      innerParts.push(
        `<rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="11" fill="${theme.badgeBg}"/>`
      );
      innerParts.push(
        `<text x="${pillX + pillW / 2}" y="${headerCenterY + 0.5}" text-anchor="middle" dominant-baseline="central" font-family="${escapeXml(PROMPT_FONT_FAMILY)}" font-size="11" font-weight="500" fill="${theme.badgeText}">${escapeXml(badgeLabel)}</text>`
      );
    }
  }

  // Lines
  const bodyStartY = cardY + layout.headerHeight + layout.bodyPadTop;
  const textStartX = cardX + layout.bodyPadX + layout.gutterWidth;

  for (let i = 0; i < layout.visualLines.length; i += 1) {
    const vLine = layout.visualLines[i];
    const rowTop = bodyStartY + i * layout.lineHeight;
    const rowMidY = rowTop + layout.lineHeight / 2;

    if (vLine.markKind) {
      const mark = getLineMarkColors(vLine.markKind, theme);
      innerParts.push(
        `<rect x="${cardX}" y="${rowTop}" width="${cardWidth}" height="${layout.lineHeight}" fill="${mark.bg}"/>`
      );
      innerParts.push(
        `<rect x="${cardX}" y="${rowTop}" width="3" height="${layout.lineHeight}" fill="${mark.bar}"/>`
      );
    }

    if (layout.gutterWidth > 0 && vLine.isFirstWrap) {
      innerParts.push(
        `<text x="${textStartX - 16}" y="${rowMidY}" text-anchor="end" dominant-baseline="central" font-family="${escapeXml(CODE_FONT_FAMILY)}" font-size="${options.fontSize * 0.9}" fill="${theme.lineNumberColor}">${vLine.sourceLineNumber}</text>`
      );
    }

    if (vLine.spans.length > 0) {
      const tspans = vLine.spans
        .map((span) => {
          const weight = span.bold ? ' font-weight="600"' : '';
          const style = span.italic ? ' font-style="italic"' : '';
          return `<tspan fill="${span.color}"${weight}${style}>${escapeXml(span.text)}</tspan>`;
        })
        .join('');
      innerParts.push(
        `<text x="${textStartX}" y="${rowMidY}" dominant-baseline="central" xml:space="preserve" font-family="${escapeXml(layout.fontFamily)}" font-size="${options.fontSize}">${tspans}</text>`
      );
    }
  }

  parts.push(`<g clip-path="url(#card-clip)">${innerParts.join('')}</g>`);

  // Border
  parts.push(
    `<rect x="${cardX + 0.5}" y="${cardY + 0.5}" width="${cardWidth - 1}" height="${cardHeight - 1}" rx="${effectiveRadius}" ry="${effectiveRadius}" fill="none" stroke="${theme.borderColor}" stroke-width="1"/>`
  );

  // Watermark
  const watermark = options.watermarkText.trim();
  if (options.showWatermark && watermark) {
    const wmColor =
      options.showBackground && !bgPreset.isTransparent
        ? bgPreset.watermarkOnBg
        : theme.watermarkColor;
    const wmX =
      options.showBackground && !bgPreset.isTransparent
        ? cardX + cardWidth - 4
        : cardX + cardWidth - 16;
    const bottomSpace = h - (cardY + cardHeight);
    const wmY =
      options.showBackground && !bgPreset.isTransparent
        ? cardY + cardHeight + Math.max(14, Math.min(22, bottomSpace / 2))
        : cardY + cardHeight - 12;
    parts.push(
      `<text x="${wmX}" y="${wmY}" text-anchor="end" dominant-baseline="central" font-family="${escapeXml(PROMPT_FONT_FAMILY)}" font-size="11.5" font-weight="500" fill="${wmColor}">${escapeXml(watermark)}</text>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>${parts.join('')}</svg>`;
}

export async function exportCardBlob(
  content: string,
  options: CodeCardOptions,
  format: 'png' | 'webp',
  scale?: ExportScale
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const dims = renderCardToCanvas(canvas, content, options, scale ?? options.scale);
  if (!dims) {
    throw new Error('Failed to render card canvas');
  }

  const mime = format === 'webp' ? 'image/webp' : 'image/png';
  const quality = format === 'webp' ? 0.92 : undefined;

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Failed to encode ${format}`));
        }
      },
      mime,
      quality
    );
  });
}

function buildSafeFilename(title: string, mode: CardMode, ext: string): string {
  const base = title
    .trim()
    .replace(/\.[^./\\]+$/, '')
    .replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const prefix = base || (mode === 'prompt' ? 'prompt-card' : 'code-card');
  return `ichenghub-${prefix}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadCardPng(
  content: string,
  options: CodeCardOptions
): Promise<void> {
  const blob = await exportCardBlob(content, options, 'png', options.scale);
  triggerDownload(blob, buildSafeFilename(options.title, options.mode, 'png'));
}

export async function downloadCardWebp(
  content: string,
  options: CodeCardOptions
): Promise<void> {
  const blob = await exportCardBlob(content, options, 'webp', options.scale);
  triggerDownload(blob, buildSafeFilename(options.title, options.mode, 'webp'));
}

export function downloadCardSvg(content: string, options: CodeCardOptions): void {
  const svg = renderCardToSvg(content, options);
  if (!svg) return;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, buildSafeFilename(options.title, options.mode, 'svg'));
}

export async function copyCardPngToClipboard(
  content: string,
  options: CodeCardOptions
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  const blob = await exportCardBlob(content, options, 'png', options.scale);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}

export async function createCardFileForHandoff(
  content: string,
  options: CodeCardOptions
): Promise<File> {
  const blob = await exportCardBlob(content, options, 'png', options.scale);
  const filename = buildSafeFilename(options.title, options.mode, 'png');
  return new File([blob], filename, { type: 'image/png' });
}

export const CODECARD_HANDOFF_STORAGE_KEY = 'ichenghub.codecard.draft';

export interface CodeCardDraftHandoff {
  mode: CardMode;
  title: string;
  promptTag?: string;
  content: string;
  createdAt: number;
}
