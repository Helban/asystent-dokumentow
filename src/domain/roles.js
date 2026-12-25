/** Who asks. The names go to the model, which answers a manager and the front desk differently. */
export const ROLES = {
  klient: 'klient wypożyczalni',
  lada: 'pracownik lady',
  kierownik: 'kierownik',
};

/** Returns the role, or null for anything that is not one. */
export const parseRole = (text) => (typeof text === 'string' && Object.hasOwn(ROLES, text) ? text : null);
