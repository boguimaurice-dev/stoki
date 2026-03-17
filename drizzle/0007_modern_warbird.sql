CREATE TABLE `journalEntries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`productId` int,
	`productName` varchar(255) NOT NULL,
	`productUnit` varchar(50) DEFAULT 'pièce',
	`operationType` enum('IN','OUT','ADJUSTMENT','INVENTORY') NOT NULL,
	`quantity` int NOT NULL,
	`unitPrice` decimal(10,2),
	`totalValue` decimal(12,2),
	`balanceBefore` int NOT NULL DEFAULT 0,
	`balanceAfter` int NOT NULL DEFAULT 0,
	`source` varchar(50) DEFAULT 'manual',
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `journalEntries_id` PRIMARY KEY(`id`)
);
