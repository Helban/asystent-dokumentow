import { TEXTS } from './texts.js';

/** Makes an element with its properties and children. Text goes in as text, never as HTML. */
export const element = (tag, properties = {}, ...children) => {
  const made = document.createElement(tag);
  for (const [name, value] of Object.entries(properties)) {
    if (name.startsWith('aria-')) made.setAttribute(name, value);
    else made[name] = value;
  }
  made.append(...children);
  return made;
};

const NUMBER_AND_UNIT = new RegExp(`(\\d) (?=(?:${TEXTS.units.join('|')})(?!\\p{L}))`, 'gu');

/** Keeps a number on one line with its unit. */
export const withUnits = (text) => text.replace(NUMBER_AND_UNIT, '$1\u00a0');

export const button = (label, onclick, properties = {}) => element('button', { type: 'button', onclick, ...properties }, label);
