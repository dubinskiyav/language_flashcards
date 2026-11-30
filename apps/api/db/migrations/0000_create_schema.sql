-- 0000_create_schema.sql
-- Схема приложения. public не используем: там только системные объекты.
-- main — не зарезервированное в PostgreSQL слово, кавычки не нужны.

-- migrate:up
SET search_path = main, public;

CREATE SCHEMA IF NOT EXISTS main;

-- migrate:down
DROP SCHEMA IF EXISTS main CASCADE;
