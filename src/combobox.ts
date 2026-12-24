interface Options {
  names: readonly string[];
  /** Label of the choice that stores an empty value. */
  emptyLabel: string;
  current: () => string;
  commit: (value: string) => void;
}

interface Choice {
  value: string;
  label: string;
}

/** Editable combo box (ARIA 1.2 pattern): pick a suggestion or type another name. */
export function combobox(input: HTMLInputElement, options: Options) {
  const root = input.parentElement!;
  const list = document.createElement('ul');
  list.id = `${input.id}-list`;
  list.role = 'listbox';
  list.hidden = true;
  list.className = 'menu absolute top-full right-0 z-10 mt-1 max-h-58 w-full overflow-y-auto';
  list.setAttribute('aria-label', input.labels?.[0]?.textContent ?? 'Fonts');
  const arrow = document.createElement('button');
  arrow.type = 'button';
  arrow.tabIndex = -1;
  arrow.className =
    'absolute inset-y-px right-px w-[26px] cursor-pointer before:mx-auto before:-mt-[3px] before:block before:size-1.5 before:rotate-45 before:border-r-[1.5px] before:border-b-[1.5px] before:border-dim';
  arrow.setAttribute('aria-label', 'Show fonts');
  root.append(arrow, list);

  input.role = 'combobox';
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);

  let choices: Choice[] = [];
  let active = -1;

  function choicesFor(query: string): Choice[] {
    const all = [{ value: '', label: options.emptyLabel }, ...options.names.map((n) => ({ value: n, label: n }))];
    if (!query) return all;
    const q = query.toLowerCase();
    const found = all.filter((c) => c.value.toLowerCase().includes(q));
    return found.some((c) => c.value.toLowerCase() === q) ? found : [...found, { value: query, label: `Use "${query}"` }];
  }

  function setActive(index: number) {
    active = index;
    [...list.children].forEach((el, i) => el.toggleAttribute('data-active', i === index));
    const el = list.children[index];
    if (el) {
      input.setAttribute('aria-activedescendant', el.id);
      el.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  function open(query = '') {
    choices = choicesFor(query);
    list.replaceChildren(
      ...choices.map((choice, i) => {
        const li = document.createElement('li');
        li.id = `${list.id}-${i}`;
        li.role = 'option';
        li.className = 'option data-active:bg-panel';
        li.textContent = choice.label;
        li.setAttribute('aria-selected', String(choice.value === options.current()));
        li.addEventListener('click', () => pick(choice.value));
        return li;
      }),
    );
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(query ? 0 : choices.findIndex((c) => c.value === options.current()));
  }

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  }

  function pick(value: string) {
    input.value = value;
    close();
    options.commit(value);
  }

  // Keep focus in the field while the list is being clicked or scrolled.
  for (const el of [list, arrow]) el.addEventListener('mousedown', (e) => e.preventDefault());
  arrow.addEventListener('click', () => {
    if (!list.hidden) return close();
    input.focus();
    open();
  });
  input.addEventListener('click', () => {
    if (!list.hidden) return;
    input.select();
    open();
  });
  input.addEventListener('input', () => open(input.value.trim().replace(/\s+/g, ' ')));
  input.addEventListener('blur', () => {
    // Half-typed names are dropped; only Enter or a click chooses a font.
    if (!list.hidden) input.value = options.current();
    close();
  });
  input.addEventListener('keydown', (e) => {
    const isOpen = !list.hidden;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) return open();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((Math.max(active, step > 0 ? -1 : 0) + step + choices.length) % choices.length);
    } else if (e.key === 'Enter' && isOpen) {
      e.preventDefault();
      const choice = choices[active];
      if (choice) pick(choice.value);
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault(); // otherwise Chrome closes the whole popup
      input.value = options.current();
      close();
    }
  });
}
