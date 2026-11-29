const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const settings = require('./settings');

const KEYS = { shots: 'shotsFolder', videos: 'videosFolder' };

function fallback(kind) {
  return path.join(app.getPath(kind === 'shots' ? 'pictures' : 'videos'), kind === 'shots' ? 'UGM_Image' : 'UGM_Video');
}

function folder(kind) {
  return settings.get()[KEYS[kind]] || fallback(kind);
}

function ensure(kind) {
  const dir = folder(kind);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

module.exports = { KEYS, folder, ensure };
