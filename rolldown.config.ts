import { defineConfig } from 'rolldown';

export default defineConfig({
	input: { main: 'src/main.ts' },
	platform: 'neutral',
	external: [/^gi:\/\//, /^resource:\/\//, 'system'],
	output: {
		dir: 'dist',
		format: 'esm',
		comments: false,
		cleanDir: true,
	},
});
