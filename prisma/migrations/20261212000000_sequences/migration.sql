SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM users;
SELECT setval(pg_get_serial_sequence('accounts', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM accounts;
SELECT setval(pg_get_serial_sequence('transactions', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM transactions;
