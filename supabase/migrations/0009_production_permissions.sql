insert into erp.permission (resource, action)
select resource, action
from (values
  ('items', 'View'), ('items', 'Add'), ('items', 'Edit'),
  ('parties', 'View'), ('parties', 'Add'), ('parties', 'Edit'),
  ('units', 'View'), ('units', 'Add'), ('units', 'Edit'),
  ('categories', 'View'), ('categories', 'Add'), ('categories', 'Edit'),
  ('godowns', 'View'), ('godowns', 'Add'), ('godowns', 'Edit'),
  ('transporters', 'View'), ('transporters', 'Add'), ('transporters', 'Edit'),
  ('hsn', 'View'), ('hsn', 'Add'), ('hsn', 'Edit'),
  ('accounts', 'View'), ('accounts', 'Add'),
  ('users', 'View'), ('users', 'Add'), ('users', 'Edit'),
  ('dashboard', 'View'),
  ('gst', 'View'), ('gst', 'Edit'),
  ('stock', 'Add')
) as seed(resource, action)
on conflict (resource, action) do nothing;
