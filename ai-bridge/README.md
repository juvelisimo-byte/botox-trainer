# Optional AI connection
The study site supports on-device Gemini Nano in compatible desktop Chrome (and optional on-device Hebrew translation), plus external ChatGPT/Gemini links. No cloud service is deployed by default.

To enable answers from the OpenAI API or Gemini API directly inside the site, deploy this optional Cloudflare Worker. You need a Cloudflare account and at least one API account with a usable model, key, quota and applicable billing. A ChatGPT subscription is not equivalent to an API subscription. Do not use real patient information. The study site sends only after explicit confirmation.

1. Install Node.js and run `npx wrangler login` from this folder.
2. In the Cloudflare dashboard or Wrangler, configure the server secrets:
   - `npx wrangler secret put AI_ACCESS_TOKEN` (generate a unique, random 32+ character value).
   - `npx wrangler secret put OPENAI_API_KEY` and/or `npx wrangler secret put GEMINI_API_KEY`.
   - Add the available API model names as `OPENAI_MODEL` / `GEMINI_MODEL` under vars in wrangler.toml (or set as secrets). Verify model availability and pricing in the provider dashboard.
3. `npx wrangler deploy`. The rate-limit binding is required and allows up to 8 requests per minute per Cloudflare location, NOT a worldwide hard cost cap. Configure provider-side billing restrictions, quotas, alerts, and a suitable project/key before deploying. Keep your token private and rotate it if exposed.
4. In the site's AI dialog, choose OpenAI or Gemini, enter the deployed HTTPS Worker URL ending in /ask and the connector access token (NOT the provider API key). These values remain in the browser dialog only and are not persisted.
5. Do not share access with unknown users. If you change the GitHub Pages host, edit ALLOWED_ORIGIN. The origin restriction alone is not authentication; the private token is also required.

Official docs:
- https://developers.openai.com/api/docs/quickstart
- https://ai.google.dev/gemini-api/docs/text-generation
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
