CREATE TABLE `conversations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversationId` int NOT NULL,
	`userId` int NOT NULL,
	`role` enum('user','assistant') NOT NULL,
	`content` longtext NOT NULL,
	`reasoningTrace` longtext,
	`confidenceScore` int,
	`timeTaken` int,
	`generatedCode` longtext,
	`executionOutput` longtext,
	`usedTreeOfThoughts` boolean DEFAULT false,
	`usedSelfReflection` boolean DEFAULT false,
	`usedSelfConsistency` boolean DEFAULT false,
	`usedWebSearch` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `searchCache` (
	`id` int AUTO_INCREMENT NOT NULL,
	`query` varchar(500) NOT NULL,
	`results` longtext NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `searchCache_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `userPreferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`enableTreeOfThoughts` boolean NOT NULL DEFAULT true,
	`enableSelfReflection` boolean NOT NULL DEFAULT true,
	`enableSelfConsistency` boolean NOT NULL DEFAULT true,
	`enableWebSearch` boolean NOT NULL DEFAULT true,
	`codeMode` boolean NOT NULL DEFAULT false,
	`theme` varchar(20) NOT NULL DEFAULT 'dark',
	`language` varchar(10) NOT NULL DEFAULT 'en',
	`customSettings` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `userPreferences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `phone` varchar(20);--> statement-breakpoint
ALTER TABLE `users` ADD `age` int;