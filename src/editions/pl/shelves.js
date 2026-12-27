import { MACHINES } from './documents/machines.js';
import { PRICES } from './documents/prices.js';
import { PROCEDURES } from './documents/procedures.js';
import { RULES } from './documents/rules.js';

export const SHELVES = [
  { name: 'Zasady', documents: RULES },
  { name: 'Cenniki', documents: PRICES },
  { name: 'Praca przy ladzie', documents: PROCEDURES },
  { name: 'Sprzęt', documents: MACHINES },
];
