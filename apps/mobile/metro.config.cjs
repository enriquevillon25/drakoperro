const { getDefaultConfig } = require('expo/metro-config');

// Expo detecta los workspaces, sin watchFolders ni aliases globales manuales.
module.exports = getDefaultConfig(__dirname);
