# PsychDesk Part 2 — implementation report (1 January 2027)

## Scope and delivery

Repository: sid964/psychdesk. Working branch: `claude/fix-student-friction`. The branch was at 7d46f05 when this work started, with Part 1 commits 27add66 (reading place by topic) and 7d46f05 (dictionary/timeline meaning display). The other Part 1 work was not present on that branch. Work proceeded without waiting, as requested. Changes were pushed with an expected-head check; main remained at 0b4bde998de1f795b0fa40943191968612779a2b. No PR was opened and no live deployment was triggered. The functional implementation through the practice follow-up is 1ab8629b5548d4d2d4192cb70b5ef925917149a1.

## Seven-task checklist

| Task | Implementation status | Verification and limits |
| --- | --- | --- |
| 17 Today/home | Implemented | Uses existing chapter-resume links, core due-card selection, logged Focus sessions and configured goal; hides irrelevant items; refreshes on reader return and data changes. Physical scroll restoration and account-specific reading-place sync depend on Part 1 and need browser/account checks. |
| 18 Unified search | Implemented | Book topic index covers twelve books; concept index loads only when searched, with personal notes/cards queried from the active browser record. Keyboard, button, grouped results and book-to-search navigation implemented. Exact-topic deep links use Part 1's route. Browser verification pending. |
| 19 Practice test | Implemented | 2,767 existing question/answer entries across twelve books; book/chapter selection, count, timer, reveal, right/wrong marking, results and deduplicated saving. Part 1 question-to-card helper was absent, so the same safe core save/commit path and existing card schema are used. Chapter-level recall questions link to their part rather than inventing a topic. |
| 20 Optional syllabus | Implemented | Five courses, progress checkboxes and exam dates, default hidden; existing preference snapshot and backup path; 40 syllabus items linked to 68 exact book topics. Those links supplement the matching syllabus component, not necessarily the entire item. |
| 21 Concept Lab | Implemented | Seven books added one at a time and pushed separately. Original diagrams are reused by reference from the existing study notes. No new model scenes were invented; the original five books retain their 3D scenes and diagrams. |
| 22 Startup performance | Implemented (static measurement) | 45 direct startup scripts versus 57 immediately before optimization; 628,590 bytes versus 859,938 bytes. Deferred features are cached in the background after the application shell is installed. Browser load/ready timing and complete offline warm-up still need verification. |
| 23 Textbook verification | Blocked | No matching full textbook copy was available in the selected workspace, saved files search or connected Drive title search. All four checking labels remain unchanged. |

## Concept Lab and practice bank

| Book | Concepts | Practice entries | Added in this task |
| --- | ---: | ---: | --- |
| Biological Psychology (Kalat) | 448 | 168 | Existing |
| Psychopathology (Barlow, Durand & Hofmann) | 589 | 631 | Existing |
| Tests, Measurements and Research Methods in Behavioural Sciences (Singh) | 222 | 222 | Existing |
| DSM-5 | 428 | 856 | Existing |
| Theory and Practice of Counseling and Psychotherapy (Corey) | 290 | 290 | Existing |
| Abnormal Psychology (Butcher et al.) | 90 | 90 | b6e143c |
| Social Psychology (Branscombe & Baron) | 71 | 71 | 41b6ef9 |
| Cognitive Psychology (Sternberg & Sternberg) | 71 | 71 | 37275d8 |
| Biopsychology (Pinel & Barnes) | 100 | 100 | 02eb837 |
| Psychology (Ciccarelli & White) | 89 | 89 | 83c9efb |
| ICD-11 CDDR (WHO) | 74 | 74 | c0b0a93 |
| A Short Textbook of Psychiatry (Ahuja) | 105 | 105 | b77d3ef |
| **Total** | **2,577** | **2,767** | **600 new concepts** |

Previous total: 1,977; increase: 600 (30.3%). All seven newer books had usable original topic notes. Their 632 existing original diagrams are loaded from the study-note JSON; no new textbook figures or fabricated explanations were introduced. Older chapter/part-level recall arrays are referenced by offsets, not duplicated into the new practice index. Identical questions/answers are deduplicated when a session is constructed and cards are saved.

