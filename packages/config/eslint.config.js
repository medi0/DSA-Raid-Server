// Shared ESLint base config, per 09_Tech_Stack.md §6.14.
// Extended by every app/package. Import-boundary rules for module
// write-isolation (06_System_Architecture.md §4.2, 10_Project_Structure.md §11.4)
// are added in apps/api/eslint.config.js, since they are API-module-specific.
export default [
  {
    rules: {
      "no-unused-vars": "warn"
    }
  }
];
