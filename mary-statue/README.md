# Expectant Mary: a speaking 3D statue (three.js)

A 3D model of the expectant Virgin Mary statue (blue gown, cream mantle, pink sash, a dove
in her right hand, her left hand on her belly). By default the page shows the 3D-scan model
`models/mary-painted.glb`, painted to match the reference photos. A lighter statue built
entirely in code is also included (`?model=procedural`). While she speaks, her mouth opens and closes: the jaw drops, the
lower lip moves and the mouth opening and teeth show. The movement follows the rhythm of
speech; it does not try to match real mouth shapes. She also blinks, breathes and nods
gently while talking.

## Run it

The page uses ES modules, so open it through a web server rather than as a `file://` path:

```bash
cd mary-statue
npx http-server -p 8080
```

Then open <http://localhost:8080>. three.js is included in `vendor/`, so the page works offline.

## Files

| File | What it is |
|---|---|
| `index.html` | Demo page: script box, voice picker, speed/pitch, recorded-voice upload, camera views, captions |
| `mary-statue.js` | The model and the `MaryStatue` class (scene, lights, camera, mouth, blinking) |
| `mary-voice.js` | `MaryVoice`: text-to-speech or audio playback, turned into a mouth-openness level |
| `mary-glb.js` | Loads the painted GLB and rigs its face: painted eyes, brows and lips, jaw movement, blinking |
| `models/mary.glb` | The original, uncoloured model (source for painting) |
| `models/mary-painted.glb` | The model with colours painted per vertex (gown, mantle, skin, hair, sash, dove, base) |
| `tools/paint_model.py` | Re-creates `mary-painted.glb` from `mary.glb` (Python 3 + numpy) |
| `vendor/` | three.js r170 and the add-ons it uses (MIT licence) |

## Use it on your own page

```html
<div id="mary" style="width:100%;height:600px"></div>
<script type="importmap">
{ "imports": { "three": "./vendor/three.module.min.js", "three/addons/": "./vendor/addons/" } }
</script>
<script type="module">
  import { MaryStatue } from './mary-statue.js';
  const mary = new MaryStatue(document.getElementById('mary'), { view: 'bust', model: 'models/mary-painted.glb' });
  await mary.ready; // the model has loaded

  // after a click (browsers only allow speech or sound after the visitor interacts):
  button.onclick = () => mary.speak('Peace be with you, my child.', { lang: 'en-US', rate: 0.9, pitch: 1.1 });
</script>
```

### API

| Call | Does |
|---|---|
| `mary.speak(text, { lang, voice, rate, pitch, volume })` | Speaks with the browser's voices. Long scripts are split into sentences. Returns a Promise that resolves when she finishes. |
| `mary.playAudio(urlOrBlob)` | Plays a recorded voice (mp3/wav/ogg…). The mouth follows its loudness, which looks the most natural. For a URL on another domain, that server must allow CORS. |
| `mary.voice.simulate(text)` | Moves the mouth for as long as the text would take to say, with no sound. |
| `mary.stop()` | Stops speaking. |
| `mary.setMouthOpen(0..1)` / `setMouthOpen(null)` | Drives the mouth yourself, for example from your own audio pipeline. `null` hands control back to the voice. |
| `mary.setView('face' \| 'bust' \| 'full')` | Camera presets. Visitors can also drag to orbit and scroll to zoom. |
| `mary.setFrameInsets(rightPx, bottomPx)` | Keeps her centred when your own UI covers part of the canvas. |
| `mary.voice.getVoices('vi')` | Lists the browser voices for a language. |
| `mary.voice.addEventListener('start' \| 'end' \| 'sentence', fn)` | Speaking events. `sentence` gives `{ index, text }`, which is useful for captions. |

If the browser has no voice for the language, or speech is blocked, she still "speaks"
silently for the right length of time, so the animation never stalls.

### Embed with an iframe

```html
<iframe id="mary" src="mary-statue/index.html?ui=0&view=bust" style="width:480px;height:640px;border:0"></iframe>
<script>
  const frame = document.getElementById('mary');
  frame.contentWindow.postMessage({ type: 'mary:speak', text: 'Hail, full of grace.', lang: 'en-US' }, '*');
  // also: { type: 'mary:audio', src }, { type: 'mary:stop' }, { type: 'mary:view', view: 'face' }
  // the frame posts back { type: 'mary:start' } and { type: 'mary:end' }
</script>
```

URL options: `model=procedural` shows the code-built statue instead of the GLB, `ui=0` hides the panel, `view=face|bust|full`, `captions=0` hides subtitles,
`script=...` fills in the script, `voice=<name>`, `lang=vi-VN`, and `autoplay=1` speaks the
script on the visitor's first click or tap.

## The painted model

The GLB came without colours. `tools/paint_model.py` splits each triangle into four, then labels
each region from its position and from what is visible from the front and the sides: gown,
mantle, skin, hair, sash, dove and stone base. It adds darker shading in the folds, like the
antique finish of the resin statue. Eyes, brows, lips and blush are not in the file. `mary-glb.js`
draws them on a canvas at runtime and projects them onto the face. When she speaks, the jaw is
lowered in the shader and the gap between the lips is drawn as the open mouth.

The region shapes and face positions are measured on this particular model (`FACE` in
`mary-glb.js`, the region rules in `paint_model.py`). A different model would need them measured again.

If the GLB cannot load, the page switches to the code-built statue automatically.

## Tips

- **Voice quality:** built-in voices differ by device. For a consistent, warm voice, record or
  generate an audio file once (with any text-to-speech service) and use `playAudio`.
- **Vietnamese or other languages:** pass `lang: 'vi-VN'` and pick a voice from
  `getVoices('vi')`. Most phones and Edge/Chrome on desktop include one.
- **Colours** are in `COLORS` at the top of `mary-statue.js`.
