# Photograph replacement register

Branch `photos/modern-replacements-1`, first small set, 28 December 2026. Rebased onto main at
`114ce9a` (the hero-arrival fix and the removal of the map panel) before the final build, so the
stamp below is computed over the fixed site, not over the one the branch started from.
Nothing here is published. The archival plate is never deleted or overwritten: each
replacement is a new record in `data.js`, the old record keeps its own fields and is
marked `retired` with a `retired_note` naming its replacement, and both carry the link
(`replaces` on the new record, `retired_note` on the old).

## 1. What was replaced

| # | Old record | New record | Where on the site | Place | Scene |
|---|---|---|---|---|---|
| 1 | `img:gov-hama-matson` (Matson collection, 1898–1946) | `img:gov-hama-norias-2023` | `/gov/hama` — page hero | Hama governorate | The norias on the Orontes, with the stone embankment and the bridge |
| 2 | `img:gov-homs-matson` (Matson collection, c. 1900–1920) | `img:gov-homs-krak-2018` | `/gov/homs` — page hero | Homs governorate | Krak des Chevaliers on its rocky edge, seen from the plain |
| 3 | `img:citadel-1867-hero` (Maison Bonfils, 1867) | `img:citadel-entrance-2021` | `/landmark/aleppo-citadel` — page hero (the layered hero) | Aleppo, the citadel | The outer gate tower and the eight-arched bridge from below the mound |

## 2. The evidence for each replacement

### 1. Hama — the norias, 2023

