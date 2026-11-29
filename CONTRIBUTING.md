# Contributing to KhetAlert

Thank you for helping keep Vidarbha's farmers safer! 🌾 Every contribution counts — code, translations, data checks, design and docs.

## Ways to help

- **Translations** — improve the Hindi and Marathi text, or add another language (e.g. Gondi)
- **More places** — add tehsils or villages with their coordinates
- **Better scoring** — improve the hazard formulas in `lib/live-hazards.js` (please explain your reasoning and sources)
- **New open data** — e.g. CWC river levels, IMD warnings, air quality
- **Design and accessibility** — mobile layout, large text, colour-blind-friendly risk colours
- **Docs** — screenshots, tutorials, fixing typos

New here? Look for issues labelled **good first issue**.

## Development setup

```bash
git clone https://github.com/<your-username>/KHEAT-ALERT.git
cd KHEAT-ALERT
yarn install
cp .env.example .env.local
yarn dev
```

The app runs at <http://localhost:3000>. Live hazard scores need no API keys.

## Making a pull request

1. Fork the repo and create a branch: `git checkout -b fix/marathi-heatwave-text`
2. Keep changes focused — one feature or fix per PR
3. Run `yarn build` to make sure it compiles
4. Describe **what** you changed and **why**; add screenshots for UI changes
5. Open the pull request against `main`

## Ground rules

- **Safety first.** Never invent official warnings, orders or phone numbers. Defer to IMD and NDMA.
- **Earthquakes cannot be predicted** — don't add features that claim to.
- Only use data sources that are open and that allow this use.
- Never commit API keys or `.env` files.
- Be kind and respectful to everyone.

## Questions?

Open an issue — happy to help you get started.
