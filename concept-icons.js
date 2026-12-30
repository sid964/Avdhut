/* Which model stands for which chapter and experiment in the Concept Lab. Within a book no two
   chapters share one, and front matter has none. A single concept has a model only where the model
   is the thing itself: see scripts/concept-pictures.txt. */
(root=>{
 'use strict';
 const CHAPTERS=[
  'neuron synapse brain dna eye ear cradle moon apple molecule heart memory voice split',
  'book puzzle lens flask coil shield candle apple heart people pill mask split blocks memory scales',
  'gauge clipboard puzzle lens target compass curve chain brain mask iceberg eye scales dice globe spot hourglass sprout book blocks flask chat scatter voice',
  '- book shield blocks split scales candle coil chain iceberg puzzle heart apple cradle moon people dna dice pill memory mask spot clipboard neuron compass gauge globe lens flask - - - - - - - -',
  'book chat scales iceberg people compass sprout puzzle chain brain target globe voice blocks lens hourglass'].map(s=>s.split(' ').map(n=>n==='-'?'':n));
 const api={chapters:CHAPTERS,
  // The ten experiments, in order.
  labs:['neuron','synapse','memory','coil','scales','curve','scatter','target','puzzle','chain']};
 api.names=[...new Set([...CHAPTERS.flat().filter(Boolean),...api.labs])];
 root.PsychDeskConceptIcons=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
