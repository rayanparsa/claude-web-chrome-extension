import { combobox } from '../../src/combobox';
import { applyFont, FACE } from '../../src/font-faces';
import { CODE_FONTS, TEXT_FONTS, type FontRole } from '../../src/fonts';
import type { TabMessage, TabReply } from '../../src/messages';
import { DEFAULTS, isFontName, RANGES, type Settings } from '../../src/settings';
import { loadSettings, updateSettings } from '../../src/storage';
import { CODE_THEMES } from '../../src/themes';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const controls = [...document.querySelectorAll<Control>('[data-key]')];
const FONT_ROLE: Partial<Record<keyof Settings, FontRole>> = { textFont: 'text', codeFont: 'code' };

let settings = await loadSettings();

const keyOf = (el: Control) => el.dataset.key as keyof Settings;

function save(change: Partial<Settings>) {
  settings = { ...settings, ...change };
  void updateSettings(() => change);
}

function setStatus(id: string, text: string, error = false) {
  const el = $(`#${id}`);
  el.textContent = text;
  el.toggleAttribute('data-error', error);
}

function show(el: Control) {
  const value = settings[keyOf(el)];
  if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(value);
  else el.value = String(value);
  const output = el.parentElement?.querySelector('output');
  if (output) output.textContent = `${value}${el.dataset.unit ?? ''}`;
}

function renderPreview() {
  const p = $('#preview');
  p.style.fontFamily = settings.textFont ? `"${FACE.text}", system-ui, sans-serif` : '';
  p.style.fontSize = `${settings.fontSize}px`;
  p.style.lineHeight = String(settings.lineHeight);
}

function renderSwatch() {
  const theme = CODE_THEMES[settings.codeTheme];
  const box = $('#swatch');
  const palette = matchMedia('(prefers-color-scheme: dark)').matches ? theme.dark : theme.light;
  box.replaceChildren();
  if (!palette) return;
  box.style.background = palette.bg;
  box.style.color = palette.fg;
  const add = (text: string, color = palette.fg) => {
    const span = document.createElement('span');
    span.textContent = text;
    span.style.color = color;
    box.append(span);
  };
  add('# restart the service\n', palette.comment);
  add('def ', palette.keyword);
  add('restart', palette.function);
  add('(name, retries=');
  add('3', palette.number);
  add('):\n    ');
  add('return ', palette.keyword);
  add('"done"', palette.string);
}

type FontKey = 'textFont' | 'codeFont';

/** Loads a font into the preview; resolves to false when it is not usable. */
async function loadFont(key: FontKey, family = settings[key]): Promise<boolean> {
  const id = `${key}-status`;
  if (family && !isFontName(family)) {
    setStatus(id, 'Font names contain only letters, numbers and spaces.', true);
    return false;
  }
  setStatus(id, family ? `Loading ${family}...` : '');
  try {
    await applyFont(FONT_ROLE[key]!, family, key === 'codeFont' || settings.fontForLatin);
  } catch (error) {
    setStatus(id, error instanceof Error ? error.message : 'The font could not be loaded.', true);
    return false;
  }
  if (!family) setStatus(id, 'Using the default font.');
  else if (key === 'textFont' && ![...document.fonts].some((f) => f.family.includes(FACE.text) && /U\+0?600/i.test(f.unicodeRange)))
    setStatus(id, `${family} has no Persian letters.`, true);
  else setStatus(id, `${family} is active.`);
  return true;
}

/** Saves a font only once it has loaded, so a typo never replaces a working one. */
async function chooseFont(key: FontKey, family: string) {
  if (!(await loadFont(key, family))) return;
  save({ [key]: family });
  renderPreview();
}

function read(el: Control): Partial<Settings> {
  const key = keyOf(el);
  if (el instanceof HTMLInputElement && el.type === 'checkbox') return { [key]: el.checked };
  if (el instanceof HTMLInputElement && el.type === 'range') return { [key]: el.valueAsNumber };
  return { [key]: el.value };
}

$('#themes').append(...Object.entries(CODE_THEMES).map(([id, t]) => new Option(t.label, id)));

for (const el of controls) {
  const key = keyOf(el);
  if (el instanceof HTMLInputElement && el.type === 'range') {
    const [min, max] = RANGES[key as keyof typeof RANGES];
    el.min = String(min);
    el.max = String(max);
  }
  show(el);
  if (key === 'textFont' || key === 'codeFont') {
    combobox(el as HTMLInputElement, {
      names: key === 'textFont' ? TEXT_FONTS : CODE_FONTS,
      emptyLabel: el.getAttribute('placeholder') ?? 'Default',
      current: () => settings[key],
      commit: (family) => void chooseFont(key, family),
    });
    continue;
  }
  el.addEventListener('input', () => {
    save(read(el));
    if (key !== 'instructions') show(el);
    if (key === 'fontForLatin') void loadFont('textFont');
    renderPreview();
    renderSwatch();
  });
}

const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
function select(tab: HTMLButtonElement) {
  for (const t of tabs) {
    const active = t === tab;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !active;
  }
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length]!;
    select(next);
    next.focus();
  });
});

$('#copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(settings.instructions);
  setStatus('action-status', 'Copied.');
});
$('#insert').addEventListener('click', async () => {
  const message: TabMessage = { type: 'instructions:insert' };
  try {
    await updateSettings(() => ({ instructions: settings.instructions }));
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const reply = (await browser.tabs.sendMessage(tab!.id!, message)) as TabReply | undefined;
    if (!reply?.ok) throw new Error();
    setStatus('action-status', 'Added to the input box. It has not been sent.');
  } catch {
    setStatus('action-status', 'Open a chat on claude.ai first, or reload that tab.', true);
  }
});
$('#restore').addEventListener('click', () => {
  save({ instructions: DEFAULTS.instructions });
  controls.forEach(show);
  setStatus('action-status', 'Default text restored.');
});
let armed = false;
$('#reset').addEventListener('click', (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  if (!armed) {
    armed = true;
    button.textContent = 'Click again to reset';
    setTimeout(() => {
      armed = false;
      button.textContent = 'Reset all settings';
    }, 3000);
    return;
  }
  save({ ...DEFAULTS });
  controls.forEach(show);
  renderPreview();
  renderSwatch();
  void loadFont('textFont');
  void loadFont('codeFont');
});

renderPreview();
renderSwatch();
void loadFont('textFont');
void loadFont('codeFont');
const commands = await browser.commands.getAll();
$('#focus-key').textContent = commands.find((c) => c.name === 'toggle-focus')?.shortcut ?? '';
