CREATE TABLE `eggCollections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`flockId` int NOT NULL,
	`collectionDate` timestamp NOT NULL,
	`goodEggs` int NOT NULL DEFAULT 0,
	`brokenEggs` int NOT NULL DEFAULT 0,
	`soldEggs` int NOT NULL DEFAULT 0,
	`unitPrice` decimal(10,2),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `eggCollections_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `poultryFeeding` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`flockId` int NOT NULL,
	`feedingDate` timestamp NOT NULL,
	`feedType` varchar(100) NOT NULL,
	`quantityKg` decimal(10,2) NOT NULL,
	`cost` decimal(12,2),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `poultryFeeding_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `poultryFlocks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`type` enum('layers','broilers','breeders','local') NOT NULL DEFAULT 'layers',
	`initialCount` int NOT NULL,
	`currentCount` int NOT NULL,
	`breed` varchar(100),
	`birthDate` timestamp,
	`status` enum('active','sold','closed') NOT NULL DEFAULT 'active',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `poultryFlocks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `poultryTreatments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`flockId` int NOT NULL,
	`treatmentDate` timestamp NOT NULL,
	`treatmentName` varchar(255) NOT NULL,
	`type` enum('vaccine','vitamin','antibiotic','dewormer') NOT NULL DEFAULT 'vaccine',
	`dosage` varchar(100),
	`nextDueDate` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `poultryTreatments_id` PRIMARY KEY(`id`)
);
