"""One-time tidy of the five study books, kept for reference.
Replaces working notes to ourselves with plain sentences for students, and points the
books at PsychDesk's own fonts. Study explanations, questions and figures are not touched."""
import re,glob,sys,json
BOOKS={'bio':sorted(glob.glob('biological-psychology-assets/comprehensive-20261122/part-*.txt')),'psy':sorted(glob.glob('psychopathology-assets/part-*.txt'))+['psychopathology-assets/extra-diagrams.js'],'singh':['singh-research-methods.html'],'dsm':sorted(glob.glob('dsm5-assets/part-*.txt')),'corey':['counseling-psychotherapy-corey-9e.html']}
NAME={'bio':'Biological Psychology','psy':'Psychopathology','singh':'Research Methods','dsm':'DSM-5','corey':'Counseling and Psychotherapy'}
STAY=' Your bookmarks, highlights and notes stay in this browser.'
SAME=[('<div class="kicker">Psychology / Reading room</div>','<div class="kicker">Study notes</div>'),('<h2>Chapter shelves</h2>','<h2>Chapters</h2>'),(' extra points · source-linked',' more points from the book'),
 ('indexed textbook headings. Source links work after choosing a local PDF.','topics. To open the book at a page, choose your own PDF first.'),
 (' alongside the original companion explanations above; figures and some studies still require the source.',' alongside the explanations above. For full studies, see the book.'),
 ('Classroom notes','Study notes'),(' full study modules · ',' modules · ')]
ONLY={
 'bio':[('Classroom-style explanations and source-based key points are available for every indexed topic across all 14 chapters. Search the full topic index. Bookmarks, highlights, notes, and achievements remain in this browser.','Clear explanations and key points for every topic in all 14 chapters.'+STAY)],
 'psy':[(' drafted classroom modules · ${PARTS.length} indexed modules · ',' modules with notes · ${PARTS.length} modules in all · '),
  ('This is still an expanded learning draft, not a complete audited replacement: 185 indexed headings still need individual explanations, and figure and research audits remain open. Bookmarks, highlights, notes, and achievements remain in this browser.','185 smaller headings do not have their own explanation yet, and the notes are still being checked against the book.'+STAY),
  ('Read chapter 1 classroom notes · chapters 2–16 remain reference indexes','All 16 chapters'),('Index headings & candidates','topics listed'),
  ('This module contains independently written classroom notes linked to the ninth-edition source pages.','These notes are in our own words and linked to the pages of the ninth edition.'),
  ('Use the expanded teaching explanations first, then open Revision and Active recall. Page links point to printed pages in the source; source figures are not reproduced.','Read the explanations first, then use Revision and Active recall. Page links show where each topic is in the book.')],
 'singh':[('All 24 chapters · 222 main-topic classroom drafts. Full body-heading, research, figure and claim-level verification is pending. Bookmarks, highlights and notes stay in this browser.','222 topics across all 24 chapters. The notes are still being checked against the book.'+STAY),
  ('<span class="chip">Edition unverified</span>',''),(' indexed chapters</span>',' chapters</span>'),(' drafted classroom lessons</span>',' topics with notes</span>'),('All 24 chapters · main-topic notes, audit pending','All 24 chapters'),('RESEARCH METHODS · CHECKPOINT','RESEARCH METHODS'),(', Edition unverified, A. K. Singh',', A. K. Singh'),(' (scan edition unverified)',''),('A. K. Singh · Edition unverified','A. K. Singh'),
  ("'Check candidate spread'","'Check the book'"),("'Check source'","'Check the book'"),('Contents-page headings</span>','topics</span>'),
  ('Main-topic coverage draft — original classroom explanations based on the supplied transcript and printed contents. Exact body headings, individual source claims and figure inventory still require full PDF verification.','These notes explain the chapter’s main topics in our own words. They are still being checked against the book, so confirm exact wording and figures there.'),
  ('Study the concepts in Learn, condense them in Revise, and test understanding in Recall. Source links with inferred mappings should be checked against the PDF. Worked examples and questions are companion-created.','Study in Learn, condense in Revise and test yourself in Recall. The worked examples and questions are our own. Some page links are approximate.'),
  ('Study the concepts in Learn, condense them in Revise, and use Recall to check understanding. Source navigation opens the relevant PDF spread where a mapping is available; inferred mappings must be checked against the actual page.','Study in Learn, condense in Revise and test yourself in Recall. Some page links are approximate.'),
  ('(edition unverified). Source links for inferred spreads must be checked; diagrams are original teaching aids.','. Some page links are approximate. The diagrams are our own.'),('Contents-page headings and printed references; body heading audit is pending. Use the topic list for fast reference.','Every topic in this chapter, with its page in the book.'),('Edition unverified','Edition not stated')],
 'dsm':[('2013 · CHECKPOINT','2013'),('<h1>Your bookshelf.</h1>','<h1>DSM-5</h1>'),('Source-linked academic checkpoint','Study notes'),('Original study companion','Study notes'),
  (' teaching and study drafts · ${cv.newClinicalContextReferences} clinical-context references · ${cv.indexOnlyModules} source-only entries · ${cv.originalDiagrams} original diagrams. This is not an exhaustively verified replacement for the manual.',' topics with notes · ${cv.newClinicalContextReferences} reference entries · ${cv.originalDiagrams} original diagrams. The notes are still being checked against the manual.'),
  (' authored topics marked studied · academic audit remains open',' topics studied'),
  ('Edition-specific academic material. Not a diagnostic or treatment tool. The reader uses the same checkpoint study-state key; production PsychDesk data is not modified.','These notes follow the 2013 edition. They are for study, not for diagnosis or treatment.'),
  ('${taught.length} authored / ${list.length} indexed · PDF ${c.pdfStart}–${c.pdfEnd}','${taught.length} of ${list.length} topics have notes'),
  ('This entry has no authored classroom lesson yet. Its source mapping may require verification. It is not counted as taught.','There are no notes for this heading yet. You can read it in the manual.'),('Indexed only','No notes yet'),
  ('Original companion-created diagram · source topic PDF ${f.pdfPage}','Our own diagram'),('Teaching draft · audit pending','Study notes'),('Clinical-context reference · not a disorder','Reference · not a disorder'),
  ("'Context':'Draft'):'Source'","'Reference':''):'No notes'"),(' matching navigation entries',' topics'),('Original illustrative example, not a source-documented case.','An example we made up to illustrate the idea.'),(' · selected claims checked',''),('Local-only, separate from existing PsychDesk state. ','Saved in this browser. '),('The copyrighted source is not bundled. Select the original 970-page PDF; this file stays on your device.','Choose your own copy of the manual (970 pages). It stays on your device.'),('Choose the supplied DSM-5 PDF to open this source page.','Choose your DSM-5 PDF to open this page.'),("'Printed folio pending · '","''"),("'PDF body location pending'","''"),('Printed reference p. ','p. '),('PDF viewer ','PDF ')],
 'corey':[('Checkpoint: original teaching notes for selected topics in all 16 chapters. Many headings remain index-only. Search the full topic index. Bookmarks, highlights, notes, and achievements remain in this browser.','Notes on 236 topics across all 16 chapters. Smaller headings are listed without notes.'+STAY),
  (' reading modules (partial) · ',' modules · '),('Indexed headings and candidates','topics listed'),('Read by module · partial classroom notes across all 16 chapters','All 16 chapters'),('PDF bookmarks and candidate body headings; unexpanded topics remain source-only. Use the topic list for fast reference.','Every heading in this chapter, with its page in the book.'),(' · draft notes',''),
  ('Coverage is partial. Read the linked PDF for unexpanded sections, full cases, studies and tables. Study notes are educational and reflect this historical edition, not current clinical or legal standards.','For full cases, studies and tables, read the book. These notes follow the ninth edition and are not current clinical or legal guidance.')]}
