-- Apply once to an existing MySQL database before deploying the updated API.
-- Back up the database first. Existing item rows stay unassigned until mapped
-- to their intended vendor.

ALTER TABLE items
  ADD COLUMN vendor_id INT NULL,
  ADD CONSTRAINT FK_items_vendor_id
    FOREIGN KEY (vendor_id) REFERENCES vendors(vendor_id) ON DELETE CASCADE;

ALTER TABLE vendors
  ADD COLUMN notification_preferences JSON NULL;

UPDATE vendors v
INNER JOIN users u ON u.user_id = v.user_id
SET v.notification_preferences = u.notification_preferences
WHERE u.notification_preferences IS NOT NULL;

ALTER TABLE users
  DROP COLUMN notification_preferences;
