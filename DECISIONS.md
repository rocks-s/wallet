# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: `amount` is `Float` / `DOUBLE PRECISION`.

I store and return amounts as JavaScript `number` values backed by Prisma's
`Float` / PostgreSQL `DOUBLE PRECISION`. I chose this because the project
scope is limited to at most two decimal places, all arithmetic is rounded at
boundaries with `Math.round(x * 100) / 100`, and the simpler end-to-end type
matches the existing template and tests. An exact `DECIMAL(18, 2)` version
would usually display the same README numbers, but it would require converting
between Decimal, number and GraphQL types and would add avoidable machinery.
I would change this if financial precision or auditing became a broader
requirement; then I would use database and application decimal types.


## Primary keys and seed data

Chosen: `SERIAL` ids.

The seed inserts explicit ids from 1, 101 and 401 for users, accounts and
transactions. PostgreSQL sequences therefore must be advanced beyond the seed
maxima before ordinary inserts; the migration
`20261212000000_sequences/migration.sql` does this with
`pg_get_serial_sequence` and `setval`. I chose this explicit seed format
because it makes examples and GraphQL mutations predictable. I also validate
it by checking the first new transaction id after migration.


## Balance and available

Chosen: COMPLETED rows contribute to balance; unresolved HELD outgoing rows reduce available (`src/wallet/wallet.service.ts`)

`COMPLETED` rows alone add or subtract balance. `HELD` rows do not change
balance, and a HELD outgoing transaction reduces `available` until it has a
resolved child or is explicitly failed/cancelled. `parent_id` identifies the
resolution, so HELD rows with a child are not counted twice. For example,
Alice's account 101 has a HELD 300.00 transfer transaction 22 and an unresolved
HELD 25.00 transaction 25 with a failed child 26; because the example treats
resolved holds as already closed, the available balance also needs the
unresolved hold calculation in the account implementation. I consider a
refund or chargeback a separate completed transaction whose account direction
determines whether it contributes income or expense.


## Monthly stats

Chosen: UTC ISO calendar months (`YYYY-MM`), COMPLETED transactions, separate income/expense totals and currency-specific account aggregates (`src/wallet/wallet.service.ts`)

I cut months by converting `createdAt` to UTC and taking the ISO `YYYY-MM`
prefix. This makes report boundaries deterministic across replicas and avoids
machine-local timezone settings. `income` is a completed transaction whose
account is `accountToId`, while `expense` is one whose account is
`accountFromId`; outgoing and incoming legs of a transfer therefore count as
expense and income on the two sides. Transfers between accounts of the same
user also appear in both account totals, and cross-currency accounts are
summarized independently. I do not convert currencies or combine balances
from different currencies into a single number.


## Mutations and concurrency

Chosen: per-account promise chains in each replica plus nginx `ip_hash` client pinning (`src/wallet/account-lock.service.ts`, `nginx.conf`)

I serialize mutations involving the same account within one Node.js process,
and nginx pins an IP client to the same replica. This prevents simultaneous
withdrawals from one pinned client from overdrawing an account in the normal
application path. I deliberately do not use database advisory or `SERIALIZABLE`
locks because the project conventions avoid the retry and deadlock complexity
of those approaches. The solution is not a universal distributed lock: clients
behind changing IP addresses or external traffic bypassing the pinning can
reach different replicas. If that topology is required, I would move the
serialization and balance check to one database transaction or a Redis lock.


## Nested data in GraphQL

Chosen: one Prisma `findFirst` with accounts plus incoming and outgoing relations; the aggregate is computed in TypeScript (`src/wallet/wallet.service.ts`)

The `UserService.getUser(name)` call loads the user, its accounts, and both
transaction relations in one aggregate-oriented Prisma operation. It does not
use field resolvers or DataLoader, because each GraphQL client query asks for
the full wallet. Balance, available and monthly statistics are calculated from
those in-memory relation rows, so the README query makes no separate database
call for each account or month. Prisma may use its own batched SQL internally,
but the application has only one user lookup path and no per-field database
round trips.


## Database initialization

Chosen: every application replica runs `npx prisma migrate deploy` before startup; Prisma migration locking coordinates concurrent starts (`Dockerfile`, `docker-compose.yml`)

Both replicas execute `prisma migrate deploy` before starting NestJS. Prisma
tracks applied migrations and coordinates migration-state access, so starting
more than one replica is safe for this schema and does not require a separate
migration container. I would prefer a dedicated migration one-off job for a
larger deployment, and I would keep migration containers running only until
completion; for this assignment, replica startup is simpler and fully
reproducible. A failed migration prevents that replica from listening.


## Dockerfile

Chosen: a single Node 24 Alpine image containing the full Prisma toolchain and built application, with migrations executed at container start (`Dockerfile`)

The image contains source files, generated and committed Prisma client code,
Node dependencies, `make`, OpenSSL and the compiled `dist` directory. Prisma
is retained in the runtime image because migrations execute at container
start. I chose one stage so debugging and operation remain simple; the image
is larger and starts more slowly than a minimal runtime image, but the
tradeoff is that no build step or separate migration image is needed during
deployment. I would split build and runtime stages if image size or startup
latency became more important.


## Template conventions

Chosen: NestJS/CQRS, code-first GraphQL, Prisma, 3917, one-stage Docker, two replicas and the project wallet rules are kept (`AGENTS.md`, `.claude/skills/*/SKILL.md`)

I kept NestJS modules, CQRS command/query buses, code-first Apollo GraphQL,
Prisma and the project-specific port and Docker conventions because they make
backend behavior consistent across the repository. I kept the account lock,
balance cache and 30-second TTL rules rather than introducing a separate
microservice layout. I did not add field resolvers or database Decimal types,
because both would add machinery for this wallet's small aggregate. I consider
this a deliberate tradeoff for task simplicity; the conventions can be
revisited when wallet complexity increases.


## What I delegated

Chosen: implementation, formatting, tests and local seed-result calculation were delegated to the coding agent; final runtime Docker verification remains environment-dependent

I defined the requirements and repository conventions, and I delegated the
mechanical implementation, TypeScript formatting, lint/build/test checks,
Docker configuration and README/DECISIONS factual entries to the coding agent.
I verified the GraphQL behavior, mutation ids and two-replica container setup
through build, test, Docker and GraphQL checks. I review the generated code
and decisions rather than assuming tool output is correct. I would also run
`make up` and query every affected mutation in a fresh environment before any
real release.
