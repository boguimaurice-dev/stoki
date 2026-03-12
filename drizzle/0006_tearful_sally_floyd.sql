CREATE TABLE `reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`type` enum('manual','automatic') NOT NULL DEFAULT 'manual',
	`movementCount` int NOT NULL DEFAULT 0,
	`alertCount` int NOT NULL DEFAULT 0,
	`productCount` int NOT NULL DEFAULT 0,
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
