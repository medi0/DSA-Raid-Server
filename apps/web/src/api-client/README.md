One file per backend resource group (08_API_Design.md §4), added as each
resource group's endpoints are built:
session.ts · roadmap.ts · progress.ts · habit.ts · achievements.ts ·
social.ts · profile.ts · settings.ts

Each imports request/response shapes from @dsa-raid/schemas — never
redefines them locally (09_Tech_Stack.md §6.1).
