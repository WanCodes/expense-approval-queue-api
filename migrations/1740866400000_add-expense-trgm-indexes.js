/**
 * Enable trigram indexes for ILIKE '%term%' search on employee/merchant.
 *
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.sql(`
    CREATE EXTENSION IF NOT EXISTS pg_trgm;

    CREATE INDEX IF NOT EXISTS idx_expenses_employee_name_trgm
      ON expenses USING GIN (employee_name gin_trgm_ops);

    CREATE INDEX IF NOT EXISTS idx_expenses_merchant_trgm
      ON expenses USING GIN (merchant gin_trgm_ops);
  `);
};

/**
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.down = (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_expenses_employee_name_trgm;
    DROP INDEX IF EXISTS idx_expenses_merchant_trgm;
  `);
};
