import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transform as svgr} from '@svgr/core';
import {defineConfig, loadEnv, transformWithEsbuild} from 'vite';

const web = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(web, '..');
const shim = name => path.join(web, 'shims', name);

// Same job as react-native-svg-transformer does for Metro.
const svgComponents = {
  name: 'svg-components',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('.svg')) return null;
    const code = await svgr(
      fs.readFileSync(id, 'utf8'),
      {
        native: true,
        plugins: ['@svgr/plugin-svgo', '@svgr/plugin-jsx'],
        svgoConfig: {
          plugins: [
            {
              name: 'preset-default',
              params: {
                overrides: {
                  inlineStyles: {onlyMatchedOnce: false},
                  removeViewBox: false,
                  removeUnknownsAndDefaults: false,
                  convertColors: false,
                },
              },
            },
            {name: 'prefixIds', params: {prefix: path.basename(id, '.svg').replace(/\W/g, '')}},
          ],
        },
      },
      {filePath: id},
    );
    return transformWithEsbuild(code, id, {loader: 'jsx', jsx: 'automatic'});
  },
};

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, root, '');
  const define = {
    __DEV__: JSON.stringify(mode !== 'production'),
    global: 'globalThis',
  };
  const extensions = ['.web.tsx', '.web.ts', '.web.jsx', '.web.js', '.mjs', '.tsx', '.ts', '.jsx', '.js', '.json'];

  return {
    root: web,
    plugins: [svgComponents],
    define: {
      ...define,
      __MAPS_KEY__: JSON.stringify(env.GOOGLE_MAPS_API_KEY || ''),
    },
    resolve: {
      extensions,
      dedupe: ['react', 'react-dom'],
      alias: [
        {find: /^react-native$/, replacement: shim('react-native.js')},
        {find: /^react-native\/Libraries\/Utilities\/codegenNativeComponent$/, replacement: shim('codegen.js')},
        {find: /^react-native-svg$/, replacement: path.join(root, 'node_modules/react-native-svg/src/elements.web.ts')},
        {find: /^react-native-config$/, replacement: shim('config.js')},
        {find: /^react-native-linear-gradient$/, replacement: shim('linear-gradient.jsx')},
        {find: /^@react-native-community\/blur$/, replacement: shim('blur.jsx')},
        {find: /^@react-native-community\/geolocation$/, replacement: shim('geolocation.js')},
        {find: /^react-native-haptic-feedback$/, replacement: shim('haptic.js')},
        {find: /^react-native-otp-verify$/, replacement: shim('otp.js')},
        {find: /^react-native-maps$/, replacement: shim('maps.jsx')},
        {find: /^react-native-google-places-autocomplete$/, replacement: shim('places.jsx')},
        {find: /^react-native-keyboard-aware-scroll-view$/, replacement: shim('keyboard.js')},
        {find: /^react-native-vector-icons\/Ionicons$/, replacement: shim('ionicons.jsx')},
      ],
    },
    optimizeDeps: {
      esbuildOptions: {resolveExtensions: extensions, define, loader: {'.js': 'jsx'}},
    },
    server: {host: '127.0.0.1', port: 5173, strictPort: true, fs: {allow: [root]}},
  };
});
