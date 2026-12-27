// `kind`: `answer` is in the documents; `handover` is not, so a person must get the question; `decline` gets a refusal;
// `partly` is half in the documents: that half is answered and the rest goes to a person.
// `needs`: paragraphs the search has to find, all of them. `cites`: paragraphs of which at least one must be cited.
// `opens`: how the answer begins, `says`: what must be in it. `never`, `neverCites`: what must not be in it, nor in the
// question handed over.
export const answer = (id, ask, needs, checks = {}) => ({ id, ask, kind: 'answer', needs, cites: needs, ...checks });
export const handover = (id, ask, checks = {}) => ({ id, ask, kind: 'handover', ...checks });
export const partly = (id, ask, needs, checks = {}) => ({ id, ask, kind: 'partly', needs, cites: needs, ...checks });
export const decline = (id, ask, checks = {}) => ({ id, ask, kind: 'decline', ...checks });
