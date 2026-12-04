import { readFile, writeFile } from 'node:fs/promises';

// Serialized widget order, excluding sockets. UI-only widgets occupy null slots.
const widgets = new Map(Object.entries({
  SaveImage: ['filename_prefix'], CheckpointLoaderSimple: ['ckpt_name'],
  CLIPTextEncode: ['text'], EmptyLatentImage: ['width', 'height', 'batch_size'],
  KSampler: ['seed', null, 'steps', 'cfg', 'sampler_name', 'scheduler', 'denoise'],
  VAEEncode: [], VAEDecode: [], LoadImage: ['image', null],
  ImageScaleToTotalPixels: ['upscale_method', 'megapixels', 'resolution_steps'],
  SaveVideo: ['filename_prefix', 'format', 'codec'], GetImageSize: [],
  ResolutionSelector: ['aspect_ratio', 'megapixels', 'multiple'],
  VAELoader: ['vae_name'], VAEDecodeAudio: [], KSamplerSelect: ['sampler_name'],
  BasicScheduler: ['scheduler', 'steps', 'denoise'], SamplerCustomAdvanced: [], BasicGuider: [],
  UNETLoader: ['unet_name', 'weight_dtype'], CLIPLoader: ['clip_name', 'type', 'device'],
  RandomNoise: ['noise_seed', null], CreateVideo: ['fps', 'bit_depth', 'color_space', 'chroma_subsampling', 'codec'],
  MiniMaxH3ImageToVideo: ['prompt', 'width', 'height', 'length'],
  ComfyMathExpression: ['expression'], PrimitiveFloat: ['value'],
  LoraLoaderModelOnly: ['lora_name', 'strength_model'], ComfySwitchNode: ['switch'],
  PrimitiveInt: ['value', null], PrimitiveBoolean: ['value'],
}));

export function convertWorkflow(graph) {
  const api = Object.create(null);
  const warnings = [];
  const definitions = new Map((graph.definitions?.subgraphs ?? []).map(d => [d.id, d]));

  // First create nodes and expand instances. Then resolve wires, so UI node
  // order does not affect the result (including wires between two instances).
  function expand(g, prefix = '', ancestors = new Set()) {
    const inputs = new Map();
    const outputs = new Map();
    const ports = [];
    const exits = [];
    const key = (id, slot) => id + '/' + slot;
    for (const node of g.nodes) {
      if (['MarkdownNote', 'Note'].includes(node.type)) continue;
      const id = prefix + node.id;
      const def = definitions.get(node.type);
      if (def) {
        if (ancestors.has(def.id)) throw new Error('Recursive subgraph: ' + id);
        const child = expand(def, id + ':', new Set([...ancestors, def.id]));
        let widget = 0;
        def.inputs.forEach((port, i) => {
          const set = child.ports[i];
          if (['STRING', 'INT', 'FLOAT', 'BOOLEAN', 'COMBO'].includes(port.type)) {
            const value = node.widgets_values?.[widget++];
            if (value !== undefined) set?.(value);
          }
          const slot = node.inputs?.findIndex(input => input.name === port.name);
          if (slot >= 0) inputs.set(key(node.id, slot), set);
        });
        child.exits.forEach((source, slot) => outputs.set(key(node.id, slot), source));
        continue;
      }
      const args = Object.create(null);
      const sockets = node.inputs ?? [];
      let names = widgets.get(node.type);
      if (!names) {
        const warning = 'Unknown node ' + node.type + ' (' + id + '), inferring widget order from inputs';
        warnings.push(warning);
        console.error(warning);
        names = sockets.filter(s => s.widget || s.link == null).map(s => s.name);
      }
      names.forEach((name, i) => {
        const value = node.widgets_values?.[i];
        if (name && value !== undefined) args[name] = value;
      });
      sockets.forEach((s, i) => inputs.set(key(node.id, i), value => { args[s.name] = value; }));
      api[id] = { class_type: node.type, inputs: args };
    }
    for (const link of g.links) {
      const [, from, slot, to, target] = Array.isArray(link) ? link :
        [link.id, link.origin_id, link.origin_slot, link.target_id, link.target_slot];
      const source = outputs.get(key(from, slot)) ?? [prefix + from, slot];
      if (to === g.outputNode?.id) {
        exits[target] = source;
        continue;
      }
      const set = inputs.get(key(to, target));
      if (!set) throw new Error('Missing input socket ' + prefix + key(to, target));
      if (from === g.inputNode?.id) {
        (ports[slot] ??= []).push(set);
      } else {
        set(source);
      }
    }
    return { ports: ports.map(group => value => group.forEach(set => set(value))), exits };
  }
  expand(graph);
  return { api, warnings };
}

if (import.meta.main) {
  try {
    const [, , source, dest] = process.argv;
    if (!source || !dest) throw new Error('Usage: node workflow-to-api.mjs <ui.json> <api.json>');
    const { api } = convertWorkflow(JSON.parse(await readFile(source, 'utf8')));
    await writeFile(dest, JSON.stringify(api, null, 2) + '\n');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
