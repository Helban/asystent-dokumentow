// public/_headers covers static files only, so the Worker sets its own.
const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};

export const json = (body, { status = 200 } = {}) => Response.json(body, { status, headers: BASE_HEADERS });

/** An answer the page knows how to explain: `code` is a key in `errors` of public/js/texts. */
export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