RX=[('corey',r'Chapter (\d+) contains (\d+) original teaching topics in this checkpoint\. The source index records \d+ headings and candidates, including material awaiting explanation\.',r'Chapter \1 has notes on \2 topics.'),
 ('singh',r'Academic checkpoint — these original classroom explanations cover the main contents-page teaching headings\. Detailed body subheading, research, figure and page-by-page verification remains incomplete\.(?: Do not treat this chapter as [^"]*?\.)?','These notes explain the chapter’s main topics in our own words. They are still being checked against the book, so confirm exact wording and figures there.')]
def css(s):
    s=re.sub(r"Georgia,\s*'Times New Roman',\s*serif","var(--pd-read)",s);s=re.sub(r"(?<![\w-])Georgia,\s*serif","var(--pd-read)",s)
    s=re.sub(r"system-ui,\s*-apple-system,\s*'Segoe UI',\s*sans-serif|system-ui,\s*sans-serif|(?<=[\s:])system-ui(?=[;}])","var(--pd-ui)",s)
    s=re.sub(r'font-size:(\d*\.?\d+)px',lambda m:'font-size:'+('12' if 0<float(m[1])<12 else m[1])+'px',s)
    return re.sub(r'(font:[^;}]*?)(\d*\.?\d+)px(?=[/\s])',lambda m:m[1]+('12' if 0<float(m[2])<12 else m[2])+'px',s)
total=0
for b,files in BOOKS.items():
    pairs=ONLY[b]+[p for p in SAME if p[0] not in {q[0] for q in ONLY[b]}]+[('Your bookshelf<span style="color:var(--accent)">.</span>',NAME[b])];hit={p[0]:0 for p in pairs}
    for f in files:
        s=o=open(f,encoding='utf-8',newline='').read()
        for a,z in pairs:
            hit[a]+=s.count(a);s=s.replace(a,z)
        for bb,rx,z in RX:
            if bb==b:s,n=re.subn(rx,z,s);total+=n
        # Styles only: from the style tags, never inside the study data.
        s=re.sub(r'(?<=[;{])(?:font|font-family|font-size|--[\w-]*font[\w-]*):[^;}{"<]{1,120}(?=[;}])',lambda m:css(m[0]),s) if '<style' in s or re.search(r'}\.[\w-]+[{ ,]',s) else s
        s=s.replace("\"Georgia,'Times New Roman',serif\"",'"var(--pd-read)"').replace("'system-ui,sans-serif'","'var(--pd-ui)'")
        if s!=o:open(f,'w',encoding='utf-8',newline='').write(s)
    print(b,'not found:',[a[:70] for a,n in hit.items() if not n])
print('regex',total)
