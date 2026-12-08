// Native metadata for a generic, inline-mesh 3MF package.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const escapeXml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
const metadata = (key, value) => `<metadata key="${escapeXml(key)}" value="${escapeXml(value)}"/>`;
const prusaMetadata = (type, key, value) =>
  `<metadata type="${type}" key="${escapeXml(key)}" value="${escapeXml(value)}"/>`;

/** Add slicer metadata to the supplied generic Core entries, without changing geometry. */
export function addNativeMetadata(files, template, objects, plateName) {
  if (
    !template ||
    !['bambu', 'prusa'].includes(template.vendor) ||
    !(template.settings instanceof Uint8Array)
  )
    throw new TypeError('Invalid native template');
  if (
    !files ||
    !(files['3D/3dmodel.model'] instanceof Uint8Array) ||
    !(files['[Content_Types].xml'] instanceof Uint8Array) ||
    !Array.isArray(objects)
  )
    throw new TypeError('Invalid 3MF entries or objects');
  for (let i = 0; i < objects.length; i++) {
    const object = objects[i];
    if (
      !object ||
      object.id !== i + 1 ||
      !Number.isInteger(object.triangles) ||
      object.triangles < 1 ||
      !Number.isInteger(object.slot) ||
      object.slot < 1
    )
      throw new TypeError('Invalid native object');
  }

  const bambu = template.vendor === 'bambu';
  const prefix = bambu ? 'BambuStudio' : 'slic3rpe';
  const namespace = bambu
    ? 'http://schemas.bambulab.com/package/2021'
    : 'http://schemas.slic3r.org/3mf/2017/06';
  const version = bambu ? '3mfVersion' : 'Version3mf';
  let model = decoder.decode(files['3D/3dmodel.model']);
  // The input is the Core XML produced by the plate exporter.
  if (!/<model\b/.test(model) || !/<resources\b/.test(model))
    throw new TypeError('Invalid Core model');
  model = model
    .replace(/<model\b/, `<model xmlns:${prefix}="${namespace}"`)
    .replace(
      /<resources\b/,
      `<metadata name="Application">${escapeXml(template.application)}</metadata><metadata name="${prefix}:${version}">1</metadata><resources`,
    );

  let config;
  if (bambu) {
    const identity = '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1';
    const objectXml = objects
      .map(
        (o) =>
          `<object id="${o.id}">${metadata('name', o.name)}${metadata('extruder', o.slot)}<part id="${o.id}" subtype="normal_part">${metadata('name', o.name)}${metadata('matrix', identity)}<mesh_stat face_count="${o.triangles}"/></part></object>`,
      )
      .join('');
    const instances = objects
      .map(
        (o) =>
          `<model_instance>${metadata('object_id', o.id)}${metadata('instance_id', 0)}${metadata('identify_id', o.id)}</model_instance>`,
      )
      .join('');
    config = `<?xml version="1.0" encoding="UTF-8"?><config>${objectXml}<plate>${metadata('plater_id', 1)}${metadata('plater_name', plateName)}${instances}</plate></config>`;
    files['Metadata/project_settings.config'] = template.settings;
    files['Metadata/model_settings.config'] = encoder.encode(config);
  } else {
    const objectXml = objects
      .map(
        (o) =>
          `<object id="${o.id}" instances_count="1">${prusaMetadata('object', 'name', o.name)}${prusaMetadata('object', 'extruder', o.slot)}<volume firstid="0" lastid="${o.triangles - 1}">${prusaMetadata('volume', 'name', o.name)}${prusaMetadata('volume', 'volume_type', 'ModelPart')}</volume></object>`,
      )
      .join('');
    config = `<?xml version="1.0" encoding="UTF-8"?><config>${objectXml}</config>`;
    files['Metadata/Slic3r_PE.config'] = template.settings;
    files['Metadata/Slic3r_PE_model.config'] = encoder.encode(config);
  }
  let contentTypes = decoder.decode(files['[Content_Types].xml']);
  if (!/<Default\b[^>]*\bExtension\s*=\s*["']config["']/i.test(contentTypes)) {
    if (!/<\/Types\s*>/.test(contentTypes)) throw new TypeError('Invalid content types');
    contentTypes = contentTypes.replace(
      /<\/Types\s*>/,
      '<Default Extension="config" ContentType="application/octet-stream"/></Types>',
    );
  }
  files['3D/3dmodel.model'] = encoder.encode(model);
  files['[Content_Types].xml'] = encoder.encode(contentTypes);
  return files;
}