- **Capture date:** 25 August 2023, from the file's EXIF (`DateTimeOriginal 2023-08-25 07:33:47`). Verified.
- **Location:** the file carries coordinates 35.131919 N, 36.755261 E, which fall on the Orontes inside Hama. The uploader's description reads "نهر العاصي والنواعير في مدينة حماة" (the Orontes and the norias in the city of Hama). Categories: `Norias of Hama`, `Wiki Loves Earth 2024 in Syria`. Verified.
- **Source:** https://commons.wikimedia.org/wiki/File:إطلالة_بانورامية_على_العاصي.jpg
- **Photographer:** Abdullah Fetnah.
- **Licence:** CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0). Attribution required, share-alike. The site already publishes CC BY-SA 4.0 photographs with the same credit shape.
- **Credit line as the site renders it:** "التصوير: Abdullah Fetnah | المستودع الرقمي: Wikimedia Commons | الترخيص: CC BY-SA 4.0 · 2023-08-25"
- **Why this one:** it is the subject the governorate page is about (the norias are Hama's documented emblem), photographed at the water level where the wheels stand, in daylight, at 4000 × 3000. The only other post-2019 file in `Category:Norias of Hama` is the same uploader's set.
- **Rendition:** `assets/hama_norias-1600.webp`, 1600 × 900, cut 16:9 from the original (4000 × 2250, offset 330 px from the top), recorded in the record's `crop_ar`.

### 2. Homs — Krak des Chevaliers, 2018

- **Capture date:** 2 February 2018, from the file's EXIF (`2018-02-02 16:45:37`). Verified.
- **Location:** the file carries coordinates 34.754383 N, 36.292519 E, which are the castle itself. Verified.
- **Source:** https://commons.wikimedia.org/wiki/File:Krak_des_Chevaliers_2018.jpg
- **Photographer:** Bassel Khabbaz.
- **Licence:** CC BY-SA 4.0. Same terms as above.
- **Credit line:** "التصوير: Bassel Khabbaz | المستودع الرقمي: Wikimedia Commons | الترخيص: CC BY-SA 4.0 · 2018-02-02"
- **Why this one:** the retired 2008 hero of this page was the castle from the hills; this is the same subject from the plain, later, at 2698 × 3372, and the castle is unmistakable in it. It is the governorate's documented monument, not a generic Syrian scene.
- **Renditions:** `assets/krak_khabbaz-wide-1600.webp` (1600 × 900) and `assets/krak_khabbaz-tall-800.webp` (800 × 1000, the phone source), both cut from the portrait original and recorded in `crop_ar`.

### 3. Aleppo — the citadel entrance, 2021

- **Capture date:** 22 October 2021. The camera stamped it into the frame (`2021/10/22 08:43`). The file's own metadata says 27 May 2023, and the two disagree; the record states the stamped date and says so in its `basis` field. Partially verified, and the disagreement is published rather than smoothed over.
- **Location:** the file is the citadel's entrance, with the eight-arched bridge and the glacis; it sits in `Category:Ancient City of Aleppo` and the uploader's description names the 1213 tower and the bridge. No coordinates on the file. Verified by the subject itself.
- **Source:** https://commons.wikimedia.org/wiki/File:The_citadel_of_Aleppo_entrance.jpg
- **Photographer:** Sonia-Ibrahim.
- **Licence:** CC BY-SA 4.0.
- **Credit line:** "التصوير: Sonia-Ibrahim | المستودع الرقمي: Wikimedia Commons | الترخيص: CC BY-SA 4.0 · 2021-10-22"
- **Why this one:** it photographs the same thing the 1867 plate does, from the same side of the mound, which makes the swap honest rather than a change of subject: the page still opens on the gate and its bridge, as it does now, only in the present.
- **Rendition:** `assets/aleppo_citadel_2021-wide-1600.webp`, 1600 × 900. The camera's date stamp sat at the lower right; it went with the cut edge (1564 × 880 of 1787 × 1005). Recorded in `crop_ar`, so the crop is not silent.
- **Note on the layered hero:** the five parallax planes are unchanged in shape and factor, so the hero behaves exactly as before. Checked in the rendered page.

## 3. Slots left empty, and why

- **`gov:raqqa` hero** (currently the Bell plate, 1909). Two 2026 uploads of the Euphrates at Raqqa are licensed (CC BY-SA 4.0, عبدالرحمن العايد; طارق مناديلي), and both were opened. The first is a snapshot through a bridge railing with a road barrier across the lower third; the second is a hazy lake at sunset with no landmark in it. Neither is a sensible picture of the place, so the slot keeps its plate. What it would take: a 2020s photograph of the city or of the Baghdad Gate itself, licensed, from a photographer who names the site.
- **The remaining six period-plate governorate heroes** — `gov:quneitra` (1929), `gov:daraa` (1938), `gov:suwayda` (1938), `gov:latakia` (1934–39), `gov:aleppo` (c. 1900–1920), and the three period plates on `gov:rif-dimashq` (1905), `gov:idlib` (1905), `gov:deir-ez-zor` (1909). Not attempted in this set: the method is one small set first. The searches done so far found nothing that passes both the licence and the fit test; the next pass starts from the categories named in section 4.
- **The documentary features are not touched:** the Viollet 1908 plate set, the three before/after films (1934→2006, 1938→2010, 1987→2006) and the 1938/1934 comparison images. They are historical documents with their own records, not stand-ins for a missing modern photograph. If the authority wants those gone too, that is a separate decision about the site's content, not a photograph swap.

## 4. Method and what the next set starts from

Each candidate was checked in four steps: the Commons file record (licence, author, capture date, description), the category it sits in, the pixels themselves at 1200 px, and then the site's own render at 1440 × 1000. Files that failed the pixel or fit test were dropped, not substituted.

Categories and searches that yielded nothing usable for the remaining slots, so the next pass does not repeat them: `Category:Raqqa`, `Category:Khalid ibn al-Walid Mosque`, `Category:Quneitra`, `Category:As-Suwayda`, `Category:Shahba`, `Category:Qanawat`, `Wiki Loves Earth 2024/2025/2026 in Syria`, `Wiki Loves Monuments 2024/2025 in Syria`, and the year categories `2022–2026 in Aleppo|Homs|Hama|Latakia`.

## 5. How to check it

```
git checkout photos/modern-replacements-1
node tools/assets-build.js      # 73 files, no missing, no stray
node tools/i18n-build.js        # regenerates l10n.js with the English names
node tools/stamp.js             # v=ec820a73086f
```
The three pages were rendered from the branch at 1440 × 1000 and read: the hero, its caption, its credit line and the record disclosure are in place on each.
