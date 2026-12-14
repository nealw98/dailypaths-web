# Unslop pass on articles and guides (December 14, 2026)

A wording review of the site's 9 articles and 5 guides, looking for phrasing that reads as machine-written. Nothing here is live. Design and layout are unchanged.

## Where the text lives, and what that means

- **13 of the 14 pieces are published from the Story Room**, not from this repository. The site copies them in at each daily rebuild (`data/story-room-cache.json`), so editing them here would be overwritten the next morning. The files in this folder are plain-text copies with the suggested edits applied. To use an edit, change the same sentence in the Story Room and republish.
- **The Twelve Steps guide** is built from this repository, so its edits are made directly: `helpers/steps-glance.json` (the Step cards) and the intro sentence in `templates/theme-guides/twelve-steps.mjs`.

To see exactly what changed, compare the first commit on this branch (the untouched snapshot) with the second (the edits).

## What was left alone

- Quotations from Al-Anon literature, Al-Anon's own wording (the Three Cs, Step wording, slogans, "Keep coming back"), and the site's pull quotes.
- Safety, overdose and hotline text.
- Members' own stories: *Learning to Trust* (Celina R), *One Day at a Time* (Lance T), Lance W's story in *The Line I Kept Moving*, and Lance W's first-meeting account. These read like real people and are kept word for word, typos included.
- *The Stories We Tell Ourselves* already reads like a person; only its one-line summary changed.

## Patterns found

- **"It's not X, it's Y" constructions**: "Recognizing this doesn't mean you no longer love them. It means…" / "doesn't mean anything goes… What it does is…". Rewritten as plain statements.
- **Inflated or stock wording**: "a different lens", "total authority", "your best alarm systems", "subtle metamorphosis", "unshakeable source of inner security", "Finding Universal Connection", "Utilizing", "Explore how…", "A practical guide to…", "A welcoming, practical introduction…".
- **Emphasis by capitals and absolutes**: "Boundaries are NOT ultimatums", "Resentment almost always signals…".
- **Title Case headings** in the Boundaries guide only; changed to sentence case like the other guides.
- **The Twelve Steps cards** had the most of this (the "Label: inflated sentence" pattern on all 36 points). All 36 were rewritten in plain words with the same meaning.

## Slogans and one-liners: kept, with placement suggestions

Neal's call (December 14): slogan-style lines and pithy one-liners are a deliberate style, in keeping with Al-Anon's slogans, so they stay word for word. The only suggestion is where each sits. A line set apart, or used to open a section, reads like a slogan; the same line at the end of a paragraph that has just said the same thing reads like a recap.

| Page | Line | Now | Suggested spot |
|---|---|---|---|
| Surrender | "Surrender means giving up the unwinnable fight—a battle that was never yours to begin with." | Its own paragraph after the Three Cs list | Pull quote between the Three Cs and "What changes when you let go" |
| Detachment | "The blanket asked her to give neither her back nor her night's rest—just a little kindness." | Last line of the blanket story | Pull quote right after the story; keep "She had found a way…" as the story's last line |
| Letting Go | "Letting go doesn't leave me with nothing to do. It brings me back to what's actually mine." | Under the Mine/Theirs box | Leave as is: it closes the box, which works like a pull quote already |
| Letting Go | "The Worry Loop. A familiar cycle. A heavy cost." | Label on the worry-loop graphic | Leave as is: a graphic's label is the natural home for a slogan |
| Letting Go | "The loop promises control. What it produces is vigilance, guilt, and exhaustion." | Under the graphic, after its caption | Drop the caption or this line, since both sum up the graphic; keep whichever you like better |
| Finding Help | "That moment is where practice begins." | End of a paragraph | Leave as is: it needs the sentence before it, so it can't stand alone as a pull quote |
| Finding Help | "The day held more than its hardest moment." | End of the evening questions | Leave as is: it's the last line of the evening routine and lands there |
| Voices from the Grave | "This is a path to peace." | Last line of the article | Leave as is; Lance's closing line |

## Plain fixes made along the way

- Surrender: "as you try to manage to manage the fallout" (repeated words).
- Understanding the Disease: the summary line appeared twice; the first paragraph began "of us grew up…" (a missing word; "Many" is a guess); invisible zero-width characters removed.
- Finding Help: "records of popular Al-Anon speakers… listen later" now reads "recordings… listen to later".
- Twelve Steps: Step Six's card title "Entirely Ready for Character Removal" is now "Entirely Ready to Have Defects Removed".

## Spotted, not changed

- *The Line I Kept Moving* is by Lance W, but its reflection box said "Jeff's story." Fixed separately in pull request #2, together with the missing "Many".
- *Who Am I Behind the Mask?* said "first honest look at myself" twice in a row; the second now reads "Then I told my sponsor what I had written."
