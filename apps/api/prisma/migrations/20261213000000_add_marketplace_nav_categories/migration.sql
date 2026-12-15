-- Add the product categories that appear in the marketplace navigation so
-- listings created from the sell flow always reference real database rows.
INSERT INTO "Category" (
  "id", "slug", "nameEn", "nameAm", "icon", "sort", "isActive", "createdAt", "updatedAt"
)
VALUES
  ('a6f69dc7-3795-4bc6-a2ea-d441035d03b1', 'books-media', 'Books & Media', 'መጻሕፍት እና ሚዲያ', 'books', 7, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('be710e1a-07d6-4bd0-9826-d8ab3897a057', 'hobbies-collectibles', 'Hobbies & collectibles', 'የትርፍ ጊዜ እና ስብስቦች', 'hobbies', 8, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('69cb1525-c7de-4a07-b055-c7d04a11ad13', 'sports', 'Sports', 'ስፖርት', 'sports', 9, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO UPDATE SET
  "nameEn" = EXCLUDED."nameEn",
  "nameAm" = EXCLUDED."nameAm",
  "icon" = EXCLUDED."icon",
  "sort" = EXCLUDED."sort",
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
