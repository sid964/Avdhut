# Concept Lab — seven-book depth pass

The existing branch had 1,977 concepts across five books, and 600 broad topic entries across the other seven. The seven newly expanded indexes preserve their original topic IDs and array positions, then append stable, distinct concept IDs. The five original book files are unchanged.

| Book | Previous | Note sub-concepts | Additional source terms | Current |
|---|---:|---:|---:|---:|
| Abnormal Psychology (Butcher et al.) | 90 | 165 | 77 | 332 |
| Social Psychology (Branscombe & Baron) | 71 | 155 | 66 | 292 |
| Cognitive Psychology (Sternberg & Sternberg) | 71 | 150 | 92 | 313 |
| Biopsychology (Pinel & Barnes) | 100 | 212 | 151 | 463 |
| Psychology (Ciccarelli & White) | 89 | 169 | 213 | 471 |
| ICD-11 CDDR (WHO) | 74 | 64 | 164 | 302 |
| A Short Textbook of Psychiatry (Ahuja) | 105 | 125 | 186 | 416 |
| **Seven-book total** | **600** | **1,040** | **949** | **2,589** |

Full catalogue: **4,566** concepts (previously 2,577). Added 1,989 entries. The expansions include 44 newly authored diagrams and 400 references to relevant original study-note illustrations; six entries have both, for 438 expanded lessons with at least one illustration.

## Approach and reproducibility

The privately supplied Markdown versions were examined for chapter structure, key terms, glossary entries and diagnostic headings. Existing original note points were selected where a standalone named concept had a source match. Additional concepts are concise original explanations of terms found in the supplied files. The source and term search strings are retained in the curated manifests in `scripts/concept-expansions/`; note points use their original chapter, topic and point indexes. The uploaded Markdown, excerpts, scanned pages and textbook illustrations are not included. On the new original explanations, a normalised contiguous ten-word comparison with the private source found no matches. This is a screening check, not a comprehensive copyright or subject-matter review.

Existing topic keys and numeric Concept Lab positions are unchanged. Source-reviewed entries link to the closest actual study-note topic, not a fictitious exact paragraph; the interface labels these as related notes rather than claiming an exact in-reader definition. A page reference is used only for an existing study-note point. Direct-source items have edition/chapter references instead of guessed page numbers. Ahuja's 7th edition is historical and its old classification terminology is identified as such. ICD-11 summaries are not complete diagnostic criteria or clinical advice. OCR can be imperfect: terms with no reliable match were omitted instead of invented.

An expansion manifest can be rebuilt without the private source files:
```sh
node scripts/build-concepts.cjs --notes-book abnormal-psychology-butcher
```
The existing build script rebuilds the other seven as appropriate after the original five. All index files remain lazy-loaded, and the service worker version changes to warm the new files. The user-provided archive contains more books, but this pass does not claim to complete Task 23's full textbook verification or change its checking labels.

## Verification

The automated suite passed (328/328). The expanded-concept tests check that the original notes are preserved, expansion IDs are unique, index entries correspond to generated lessons, exact existing parent links resolve, notes-derived explanations equal their original note points, and drawings have valid metadata. All source search terms in the 949 source-reviewed entries were located in the private Markdown. The underlying OCR is uneven, and these are concept-level study explanations rather than line-by-line textbook verification. Browser verification with Playwright was unavailable because the Chromium executable is absent from the environment. No deployment or PR was made.
