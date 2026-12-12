# Wallet

NestJS + Prisma + GraphQL + Docker wallet API.

## Start

```bash
make up
```

The stack exposes GraphQL at `http://localhost:3917/graphql`, runs PostgreSQL,
nginx and two replicas of the application.

```bash
make down
```

## Query

```graphql
query {
  user(name: "Alice") {
    name
    accounts {
      currency
      balance
      available
      transactions { amount createdAt }
    }
    monthlyStats { month income expense count }
  }
}
```

## Mutations

```graphql
mutation {
  deposit(accountId: 101, amount: 10.25) { id amount status createdAt }
}

mutation {
  withdraw(accountId: 101, amount: 5.50) { id amount status createdAt }
}

mutation {
  transfer(fromAccountId: 101, toAccountId: 102, amount: 25.00) {
    id amount status createdAt
  }
}
```

## Seed query results

These results were captured by executing `Query.user` through nginx at
`http://localhost:3917/graphql` against the PostgreSQL seed data. The stack
was running with two application replicas.

### Alice

```json
{
  "name": "Alice",
  "accounts": [
    {"currency":"USD","balance":5723.68,"available":5423.68},
    {"currency":"USD","balance":501.23,"available":301.23},
    {"currency":"EUR","balance":972.62,"available":972.62},
    {"currency":"GBP","balance":0,"available":0}
  ],
  "monthlyStats": [
    {"month":"2025-12","income":2500.1,"expense":0,"count":1},
    {"month":"2026-01","income":3550.4,"expense":1265.66,"count":8},
    {"month":"2026-02","income":1238.77,"expense":1272.3,"count":14},
    {"month":"2026-03","income":3020.79,"expense":564.6,"count":6},
    {"month":"2026-12","income":0,"expense":9.97,"count":1}
  ]
}
```

### Bob

```json
{
  "name": "Bob",
  "accounts": [
    {"currency":"USD","balance":620.57,"available":560.57},
    {"currency":"EUR","balance":309.4,"available":309.4},
    {"currency":"EUR","balance":150,"available":116.67}
  ],
  "monthlyStats": [
    {"month":"2026-01","income":1800,"expense":250,"count":2},
    {"month":"2026-02","income":785,"expense":775.25,"count":5},
    {"month":"2026-03","income":60.1,"expense":539.88,"count":9},
    {"month":"2026-04","income":400,"expense":400,"count":2}
  ]
}
```

### Charlie

```json
{
  "name": "Charlie",
  "accounts": [
    {"currency":"USD","balance":1047.23,"available":1047.23},
    {"currency":"GBP","balance":0,"available":0}
  ],
  "monthlyStats": [
    {"month":"2026-01","income":1250,"expense":77.77,"count":3},
    {"month":"2026-02","income":0,"expense":245,"count":2},
    {"month":"2026-03","income":120,"expense":0,"count":1}
  ]
}
```

The live query also returns each account's complete `transactions` array.
