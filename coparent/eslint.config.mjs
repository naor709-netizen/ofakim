import coreWebVitals from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const eslintConfig = [
  ...coreWebVitals,
  ...typescript,
  {
    ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'],
  },
  {
    rules: {
      // Every load() in this app awaits before it touches state, so the
      // setState lands in a microtask rather than in the effect body. The
      // React Compiler cannot see through the useCallback boundary to prove
      // that, and flags the load-on-mount pattern as a cascading render.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];

export default eslintConfig;