## Performance

Direct JS entrypoints were counted in the actual index.html and file sizes measured from the corresponding Git revisions. This excludes CSS, browser cache/runtime transfer behavior, and dynamically loaded scripts, so it is not equivalent to the brief's network measurement.

| Metric | Original 0b4bde9 | Immediately before Task 22 | Final |
| --- | ---: | ---: | ---: |
| Direct script files | 55 | 57 | 45 |
| Direct uncompressed script bytes | 829,122 | 859,938 | 628,590 |
| Time until home visible, 1.6 Mbps / 150 ms / 4× CPU | Not measured here | Not measured here | Not measured here |
| Time until interface ready, same conditions | Not measured here | Not measured here | Not measured here |

The post-Part-2 starting payload was reduced by 231,348 bytes (26.9%) and 12 files (21.1%). Dictionary/timeline, Concept Lab, practice code, Syllabus, References and Board load in dependency order on demand. The practice index itself is fetched when setup is opened. No framework or new service was introduced. The user-reported 2.3s/8s baseline remains unverified; no final speed estimate is presented as a measurement. Offline background caching includes 1,203 additional existing reader/concept asset paths, plus previously listed secondary files. Completion depends on connection and local cache capacity.

## Verification and outstanding checks

- All 328 Node tests passed (including source consistency, persistence, lazy dependency order, offline path existence, existing model integrity, and the new question-reference checks). The style bundle was regenerated and the shared notes generation was checked. A stale legacy biological concept chunk-size metadata value was reconciled; existing figure offsets were unchanged.
- Browser reproduction, live accessibility, screenshots at 1280×800 and 390×844 and throttled timings could not be performed: Playwright's browser executable was unavailable, the installed Chromium wrapper pointed to a missing executable, and the cloud browser could not connect to the local preview. No screenshots were fabricated.
- Real Google sign-in/Firestore/Drive were not tested. Before deployment, take a backup and verify the same notes, cards, highlights, reading positions and timer data in guest and signed-in usage; older backups should restore; try two tabs and a second device. Confirm syllabus date/progress persistence across sign-out/in, card scheduling from Part 1, private search results, exact reader links, focus timer completion and guest/private data isolation. Test keyboard-only, dark/light, reduced motion, mobile layout, offline cold navigation after secondary caching, and an actual throttled browser audit.
- Because only two Part 1 commits preceded this work, the combined 23-task project cannot be called complete. Tasks 17–22 have implementations on this branch, Task 23 is blocked, and Part 1 integration and real-browser regression testing remain to be verified.

## Source copies still needed

Provide privately (not in the public repository) the full copies of:

1. Barlow, Durand & Hofmann — Psychopathology, 9th edition.
2. A. K. Singh — Tests, Measurements and Research Methods in Behavioural Sciences, the edition used by the current companion.
3. American Psychiatric Association — DSM-5, 2013 edition (not DSM-5-TR).
4. Gerald Corey — Theory and Practice of Counseling and Psychotherapy, 9th edition.

A PDF or complete readable private copy for each exact edition is required. No checking label has been cleared. A different Research Methods title does not substitute for Singh.

## Syllabus matches

These are links to existing book-topic headings, not claims that the linked notes cover an entire multi-part syllabus item. Uncertain items remain unlinked.

### Cognitive Processes (PSY-MJ-101)

