/* Which model stands for which concept in the Concept Lab. The first rule that fits a title
   wins; a title that fits none takes the picture of its chapter. The models themselves are in
   concepts/models, and their pictures in concepts/icons. */
(root=>{
 'use strict';
 const RULES=[
  ['shield',/(physical|sexual|psychological|spouse|child|adult|elder) abuse|\bneglect, |violence|maltreat|assault|resilien|coping|immun|\baids\b|cancer|\bpain\b|chronic fatigue|somatic symptom|illness anxiety|conversion disorder|social support/i],
  ['neuron',/all.or.none/i],
  ['scales',/ethic|\blegal|health law|forensic|\bmoral|\brights\b|\bright to\b|insanity|civil commitment|criminal|competen(ce|cy)|confidential|informed consent|duty to|dangerousness|malpractice/i],
  ['neuron',/action potential|resting potential|\bneurons?\b|\baxons?\b|dendrit|\bglia|myelin|refractory|all.or.none|nerve impulse|denervation/i],
  ['dice',/sampling|probabilit|\bsamples?\b|randomi[sz]/i],
  ['curve',/normal (curve|prob|dist)|z.?scores?|percentil|standard scores?|standard deviation|\bnorms?\b|variance|statistical (test|analys|signif)/i],
  ['target',/\breliab|\bvalidity\b/i],
  ['synapse',/synap|transmitter|dopamin|serotonin|glutamat|\bgaba\b|reuptake/i],
  ['dna',/\bgen(e|es|etic|etics|ome)\b|heredi|heritab|chromosom|evolution|\btwins?\b|epigen|mutation/i],
  ['pill',/drug|medicat|pharmac|substance|alcohol|opioid|cannabis|stimulant|caffeine|nicotin|tobacco|cocaine|hallucinogen|inhalant|sedative|phencyclidine|addict|intoxicat|withdrawal(?! design)|antidepress|lithium|l-dopa|placebo|gambling|depressants|psychedelic/i],
  ['moon',/\bsleep|\bdream|insomn|circadian|narcolep|wakeful|nightmare|\brem\b|hypersomn|parasomn|endogenous rhythm|biological clock/i],
  ['apple',/\beating|obesity|\bweight|anorex|bulimi|\bbinge|\bhunger|\bthirst|digest|\bfood|\bpica\b|ruminat|feeding|\btaste\b/i],
  ['split',/schizo(?!typal pers|id pers)|psychotic|psychosis|delusion|hallucinations?\b|dissociat|depersonal|catatoni|(positive|negative|disorganized) symptoms/i],
  ['candle',/depressi(on|ve)|\bmood|bipolar|\bmania\b|\bmanic|hypomanic|suicid|\bgrief|bereave|dysthym|cyclothym|premenstrual/i],
  ['mask',/personality|narcissis|antisocial|histrionic|paranoid|avoidant|dependent personality|malinger|factitious|\bidentity|self-concept/i],
  ['chain',/conditioning|reinforc|extinction|punish|token econom|obsessive|compuls|\bocd\b|habituation|\btics?\b|tourette|hoarding|trichotill|excoriation|kleptomania|pyromania|exposure therap/i],
  ['memory',/neurocognitive/i],
  ['coil',/\bstress|anxi|panic|phobi|\bfears?\b|trauma|\bptsd\b|agoraphob|autonomic arousal|startle/i],
  ['memory',/memor|amnes|alzheim|dementia|neurocognitive|forgett|hippocamp|korsakoff|delirium/i],
  ['spot',/attention|\badhd\b|hyperactiv|consciousness|mindful|spatial neglect|self-awareness/i],
  ['blocks',/autis|intellectual (dis|dev)|learning disorder|neurodevelopment|\binfan|\bchild(ren|hood)?\b|enuresis|encopresis/i],
  ['ear',/hearing|auditor|\bears?\b|\bsounds?\b|cochlea|\bpitch\b|vestibular/i],
  ['eye',/\bvision|\bvisual|\beyes?\b|retina|colou?r\b|\bperception|blindsight|rods and cones|motion blind/i],
  ['voice',/\blanguage|speech|aphasia|dyslex|stutter|fluency|vocal/i],
  ['cradle',/\bmovements?\b(?! toward)|\bmotor|\bmuscle|reflex|parkinson|akathisia|dystonia|\btremor|huntington|dyskinesia/i],
  ['molecule',/hormon|endocrin|testoster|estrad|oxytocin|cortisol|insulin|sodium|biochem|blood.brain/i],
  ['iceberg',/unconscious(?!ness)|projective|inkblot|rorschach|thematic apperception|transference|free associat|psychoanal|psychodynam|freud|defen[cs]e mech/i],
  ['brain',/\bbrain|cortex|cortical|\blobes?\b|hemispher|basal ganglia|amygdala|hypothal|callosum|neuroimag|cerebell|cerebral|electroconvulsive|magnetic stimul/i],
  ['heart',/emotion|\blove|romantic|attachment|\bempath|sexual (dysfunction|desire|interest|arousal|response)|couple|marital|cardiovascular|heart|hypertension|orgasm|erectile|ejaculat/i],
  ['people',/\bfamil|(therapy|support) group|group (counsel|therap|work)|interperson|\bpeers?\b|\bsocial (interest|behavior|interaction|influence|skills)|sibling|birth order|alliance|therapeutic relationship|client.therapist|relationship between/i],
  ['globe',/cultur|multicult|society|diversity|spiritual/i],
  ['scatter',/correlat|regression|factor analy|multivariate|multidimensional|variables?\b/i],
  ['dice',/\bchance|type i\b|null hypoth/i],
  ['puzzle',/cognitive|\bbeliefs?\b|intelligen|integrat|eclectic|problem.solving|\bschemas?\b|a-b-c|irrational|rational emotive/i],
  ['compass',/existential|meaning of life|purposeful|\bgoals?\b|freedom|\bwdep|choice theory|quality world|responsib|value (decision|imposition)|planning and action/i],
  ['sprout',/actuali[sz]|personal growth|growth|motivational interviewing|mi spirit|changes? (process|talk)|stages of change|plasticity|new neurons|sprouting/i],
  ['hourglass',/\baging|older adult|old age|lifespan|\bcourse\b|prognosis|longitudinal|historical research|over time/i],
  ['book',/research (report|proposal)/i],
  ['gauge',/measurement|aptitude|achievement|\brating|\bitems?\b|\bitem\b|\bscales?\b|inventor|questionnaire|severity|\btests?\b/i],
  ['flask',/\bexperiment|research|laborator|single.subject|\bcontrol group/i],
  ['lens',/assessment|assessing|diagnosis|diagnosing|diagnostic|observation|interview|case stud/i],
  ['clipboard',/classif|\bcodes?\b|coding note|specifiers?\b|categor|\bdsm|recording procedures/i],
  ['book',/\breport|literature|glossary|summary and evaluation|introduction|\breferences/i],
  ['chat',/counseling|psychotherap|dialogue|silence|listening/i]];
 // One figure per chapter, in chapter order, for titles that name nothing of their own.
 const CHAPTERS=[
  'neuron synapse brain dna eye ear cradle moon apple molecule heart memory puzzle brain',
  'book puzzle lens flask coil shield candle apple shield clipboard pill mask split blocks memory scales',
  'gauge gauge gauge gauge target target curve gauge puzzle mask iceberg lens gauge dice flask flask hourglass flask book scatter flask chat curve book',
  'book book scales blocks split candle candle coil chain coil split shield apple blocks moon heart people chain pill memory mask clipboard clipboard cradle shield gauge globe mask lens book book globe clipboard clipboard clipboard people book',
  'book chat scales iceberg people compass sprout puzzle chain puzzle compass scales chat people puzzle chat'].map(s=>s.split(' '));
 const pick=(title,chapter,book)=>RULES.find(([,re])=>re.test(title))?.[0]||CHAPTERS[book]?.[chapter]||'book';

 const names=[...new Set([...RULES.map(r=>r[0]),...CHAPTERS.flat()])];
 const api={pick,names,chapters:CHAPTERS,
  // The ten experiments, in order.
  labs:['neuron','synapse','memory','coil','scales','curve','scatter','target','puzzle','chain']};
 root.PsychDeskConceptIcons=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
