-- Mise à jour de la base Tamayyuz : ajoute uniquement les tables et colonnes manquantes.
-- Aucune donnée n'est modifiée ni supprimée. Peut être exécuté plusieurs fois.

DO $$ BEGIN CREATE TYPE "public"."user_role" AS ENUM('student', 'coach', 'admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."course_level" AS ENUM('beginner', 'intermediate', 'advanced'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."lesson_type" AS ENUM('text', 'video', 'pdf', 'quiz'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."announcement_type" AS ENUM('announcement', 'ad', 'article'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."ticket_category" AS ENUM('technical', 'billing', 'course', 'account', 'other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."ticket_priority" AS ENUM('low', 'medium', 'high', 'urgent'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."ticket_status" AS ENUM('open', 'in_progress', 'resolved', 'closed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."invoice_status" AS ENUM('draft', 'issued', 'paid', 'cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."commission_status" AS ENUM('pending', 'approved', 'paid', 'cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."kb_category" AS ENUM('general', 'students', 'coaches', 'billing', 'technical'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."price_request_status" AS ENUM('pending', 'approved', 'rejected', 'countered'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "public"."payout_status" AS ENUM('pending', 'processed', 'rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "password_hash" text NOT NULL,
  "role" "user_role" DEFAULT 'student' NOT NULL,
  "is_approved" boolean DEFAULT false NOT NULL,
  "bio" text,
  "avatar_url" text,
  "center_id" integer,
  "phone" text,
  "domain" text,
  "diplomas" json DEFAULT '[]'::json NOT NULL,
  "prior_trainings" json DEFAULT '[]'::json NOT NULL,
  "teaching_plan" text,
  "interests" json DEFAULT '[]'::json NOT NULL,
  "token_version" integer DEFAULT 1 NOT NULL,
  "password_reset_token_hash" text,
  "password_reset_expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "users_email_unique" UNIQUE("email")
);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" "user_role" DEFAULT 'student' NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_approved" boolean DEFAULT false NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bio" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_url" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "center_id" integer;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "domain" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "diplomas" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "prior_trainings" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "teaching_plan" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "interests" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "token_version" integer DEFAULT 1 NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_reset_token_hash" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_reset_expires_at" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "courses" (
  "id" serial PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "subtitle" text,
  "description" text NOT NULL,
  "category" text NOT NULL,
  "country" text DEFAULT 'dz' NOT NULL,
  "image_url" text,
  "language" text DEFAULT 'fr' NOT NULL,
  "tags" json DEFAULT '[]'::json NOT NULL,
  "learning_objectives" json DEFAULT '[]'::json NOT NULL,
  "requirements" json DEFAULT '[]'::json NOT NULL,
  "target_audience" json DEFAULT '[]'::json NOT NULL,
  "coach_id" integer NOT NULL,
  "is_published" boolean DEFAULT false NOT NULL,
  "duration_hours" real,
  "level" "course_level" DEFAULT 'beginner' NOT NULL,
  "is_free" boolean DEFAULT true NOT NULL,
  "price" numeric(10, 2) DEFAULT '0' NOT NULL,
  "currency" text DEFAULT 'DZD' NOT NULL,
  "certificate_template_id" integer,
  "final_exam" json,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "subtitle" text;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "category" text;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "country" text DEFAULT 'dz' NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "image_url" text;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "language" text DEFAULT 'fr' NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "tags" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "learning_objectives" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "requirements" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "target_audience" json DEFAULT '[]'::json NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "coach_id" integer;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "is_published" boolean DEFAULT false NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "duration_hours" real;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "level" "course_level" DEFAULT 'beginner' NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "is_free" boolean DEFAULT true NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "price" numeric(10, 2) DEFAULT '0' NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "certificate_template_id" integer;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "final_exam" json;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "chapters" (
  "id" serial PRIMARY KEY NOT NULL,
  "course_id" integer NOT NULL,
  "title" text NOT NULL,
  "description" text,
  "order" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "order" integer DEFAULT 1 NOT NULL;
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "lessons" (
  "id" serial PRIMARY KEY NOT NULL,
  "course_id" integer NOT NULL,
  "chapter_id" integer,
  "title" text NOT NULL,
  "description" text,
  "order" integer DEFAULT 1 NOT NULL,
  "duration_minutes" integer,
  "type" "lesson_type" DEFAULT 'text' NOT NULL,
  "video_url" text,
  "pdf_url" text,
  "quiz_data" json,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "chapter_id" integer;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "order" integer DEFAULT 1 NOT NULL;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "duration_minutes" integer;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "type" "lesson_type" DEFAULT 'text' NOT NULL;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "video_url" text;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "pdf_url" text;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "quiz_data" json;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "enrollments" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "course_id" integer NOT NULL,
  "enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "enrollments_user_id_course_id_unique" UNIQUE("user_id","course_id")
);
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "enrolled_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "purchases" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "course_id" integer NOT NULL,
  "amount" numeric(10, 2) NOT NULL,
  "currency" text DEFAULT 'DZD' NOT NULL,
  "coupon_code" text,
  "discount_applied" numeric(10, 2) DEFAULT '0' NOT NULL,
  "status" text DEFAULT 'paid' NOT NULL,
  "payment_method" text DEFAULT 'card' NOT NULL,
  "receipt_url" text,
  "rejection_reason" text,
  "paid_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "amount" numeric(10, 2);
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "coupon_code" text;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "discount_applied" numeric(10, 2) DEFAULT '0' NOT NULL;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'paid' NOT NULL;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "payment_method" text DEFAULT 'card' NOT NULL;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "receipt_url" text;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "rejection_reason" text;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "paid_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "coupons" (
  "id" serial PRIMARY KEY NOT NULL,
  "code" text NOT NULL,
  "discount_percent" real NOT NULL,
  "max_uses" integer,
  "used_count" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamp with time zone,
  "course_id" integer,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "coupons_code_unique" UNIQUE("code")
);
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "code" text;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "discount_percent" real;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "max_uses" integer;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "used_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "progress" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "lesson_id" integer NOT NULL,
  "is_completed" boolean DEFAULT true NOT NULL,
  "last_position_seconds" integer DEFAULT 0 NOT NULL,
  "completed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "progress_user_id_lesson_id_unique" UNIQUE("user_id","lesson_id")
);
ALTER TABLE "progress" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "progress" ADD COLUMN IF NOT EXISTS "lesson_id" integer;
ALTER TABLE "progress" ADD COLUMN IF NOT EXISTS "is_completed" boolean DEFAULT true NOT NULL;
ALTER TABLE "progress" ADD COLUMN IF NOT EXISTS "last_position_seconds" integer DEFAULT 0 NOT NULL;
ALTER TABLE "progress" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "progress" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "certificates" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "course_id" integer,
  "certificate_code" text NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  "student_name" text,
  "course_name" text,
  "coach_name" text,
  "exam_score" integer,
  "template_id" integer,
  "template_snapshot" json,
  CONSTRAINT "certificates_certificate_code_unique" UNIQUE("certificate_code"),
  CONSTRAINT "certificates_user_id_course_id_unique" UNIQUE("user_id","course_id")
);
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "certificate_code" text;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "issued_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "student_name" text;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "course_name" text;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "coach_name" text;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "exam_score" integer;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "template_id" integer;
ALTER TABLE "certificates" ADD COLUMN IF NOT EXISTS "template_snapshot" json;

CREATE TABLE IF NOT EXISTS "announcements" (
  "id" serial PRIMARY KEY NOT NULL,
  "author_id" integer NOT NULL,
  "title" text NOT NULL,
  "content" text NOT NULL,
  "image_url" text,
  "type" "announcement_type" DEFAULT 'announcement' NOT NULL,
  "is_published" boolean DEFAULT false NOT NULL,
  "is_pinned" boolean DEFAULT false NOT NULL,
  "is_approved" boolean DEFAULT false NOT NULL,
  "expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "author_id" integer;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "content" text;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "image_url" text;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "type" "announcement_type" DEFAULT 'announcement' NOT NULL;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "is_published" boolean DEFAULT false NOT NULL;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "is_pinned" boolean DEFAULT false NOT NULL;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "is_approved" boolean DEFAULT false NOT NULL;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "tickets" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "assigned_to_id" integer,
  "subject" text NOT NULL,
  "description" text NOT NULL,
  "status" "ticket_status" DEFAULT 'open' NOT NULL,
  "priority" "ticket_priority" DEFAULT 'medium' NOT NULL,
  "category" "ticket_category" DEFAULT 'other' NOT NULL,
  "resolution" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "resolved_at" timestamp with time zone
);
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "assigned_to_id" integer;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "subject" text;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "status" "ticket_status" DEFAULT 'open' NOT NULL;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "priority" "ticket_priority" DEFAULT 'medium' NOT NULL;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "category" "ticket_category" DEFAULT 'other' NOT NULL;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "resolution" text;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "resolved_at" timestamp with time zone;

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer,
  "action" text NOT NULL,
  "entity" text NOT NULL,
  "entity_id" integer,
  "details" json,
  "ip_address" text,
  "user_agent" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "action" text;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "entity" text;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "entity_id" integer;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "details" json;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "ip_address" text;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "user_agent" text;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "invoices" (
  "id" serial PRIMARY KEY NOT NULL,
  "invoice_number" text NOT NULL,
  "user_id" integer NOT NULL,
  "purchase_id" integer,
  "amount" numeric(10, 2) DEFAULT '0' NOT NULL,
  "currency" text DEFAULT 'DZD' NOT NULL,
  "status" "invoice_status" DEFAULT 'issued' NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  "due_at" timestamp with time zone,
  "paid_at" timestamp with time zone,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "invoices_invoice_number_unique" UNIQUE("invoice_number")
);
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "invoice_number" text;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "purchase_id" integer;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "amount" numeric(10, 2) DEFAULT '0' NOT NULL;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "status" "invoice_status" DEFAULT 'issued' NOT NULL;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "issued_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "due_at" timestamp with time zone;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "paid_at" timestamp with time zone;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "commissions" (
  "id" serial PRIMARY KEY NOT NULL,
  "coach_id" integer NOT NULL,
  "purchase_id" integer,
  "course_id" integer,
  "payout_id" integer,
  "amount" numeric(10, 2) NOT NULL,
  "currency" text DEFAULT 'DZD' NOT NULL,
  "rate_percent" numeric(5, 2) DEFAULT '70' NOT NULL,
  "status" "commission_status" DEFAULT 'pending' NOT NULL,
  "is_paid" boolean DEFAULT false NOT NULL,
  "paid_at" timestamp with time zone,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "coach_id" integer;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "purchase_id" integer;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "payout_id" integer;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "amount" numeric(10, 2);
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "rate_percent" numeric(5, 2) DEFAULT '70' NOT NULL;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "status" "commission_status" DEFAULT 'pending' NOT NULL;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "is_paid" boolean DEFAULT false NOT NULL;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "paid_at" timestamp with time zone;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "commissions" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "knowledge_base" (
  "id" serial PRIMARY KEY NOT NULL,
  "author_id" integer,
  "title" text NOT NULL,
  "content" text NOT NULL,
  "category" "kb_category" DEFAULT 'general' NOT NULL,
  "is_published" boolean DEFAULT false NOT NULL,
  "view_count" integer DEFAULT 0 NOT NULL,
  "order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "author_id" integer;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "content" text;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "category" "kb_category" DEFAULT 'general' NOT NULL;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "is_published" boolean DEFAULT false NOT NULL;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "view_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "order" integer DEFAULT 0 NOT NULL;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "knowledge_base" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "certificate_templates" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "primary_color" text DEFAULT '#6d28d9' NOT NULL,
  "accent_color" text DEFAULT '#f59e0b' NOT NULL,
  "logo_url" text,
  "background_url" text,
  "layout" json,
  "custom_title_text" text,
  "signature_title" text,
  "font_family" text DEFAULT 'serif',
  "is_default" boolean DEFAULT false NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "primary_color" text DEFAULT '#6d28d9' NOT NULL;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "accent_color" text DEFAULT '#f59e0b' NOT NULL;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "logo_url" text;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "background_url" text;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "layout" json;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "custom_title_text" text;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "signature_title" text;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "font_family" text DEFAULT 'serif';
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "is_default" boolean DEFAULT false NOT NULL;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "certificate_templates" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "price_requests" (
  "id" serial PRIMARY KEY NOT NULL,
  "coach_id" integer NOT NULL,
  "course_id" integer NOT NULL,
  "requested_price" numeric(10, 2) NOT NULL,
  "current_price" numeric(10, 2) NOT NULL,
  "currency" text DEFAULT 'DZD' NOT NULL,
  "justification" text,
  "status" "price_request_status" DEFAULT 'pending' NOT NULL,
  "admin_response" text,
  "counter_price" numeric(10, 2),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "resolved_at" timestamp with time zone
);
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "coach_id" integer;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "requested_price" numeric(10, 2);
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "current_price" numeric(10, 2);
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "justification" text;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "status" "price_request_status" DEFAULT 'pending' NOT NULL;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "admin_response" text;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "counter_price" numeric(10, 2);
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "price_requests" ADD COLUMN IF NOT EXISTS "resolved_at" timestamp with time zone;

CREATE TABLE IF NOT EXISTS "centers" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "address" text,
  "phone" text,
  "email" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "address" text;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "email" text;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "centers" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "payouts" (
  "id" serial PRIMARY KEY NOT NULL,
  "coach_id" integer NOT NULL,
  "amount" numeric(10, 2) NOT NULL,
  "currency" text DEFAULT 'DZD' NOT NULL,
  "status" "payout_status" DEFAULT 'pending' NOT NULL,
  "payment_method" text DEFAULT 'bank_transfer' NOT NULL,
  "reference_number" text,
  "notes" text,
  "processed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "coach_id" integer;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "amount" numeric(10, 2);
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "status" "payout_status" DEFAULT 'pending' NOT NULL;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "payment_method" text DEFAULT 'bank_transfer' NOT NULL;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "reference_number" text;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "processed_at" timestamp with time zone;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "payouts" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "categories" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "categories_name_unique" UNIQUE("name")
);
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "platform_settings" (
  "id" serial PRIMARY KEY NOT NULL,
  "platform_name" text DEFAULT 'Smart Training' NOT NULL,
  "platform_email" text DEFAULT 'contact@smarttraining.dz' NOT NULL,
  "default_currency" text DEFAULT 'DZD' NOT NULL,
  "default_commission_rate" text DEFAULT '70' NOT NULL,
  "max_courses_per_coach" text DEFAULT '10' NOT NULL,
  "require_coach_approval" boolean DEFAULT true NOT NULL,
  "require_ad_approval" boolean DEFAULT true NOT NULL,
  "allow_free_coach_registration" boolean DEFAULT true NOT NULL,
  "maintenance_mode" boolean DEFAULT false NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "platform_name" text DEFAULT 'Smart Training' NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "platform_email" text DEFAULT 'contact@smarttraining.dz' NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "default_currency" text DEFAULT 'DZD' NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "default_commission_rate" text DEFAULT '70' NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "max_courses_per_coach" text DEFAULT '10' NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "require_coach_approval" boolean DEFAULT true NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "require_ad_approval" boolean DEFAULT true NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "allow_free_coach_registration" boolean DEFAULT true NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "maintenance_mode" boolean DEFAULT false NOT NULL;
ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "exam_attempts" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "course_id" integer NOT NULL,
  "score" integer NOT NULL,
  "passed" boolean NOT NULL,
  "attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "score" integer;
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "passed" boolean;
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "attempted_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "in_app_notifications" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "title" text NOT NULL,
  "message" text NOT NULL,
  "type" text DEFAULT 'info' NOT NULL,
  "link" text,
  "is_read" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "title" text;
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "message" text;
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "type" text DEFAULT 'info' NOT NULL;
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "link" text;
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "is_read" boolean DEFAULT false NOT NULL;
ALTER TABLE "in_app_notifications" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "course_reviews" (
  "id" serial PRIMARY KEY NOT NULL,
  "course_id" integer NOT NULL,
  "user_id" integer NOT NULL,
  "rating" integer NOT NULL,
  "comment" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "course_reviews_course_id_user_id_unique" UNIQUE("course_id","user_id")
);
ALTER TABLE "course_reviews" ADD COLUMN IF NOT EXISTS "course_id" integer;
ALTER TABLE "course_reviews" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "course_reviews" ADD COLUMN IF NOT EXISTS "rating" integer;
ALTER TABLE "course_reviews" ADD COLUMN IF NOT EXISTS "comment" text;
ALTER TABLE "course_reviews" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "course_reviews" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS "lesson_comments" (
  "id" serial PRIMARY KEY NOT NULL,
  "lesson_id" integer NOT NULL,
  "user_id" integer NOT NULL,
  "parent_id" integer,
  "content" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "lesson_comments" ADD COLUMN IF NOT EXISTS "lesson_id" integer;
ALTER TABLE "lesson_comments" ADD COLUMN IF NOT EXISTS "user_id" integer;
ALTER TABLE "lesson_comments" ADD COLUMN IF NOT EXISTS "parent_id" integer;
ALTER TABLE "lesson_comments" ADD COLUMN IF NOT EXISTS "content" text;
ALTER TABLE "lesson_comments" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;
ALTER TABLE "lesson_comments" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS faq json DEFAULT '[]';
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS promo_video_url text;

CREATE TABLE IF NOT EXISTS uploaded_files (
  id serial PRIMARY KEY, filename text UNIQUE, mime_type text, data text, created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS books (
  id serial PRIMARY KEY, title text NOT NULL, title_ar text, author text NOT NULL, author_ar text, category text NOT NULL,
  description text, description_ar text, cover_url text, pdf_url text, pages_count int DEFAULT 100,
  file_size_mb numeric(5,2) DEFAULT 2.5, is_free boolean DEFAULT true, price numeric(10,2) DEFAULT 0,
  download_count int DEFAULT 0, country text DEFAULT 'all', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
