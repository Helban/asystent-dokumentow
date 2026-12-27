import { MACHINES } from './documents/machines.js';
import { PRICES } from './documents/prices.js';
import { PROCEDURES } from './documents/procedures.js';
import { RULES } from './documents/rules.js';

export const SHELVES = [
  { name: 'Rules', documents: RULES },
  { name: 'Prices', documents: PRICES },
  { name: 'Working at the counter', documents: PROCEDURES },
  { name: 'Machines', documents: MACHINES },
];
