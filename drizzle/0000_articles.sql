CREATE TABLE `articles` (
  `slug` text PRIMARY KEY NOT NULL,
  `title` text NOT NULL,
  `body` text NOT NULL,
  `cover` text NOT NULL,
  `photos` text NOT NULL,
  `created_at` text NOT NULL,
  `request_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `articles_request_id_unique` ON `articles` (`request_id`);
--> statement-breakpoint
CREATE INDEX `articles_created_at_idx` ON `articles` (`created_at`);
