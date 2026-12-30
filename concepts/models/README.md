# Concept Lab models

One compressed mesh per model (`<name>.mesh`), read by `concept-scene.js`. The pictures in `../icons` are renders of the same models: `<name>.webp` is the icon and stands in where 3D is not available; `<name>-turn.webp`, for the models on the front page, is a strip of 16 views.

Which models each concept opens with is written in `scripts/concept-models.txt`. In the lab, anatomy keeps its natural colours and every other object is shown in stone, graphite and steel (`STUDY` in `concept-scene.js`).

Most models were made for PsychDesk. These use published anatomy, reduced and recoloured:

| Model | Source | Licence |
| --- | --- | --- |
| `heart`, `ear`, `voice`, `memory`, and the inner parts, cerebellum and brainstem of `brain` | BodyParts3D, © 2008 The Database Center for Life Science | CC BY-SA 2.1 Japan, https://creativecommons.org/licenses/by-sa/2.1/jp/ |
| `split`, and the two halves of `brain` | Cortical surfaces from Niivue, © 2021 Niivue | BSD 2-Clause, https://github.com/niivue/niivue/blob/main/LICENSE |
| `globe` | Natural Earth, through world-atlas | Public domain |

The adapted BodyParts3D models, and the pictures of them, are shared under the same CC BY-SA 2.1 Japan licence.

## File format

Gzip around: a 4-byte header length, a JSON header (`view`: the best yaw and pitch in degrees, `v`: points, `i`: indices, `w`: bytes per position step, `parts`: object, material, points, indices), then the data as byte planes. Positions are stored as steps from the previous point in units of 1/32000, normals as signed bytes, then one byte per point for how much light reaches it. Each index is stored as its distance back from the newest point.
