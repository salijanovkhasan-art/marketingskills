---
name: pressa-carousel
description: Builds a finished PRESSA-style Instagram news carousel (1080x1350 PNG slides, Russian, red accents, PRESSA logo, red arrow button, Telegram CTA last slide) from a news topic, with an AI-generated photo behind every slide. Use whenever the user sends a news topic, headline or text and wants a carousel, slides or a post "в стиле PRESSA" / "в нашем стиле".
---

# PRESSA news carousel

When the user sends a topic, deliver the **finished carousel**: rendered PNG slides with a generated photo on every slide. Do not ask about style; it is fixed below.

## Fixed style (do not change)

- Format 1080×1350 (4:5). Full-bleed photo, top ~40% clean, fades to solid black from the middle down.
- PRESSA logo pill top-left (`assets/pressa-logo.png`).
- Headline: Oswald 500, UPPERCASE, white, left-aligned, bottom of the slide; 1–2 key words in red `#FF0000`.
- Slide 1 only: red label box above the headline (default `НОВОСТИ`; also `СРОЧНО`, `ЭКОНОМИКА`, `ОБЩЕСТВО` etc.).
- Red rounded button with a white arrow bottom-right on every content slide.
- Last slide: the fixed Telegram CTA (`assets/telegram-cta.png`), added automatically.

All of this is done by `scripts/render.mjs`; you only write text and make images.

## Workflow

1. **Facts.** Use only facts from the user's message. If the topic is just a headline, search the news (WebSearch) and use the sources found; never invent numbers, names or quotes. If facts can't be confirmed, say so and keep wording cautious ("по данным…", "признаки…").
2. **Text — 5 content slides** (4–6 is fine), Russian, newsroom tone:
   - Slide 1: the headline, ≤ 14 words, with label.
   - Slides 2–5: one fact per slide, ≤ 16 words, ending with a period. Order: what happened → details → why it matters/public reaction → what's next.
   - Mark 1–2 words per slide in red with `*звёздочки*` (usually the verb: `*открыли*`, `*выявлены*`, `*нашёл*`, `*сообщат*`).
   - Optional `\n` for manual line breaks.
3. **Images — one per content slide**, each a different scene matching that slide's sentence (company/location, documents and charts, people affected, inspectors/officials, court gavel, etc.). Prompt template:
   > Photorealistic editorial news photograph, vertical 4:5, Uzbekistan setting (Tashkent streets, local people, local architecture). Scene: {scene}. Main subject in the upper 55% of the frame, lower part darker and calm (table, asphalt, shadow) for headline text. Natural light, shallow depth of field, documentary style. No text, no letters, no logos, no watermarks.
   - Generate with Canva `generate-image` (`aspectRatio: PORTRAIT_4_5`), poll `get-generate-image-job`, download the image URL to `bgN.jpg` in the work folder.
   - Don't show real, identifiable officials or put a real company's logo on a building. Use generic people and a generic or blurred sign instead.
   - If image generation is unavailable, say so in one line and ask the user for photos or for another generator; render with the photos they give.
4. **Render.** Write `carousel.json` in a work folder and run:
   ```bash
   node .claude/skills/pressa-carousel/scripts/render.mjs <work>/carousel.json <work>/out
   ```
   ```json
   {
     "slides": [
       { "image": "bg1.jpg", "label": "Новости", "text": "В Узбекистане против «Узбекнефтегаза» *открыли* дело из-за роста цен на бензин АИ-92" },
       { "image": "bg2.jpg", "text": "Также *выявлены* признаки ценовых манипуляций, скоординированных действий и картеля." }
     ],
     "cta": true
   }
   ```
   Optional per slide: `"focus": "center 30%"` (image crop position), `"fontSize": 84`, `"maxLines": 5`. Text auto-shrinks to fit.
5. **Check** each PNG (view it): text readable over the photo, nothing important hidden under the text, no garbled AI text in the photo. Regenerate a bad image once.
6. **Deliver**: send all slides to the user in order, plus a short Instagram caption (2–3 sentences + `Подробнее — в нашем Telegram-канале`) and 3–5 hashtags (#новости #узбекистан …).

## Files

- `scripts/render.mjs` — renderer (Playwright + Chromium, already installed in cloud sessions).
- `assets/fonts/` — Oswald, Montserrat (OFL).
- `assets/pressa-logo.png`, `assets/telegram-cta.png` — brand assets cut from the user's own template.
- `assets/reference/ref-1..6.jpg` — the original template slides; compare against them when checking a render.
- `examples/benzin-ai92/` — a worked example: `carousel.json`, its backgrounds and the rendered slides.
