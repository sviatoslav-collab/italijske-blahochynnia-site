ALTER TABLE `articles` ADD `status` text DEFAULT 'published' NOT NULL;
--> statement-breakpoint
ALTER TABLE `articles` ADD `revision` integer DEFAULT 1 NOT NULL;
