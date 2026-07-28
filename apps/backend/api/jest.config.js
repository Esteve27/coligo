/**
 * Configuration Jest du backend ColiTrip.
 *
 * Le backend ne disposait d'aucune infrastructure de test (aucun `*.spec.ts`,
 * aucun runner). Cette configuration minimale permet d'écrire des tests
 * unitaires TypeScript sur la logique métier critique (autorisations,
 * transitions de statut, calculs) via ts-jest.
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: 'src',
  moduleFileExtensions: ['ts', 'js', 'json'],
  testRegex: '.*\\.spec\\.ts$',
  // Les entités TypeORM utilisent les décorateurs : ts-jest s'appuie sur le
  // tsconfig du projet (experimentalDecorators + emitDecoratorMetadata).
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/../tsconfig.json',
        isolatedModules: true,
      },
    ],
  },
};
