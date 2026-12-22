import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projectIcons, rankIcons } from './stack.mjs';

test('reads languages, paths and manifests, and ignores template code', () => {
  const icons = projectIcons({
    languages: { Dart: 90000, Kotlin: 120, 'C++': 40000 },
    paths: ['docker/Dockerfile', '.github/workflows/ci.yml', 'lib/Dockerfile.dart'],
    manifests: { 'pubspec.yaml': 'dependencies:\n  flutter:\n    sdk: flutter\n  sqflite: ^2.0.0\n' },
  });
  assert.deepEqual([...icons].sort(), ['dart', 'docker', 'flutter', 'githubactions', 'sqlite']);
});

test('a pure Dart package is not Flutter', () => {
  const icons = projectIcons({ languages: { Dart: 9000 }, paths: [], manifests: { 'pubspec.yaml': "environment:\n  sdk: '>=3.0.0'\n" } });
  assert.deepEqual([...icons], ['dart']);
});

test('ranks by total stars, then by number of projects', () => {
  const ranked = rankIcons([
    { stars: 5, icons: new Set(['ts', 'react']) },
    { stars: 0, icons: new Set(['react']) },
    { stars: 9, icons: new Set(['dart']) },
  ]);
  assert.deepEqual(ranked, ['dart', 'react', 'ts']);
});
