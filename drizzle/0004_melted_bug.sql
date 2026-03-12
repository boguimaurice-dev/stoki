ALTER TABLE `notifications` MODIFY COLUMN `productId` int;--> statement-breakpoint
ALTER TABLE `notifications` MODIFY COLUMN `type` enum('LOW_STOCK','OUT_OF_STOCK','system') NOT NULL;--> statement-breakpoint
ALTER TABLE `notifications` ADD `title` varchar(255);