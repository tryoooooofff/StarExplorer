import { customType, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

// Opaque to the bridge: versioning & validation belong to the Rust codec.
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
});

export const pilots = pgTable('pilots', {
  token: uuid('token').primaryKey(),
  snapshot: bytea('snapshot').notNull(),
  updated: timestamp('updated', { withTimezone: true }).defaultNow().notNull(),
});
