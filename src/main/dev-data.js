const fs = require('node:fs');
const path = require('node:path');
const storage = require('./atomic-json');
const { sanitize } = require('./settings-validation');

function configureDevData(app, platform = process.platform) {
  if (app.isPackaged || platform !== 'win32') return null;
  const original = app.getPath('userData');
  const directory = path.join(app.getPath('home'), 'Aplicativos', 'UltraGMonitor-Teste', 'Dados');
  const target = path.join(directory, 'settings.json');
  fs.mkdirSync(directory, { recursive: true });
  let source = null;
  if (!fs.existsSync(target) && !fs.existsSync(`${target}.bak`)) {
    const candidates = [path.join(original, 'settings.json')];
    const packages = path.join(path.dirname(app.getPath('appData')), 'Local', 'Packages');
    try {
      for (const entry of fs.readdirSync(packages, { withFileTypes: true })) {
        if (entry.isDirectory()) candidates.push(path.join(packages, entry.name, 'LocalCache', 'Roaming', path.basename(original), 'settings.json'));
      }
    } catch { }
    const valid = candidates.flatMap(file => {
      const result = storage.read(file);
      const value = sanitize(result.value);
      if (!Object.keys(value).length) return [];
      try { return [{ file, value, modified: fs.statSync(result.recovered ? `${file}.bak` : file).mtimeMs }]; }
      catch { return []; }
    }).sort((a, b) => b.modified - a.modified);
    if (valid.length) {
      storage.write(target, valid[0].value);
      source = valid[0].file;
    }
  }
  app.setPath('userData', directory);
  return { directory, source };
}

module.exports = { configureDevData };
