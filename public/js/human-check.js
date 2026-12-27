import { AskError, fetchSiteKey } from './api.js';
import { language } from './language.js';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// Long enough to click a box, short enough not to leave a person with a dead button.
const TIMEOUT_MS = 60_000;

let loading = null;

const loadTurnstile = () => {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      // The next attempt starts from the beginning.
      loading = null;
      script.remove();
      reject(new AskError('notVerified'));
    };
    script.src = SCRIPT;
    // A blocker may answer with an empty script instead of an error.
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
};

// Promise.withResolvers would do, but iPhones have it only since iOS 17.4.
const openPromise = () => {
  let settle;
  const promise = new Promise((resolve, reject) => { settle = { resolve, reject }; });
  return { promise, ...settle };
};

const showWidget = (turnstile, area, sitekey) => {
  const { promise, resolve, reject } = openPromise();
  const fail = () => reject(new AskError('notVerified'));
  const widget = turnstile.render(area, {
    sitekey,
    appearance: 'interaction-only',
    language,
    retry: 'never',
    callback: resolve,
    'error-callback': () => {
      fail();
      // Tells Turnstile that the page has dealt with it.
      return true;
    },
    'timeout-callback': fail,
    'unsupported-callback': fail,
  });
  return { token: promise, widget };
};

/**
 * Runs the check in `area` and returns its token, good for one question. It shows itself only to the visitors it doubts.
 * The time runs from the start, because the script of Turnstile may never arrive either.
 */
export const passHumanCheck = async (area) => {
  const { promise: late, reject } = openPromise();
  const timer = setTimeout(() => reject(new AskError('notVerified')), TIMEOUT_MS);
  let shown;
  const pass = async () => {
    const [turnstile, { siteKey }] = await Promise.all([loadTurnstile(), fetchSiteKey()]);
    shown = { turnstile, ...showWidget(turnstile, area, siteKey) };
    return shown.token;
  };
  try {
    return await Promise.race([pass(), late]);
  } finally {
    clearTimeout(timer);
    if (shown?.widget) shown.turnstile.remove(shown.widget);
  }
};