- **Definition, nature and scope** — [What cognitive psychology is and its philosophical roots](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch01-m01&topic=cognitive-psychology-sternberg-6e-ch01-what-cognitive-psychology-is-and-its-philosophical-roots)
- **History and methods** — [Research methods](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch01-m01&topic=cognitive-psychology-sternberg-6e-ch01-research-methods)
- **Applications: AI and cognitive maps** — [Cognitive maps](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch07-m01&topic=cognitive-psychology-sternberg-6e-ch07-cognitive-maps)
- **Attention: types, bottleneck, automatic/controlled processing, integration, signal detection and Stroop effect** — [Signal detection and vigilance](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch04-m01&topic=cognitive-psychology-sternberg-6e-ch04-signal-detection-and-vigilance); [Automatic and controlled processes](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch04-m01&topic=cognitive-psychology-sternberg-6e-ch04-automatic-and-controlled-processes); [Selective attention](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch04-m01&topic=cognitive-psychology-sternberg-6e-ch04-selective-attention)
- **Perception: top-down, bottom-up, computational model and Gestalt** — [Bottom-up theories](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch03-m01&topic=cognitive-psychology-sternberg-6e-ch03-bottom-up-theories); [Top-down theories](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch03-m01&topic=cognitive-psychology-sternberg-6e-ch03-top-down-theories)
- **Concepts: categorization and formation** — [Concepts and categories](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch08-m01&topic=cognitive-psychology-sternberg-6e-ch08-concepts-and-categories)
- **Language structure: phonology, syntax, semantics and pragmatics** — [Components of words and sentences](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch09-m01&topic=cognitive-psychology-sternberg-6e-ch09-components-of-words-and-sentences); [Syntax and meaning](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch09-m01&topic=cognitive-psychology-sternberg-6e-ch09-syntax-and-meaning)
- **Speaking, reading and writing: speech errors, access routes, working and long-term memory** — [Slips and metaphors](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch10-m01&topic=cognitive-psychology-sternberg-6e-ch10-slips-and-metaphors); [Reading](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch09-m01&topic=cognitive-psychology-sternberg-6e-ch09-reading); [Working memory](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch05-m01&topic=cognitive-psychology-sternberg-6e-ch05-working-memory)
- **Bilingualism and second-language acquisition: proficiency, vocabulary and grammar** — [Bilingualism](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch10-m01&topic=cognitive-psychology-sternberg-6e-ch10-bilingualism)
- **Problems: nature, cycle, types, obstacles and aids** — [The problem-solving cycle](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch11-m01&topic=cognitive-psychology-sternberg-6e-ch11-the-problem-solving-cycle); [Obstacles and aids](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch11-m01&topic=cognitive-psychology-sternberg-6e-ch11-obstacles-and-aids)
- **Algorithms, heuristics, means-end analysis, computer simulation and analogy** — [Heuristics and biases](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch12-m01&topic=cognitive-psychology-sternberg-6e-ch12-heuristics-and-biases); [Well-structured problems](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch11-m01&topic=cognitive-psychology-sternberg-6e-ch11-well-structured-problems)
- **Creativity: definition and stages** — [Creativity](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch11-m01&topic=cognitive-psychology-sternberg-6e-ch11-creativity)
- **Reasoning types and factors influencing decision making** — [Deductive reasoning](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch12-m01&topic=cognitive-psychology-sternberg-6e-ch12-deductive-reasoning); [Inductive reasoning](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch12-m01&topic=cognitive-psychology-sternberg-6e-ch12-inductive-reasoning); [Classical decision theory](../cognitive-psychology-sternberg-6e.html#read=cognitive-psychology-sternberg-6e-ch12-m01&topic=cognitive-psychology-sternberg-6e-ch12-classical-decision-theory)

### Psychometrics (PSY-MJ-102)

- **Tests: definition, characteristics and classification** — [Meaning of Test in Psychology and Education](../singh-research-methods.html#read=singh-tmrms-c02-m01&topic=singh-tmrms-c02-m01-t01); [Classification of Tests](../singh-research-methods.html#read=singh-tmrms-c02-m01&topic=singh-tmrms-c02-m01-t02); [Characteristics of a Good Test](../singh-research-methods.html#read=singh-tmrms-c02-m01&topic=singh-tmrms-c02-m01-t03)
- **Steps in test construction** — [General Steps of Test Construction](../singh-research-methods.html#read=singh-tmrms-c02-m01&topic=singh-tmrms-c02-m01-t04)
- **Testing ethics and copyright** — [Ethical Issues in Psychological Testing](../singh-research-methods.html#read=singh-tmrms-c02-m01&topic=singh-tmrms-c02-m01-t06)
- **Item difficulty, discrimination and characteristic curve** — [Item Difficulty](../singh-research-methods.html#read=singh-tmrms-c04-m01&topic=singh-tmrms-c04-m01-t03); [Index of Discrimination](../singh-research-methods.html#read=singh-tmrms-c04-m01&topic=singh-tmrms-c04-m01-t05); [The Item Characteristic Curve (ICC) and Item Response Theory](../singh-research-methods.html#read=singh-tmrms-c04-m01&topic=singh-tmrms-c04-m01-t12)
- **Reliability: concepts, types and standard errors of measurement** — [Meaning of Reliability](../singh-research-methods.html#read=singh-tmrms-c05-m01&topic=singh-tmrms-c05-m01-t02); [Methods (or Types) of Reliability](../singh-research-methods.html#read=singh-tmrms-c05-m01&topic=singh-tmrms-c05-m01-t03); [Standard Error of Measurement](../singh-research-methods.html#read=singh-tmrms-c05-m01&topic=singh-tmrms-c05-m01-t05)
- **Validity: concepts, types, coefficient and error of estimate** — [Meaning of Validity](../singh-research-methods.html#read=singh-tmrms-c06-m01&topic=singh-tmrms-c06-m01-t01); [Aspects of Validity](../singh-research-methods.html#read=singh-tmrms-c06-m01&topic=singh-tmrms-c06-m01-t02); [Statistical Methods for Calculating Validity](../singh-research-methods.html#read=singh-tmrms-c06-m01&topic=singh-tmrms-c06-m01-t04)
- **Norms: developmental, within-group and standard scores** — [Types of Norms and Test Scales](../singh-research-methods.html#read=singh-tmrms-c07-m01&topic=singh-tmrms-c07-m01-t03)
- **Clinical: MMPI, Rorschach and TAT** — [The Rorschach Test](../singh-research-methods.html#read=singh-tmrms-c11-m01&topic=singh-tmrms-c11-m01-t04); [Thematic Apperception Test (TAT)](../singh-research-methods.html#read=singh-tmrms-c11-m01&topic=singh-tmrms-c11-m01-t07)

### Statistics for Psychology (PSY-MJ-103)

- **Statistics: definition, nature, uses and measurement scales** — [Levels of Measurement (or Measurement Scales)](../singh-research-methods.html#read=singh-tmrms-c01-m01&topic=singh-tmrms-c01-m01-t03)
- **Percentiles, percentile ranks and Z-scores** — [Measures of Relative Position: Standard Scores](../singh-research-methods.html#read=singh-tmrms-c23-m01&topic=singh-tmrms-c23-m01-t03)
- **Probability and the normal distribution: properties and applications** — [Normal Curve](../singh-research-methods.html#read=singh-tmrms-c23-m01&topic=singh-tmrms-c23-m01-t02)
- **Correlation: conceptual understanding** — [Correlation and Regression](../singh-research-methods.html#read=singh-tmrms-c23-m01&topic=singh-tmrms-c23-m01-t07)
- **Linear regression** — [Major Terms and Issue in Correlation and Regression](../singh-research-methods.html#read=singh-tmrms-c23-m01&topic=singh-tmrms-c23-m01-t08)

### Research Methods in Psychology (PSY-RM-104)

- **Research meaning, types, basic concepts and ethics** — [Meaning and Characteristics of Scientific Research](../singh-research-methods.html#read=singh-tmrms-c15-m01&topic=singh-tmrms-c15-m01-t01); [Types of Research: Experimental and Nonexperimental](../singh-research-methods.html#read=singh-tmrms-c15-m01&topic=singh-tmrms-c15-m01-t07); [Ethical Problems in Research](../singh-research-methods.html#read=singh-tmrms-c15-m01&topic=singh-tmrms-c15-m01-t09)
- **Sampling techniques** — [Meaning and Types of Sampling](../singh-research-methods.html#read=singh-tmrms-c14-m01&topic=singh-tmrms-c14-m01-t01); [Methods of Drawing Random Samples](../singh-research-methods.html#read=singh-tmrms-c14-m01&topic=singh-tmrms-c14-m01-t07); [Stratified Random Sample](../singh-research-methods.html#read=singh-tmrms-c14-m01&topic=singh-tmrms-c14-m01-t09)
- **Primary and secondary data; selecting collection methods** — [Methods of Data Collection](../singh-research-methods.html#read=singh-tmrms-c12-m01&topic=singh-tmrms-c12-m01-t01)
- **APA-style research proposals and reports** — [Structure or Format of a Research Report (Style Manual)](../singh-research-methods.html#read=singh-tmrms-c24-m01&topic=singh-tmrms-c24-m01-t02); [Preparing a Research Proposal](../singh-research-methods.html#read=singh-tmrms-c24-m01&topic=singh-tmrms-c24-m01-t06)
- **Important research-design concepts** — [Meaning and Purpose of Research Design](../singh-research-methods.html#read=singh-tmrms-c21-m01&topic=singh-tmrms-c21-m01-t01)
- **Principles and functions of experimental designs** — [Basic Principles of Experimental Design](../singh-research-methods.html#read=singh-tmrms-c21-m01&topic=singh-tmrms-c21-m01-t03)
- **Between-group designs** — [Between-subjects Design](../singh-research-methods.html#read=singh-tmrms-c21-m01&topic=singh-tmrms-c21-m01-t06)
- **Within-group designs** — [Within-subjects Design](../singh-research-methods.html#read=singh-tmrms-c21-m01&topic=singh-tmrms-c21-m01-t08)
- **Psychophysical and psychological scaling** — [Distinction Between Psychophysical and Psychological Scaling Methods](../singh-research-methods.html#read=singh-tmrms-c13-m01&topic=singh-tmrms-c13-m01-t01); [Psychophysical Scaling Methods](../singh-research-methods.html#read=singh-tmrms-c13-m01&topic=singh-tmrms-c13-m01-t02); [Psychological Scaling Methods](../singh-research-methods.html#read=singh-tmrms-c13-m01&topic=singh-tmrms-c13-m01-t06)
- **Single-case designs and small-n research** — [Basic Designs of Single-Subject Experimental Research](../singh-research-methods.html#read=singh-tmrms-c16-m01&topic=singh-tmrms-c16-m01-t03); [Small N Design: Nature and Historical Perspectives](../singh-research-methods.html#read=singh-tmrms-c16-m01&topic=singh-tmrms-c16-m01-t08)
- **Quasi-experiments: non-equivalent control, regression-discontinuity, cohort and time series** — [Quasi-Experimental Designs](../singh-research-methods.html#read=singh-tmrms-c21-m01&topic=singh-tmrms-c21-m01-t14)
- **Definition and scope of qualitative research** — [Meaning and Essential Features of Qualitative Research](../singh-research-methods.html#read=singh-tmrms-c22-m01&topic=singh-tmrms-c22-m01-t01)
- **Interviews, focus groups, ethnography and participant observation** — [Interview](../singh-research-methods.html#read=singh-tmrms-c12-m01&topic=singh-tmrms-c12-m01-t03); [Difference Between Participant Observation and Nonparticipant Observation](../singh-research-methods.html#read=singh-tmrms-c12-m01&topic=singh-tmrms-c12-m01-t06)

### Sports Psychology (PSY-EL-108)

- **Spectators: types and effects on performance** — [Effects of others on performance](../social-psychology-branscombe-baron-14e.html#read=social-psychology-branscombe-baron-14e-ch11-m01&topic=social-psychology-branscombe-baron-14e-ch11-effects-of-others-on-performance)

Total: 40 syllabus items, 68 linked notes. All other items intentionally remain unlinked.
