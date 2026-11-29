TRUNCATE expenses RESTART IDENTITY;

INSERT INTO expenses (amount, employee_name, merchant, category, status, expense_date) VALUES
  (12.99, 'Steve Kam', 'Starbucks', 'Meals', 'pending', '2026-01-20T09:15:00Z'),
  (22.99, 'John Smith', 'Uber', 'Travel', 'pending', '2026-01-23T14:40:00Z'),
  (32.99, 'Jane Doe', 'Amazon', 'Office Supplies', 'approved', '2026-01-25T11:05:00Z'),
  (42.99, 'Jim Beam', 'Hilton', 'Lodging', 'rejected', '2026-01-27T18:30:00Z');
