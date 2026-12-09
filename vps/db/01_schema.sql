-- Esquema-base do banco (só estrutura, sem dados), gerado de supabase/schema.sql + supabase/migration_*.sql.
-- Conferido em 09/12/2026: igual ao banco de produção (59 tabelas, mesmas colunas e tipos).
-- Serve para instalação nova e testes. Na migração de verdade entra o dump da produção.
--
-- PostgreSQL database dump
--

\restrict O6BjahkcgJl1rb14dnpbJ7LViRAtOKfJFBXWqUfUajCYycdkui6rHnEaeJtcCJI

-- Dumped from database version 17.11 (Homebrew)
-- Dumped by pg_dump version 17.11 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: course_category; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.course_category AS ENUM (
    'content',
    'growth',
    'monetization'
);


--
-- Name: course_level; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.course_level AS ENUM (
    'beginner',
    'intermediate',
    'advanced'
);


--
-- Name: mission_category; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.mission_category AS ENUM (
    'growth',
    'engagement',
    'learning'
);


--
-- Name: mission_difficulty; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.mission_difficulty AS ENUM (
    'easy',
    'medium',
    'hard'
);


--
-- Name: mission_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.mission_status AS ENUM (
    'pending',
    'in_progress',
    'completed'
);


--
-- Name: notification_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.notification_type AS ENUM (
    'post_like',
    'post_comment',
    'mention',
    'goal_unlock',
    'user_follow'
);


--
-- Name: order_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.order_status AS ENUM (
    'pending',
    'paid',
    'shipped',
    'delivered'
);


--
-- Name: product_category; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.product_category AS ENUM (
    'digital',
    'physical'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'user',
    'admin'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.achievements (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    "imageUrl" character varying(512),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: achievements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.achievements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: achievements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.achievements_id_seq OWNED BY public.achievements.id;


--
-- Name: affiliate_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_challenges (
    id integer NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    "brandId" integer,
    "instagramHandle" character varying(100) NOT NULL,
    "startsAt" timestamp with time zone,
    "endsAt" timestamp with time zone,
    status character varying(16) DEFAULT 'active'::character varying NOT NULL,
    "createdBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_challenges_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'ended'::character varying])::text[])))
);


--
-- Name: affiliate_challenges_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_challenges_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_challenges_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_challenges_id_seq OWNED BY public.affiliate_challenges.id;


--
-- Name: affiliate_coproducers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_coproducers (
    id integer NOT NULL,
    "brandProductId" integer NOT NULL,
    "userId" integer NOT NULL,
    "amountCents" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_coproducers_amount_check CHECK (("amountCents" > 0))
);


--
-- Name: affiliate_coproducers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_coproducers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_coproducers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_coproducers_id_seq OWNED BY public.affiliate_coproducers.id;


--
-- Name: affiliate_coupons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_coupons (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    code character varying(32) NOT NULL,
    "discountPercent" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_coupons_discount_check CHECK ((("discountPercent" >= 0) AND ("discountPercent" < 100)))
);


--
-- Name: affiliate_coupons_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_coupons_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_coupons_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_coupons_id_seq OWNED BY public.affiliate_coupons.id;


--
-- Name: affiliate_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_links (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    label character varying(120) NOT NULL,
    destination character varying(16) NOT NULL,
    "brandProductId" integer,
    note character varying(40),
    custom boolean DEFAULT false NOT NULL,
    clicks integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_links_destination_check CHECK (((destination)::text = ANY ((ARRAY['loja'::character varying, 'produto'::character varying])::text[])))
);


--
-- Name: affiliate_links_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_links_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_links_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_links_id_seq OWNED BY public.affiliate_links.id;


--
-- Name: affiliate_materials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_materials (
    id integer NOT NULL,
    title character varying(160) NOT NULL,
    "fileUrl" character varying(1024) NOT NULL,
    "mimeType" character varying(80),
    "sizeBytes" integer,
    kind character varying(24) DEFAULT 'imagem'::character varying NOT NULL,
    "brandId" integer,
    "createdBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: affiliate_materials_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_materials_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_materials_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_materials_id_seq OWNED BY public.affiliate_materials.id;


--
-- Name: affiliate_order_shares; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_order_shares (
    id integer NOT NULL,
    "orderId" integer NOT NULL,
    "userId" integer NOT NULL,
    role character varying(16) NOT NULL,
    "amountCents" integer NOT NULL,
    CONSTRAINT affiliate_order_shares_role_check CHECK (((role)::text = ANY ((ARRAY['affiliate'::character varying, 'coproducer'::character varying])::text[])))
);


--
-- Name: affiliate_order_shares_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_order_shares_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_order_shares_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_order_shares_id_seq OWNED BY public.affiliate_order_shares.id;


--
-- Name: affiliate_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_orders (
    id integer NOT NULL,
    "orderNsu" character varying(64) NOT NULL,
    "brandProductId" integer NOT NULL,
    "affiliateUserId" integer,
    "amountCents" integer NOT NULL,
    "commissionCents" integer DEFAULT 0 NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    "checkoutUrl" character varying(1024),
    "transactionNsu" character varying(80),
    "invoiceSlug" character varying(80),
    "captureMethod" character varying(32),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "paidAt" timestamp with time zone,
    "couponCode" character varying(32),
    CONSTRAINT affiliate_orders_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'canceled'::character varying, 'refunded'::character varying])::text[])))
);


--
-- Name: affiliate_orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.affiliate_orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: affiliate_orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.affiliate_orders_id_seq OWNED BY public.affiliate_orders.id;


--
-- Name: affiliate_point_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_point_rules (
    id integer DEFAULT 1 NOT NULL,
    "storyPoints" integer DEFAULT 10 NOT NULL,
    "feedPoints" integer DEFAULT 5 NOT NULL,
    "reelPoints" integer DEFAULT 10 NOT NULL,
    "salePoints" integer DEFAULT 15 NOT NULL,
    "redeemMinPoints" integer DEFAULT 100 NOT NULL,
    "redeemMinSales" integer DEFAULT 5 NOT NULL,
    "redeemItemLimit" integer DEFAULT 1 NOT NULL,
    "redeemDays" integer DEFAULT 15 NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_point_rules_singleton CHECK ((id = 1))
);


--
-- Name: affiliate_product_points; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_product_points (
    "brandProductId" integer NOT NULL,
    "pointsCost" integer NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_product_points_nonnegative CHECK (("pointsCost" >= 0))
);


--
-- Name: affiliate_sale_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_sale_products (
    "brandProductId" integer NOT NULL,
    "priceCents" integer NOT NULL,
    "compareAtCents" integer,
    "commissionCents" integer DEFAULT 0 NOT NULL,
    promo boolean DEFAULT false NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT affiliate_sale_products_commission_check CHECK (("commissionCents" >= 0)),
    CONSTRAINT affiliate_sale_products_price_check CHECK (("priceCents" > 0))
);


--
-- Name: analytics_daily; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.analytics_daily (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    date timestamp with time zone NOT NULL,
    followers integer DEFAULT 0 NOT NULL,
    "engagementRate" numeric(5,2) DEFAULT 0 NOT NULL,
    "salesCount" integer DEFAULT 0 NOT NULL,
    "salesRevenue" numeric(10,2) DEFAULT 0 NOT NULL,
    "courseCompletions" integer DEFAULT 0 NOT NULL
);


--
-- Name: analytics_daily_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.analytics_daily_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: analytics_daily_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.analytics_daily_id_seq OWNED BY public.analytics_daily.id;


--
-- Name: announcement_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcement_comments (
    id integer NOT NULL,
    "announcementId" integer NOT NULL,
    "userId" integer NOT NULL,
    "parentCommentId" integer,
    content text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: announcement_comments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.announcement_comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcement_comments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.announcement_comments_id_seq OWNED BY public.announcement_comments.id;


--
-- Name: announcement_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcement_likes (
    id integer NOT NULL,
    "announcementId" integer NOT NULL,
    "userId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: announcement_likes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.announcement_likes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcement_likes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.announcement_likes_id_seq OWNED BY public.announcement_likes.id;


--
-- Name: announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcements (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    title character varying(500) NOT NULL,
    content text NOT NULL,
    "imageUrl" character varying(512),
    "attachmentUrl" character varying(512),
    "attachmentName" character varying(255),
    likes integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    channel character varying(32) DEFAULT 'avisos'::character varying NOT NULL
);


--
-- Name: announcements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.announcements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.announcements_id_seq OWNED BY public.announcements.id;


--
-- Name: brand_product_offers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brand_product_offers (
    id integer NOT NULL,
    "brandProductId" integer NOT NULL,
    channel character varying(32) DEFAULT 'outro'::character varying NOT NULL,
    label character varying(120),
    url character varying(1024) NOT NULL,
    notes text,
    "isActive" boolean DEFAULT true NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT brand_product_offers_url_scheme CHECK (((url)::text ~* '^https?://'::text))
);


--
-- Name: brand_product_offers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.brand_product_offers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: brand_product_offers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.brand_product_offers_id_seq OWNED BY public.brand_product_offers.id;


--
-- Name: brand_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brand_products (
    id integer NOT NULL,
    "brandId" integer NOT NULL,
    slug character varying(80) NOT NULL,
    name character varying(160) NOT NULL,
    description text,
    category character varying(80),
    "imageUrls" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "usageGuidelines" text,
    "approvedInfo" text,
    "referenceMaterials" jsonb DEFAULT '[]'::jsonb NOT NULL,
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "publishedAt" timestamp with time zone,
    "archivedAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    "netWeightGrams" integer,
    "shippingWeightGrams" integer,
    "lengthCm" integer,
    "widthCm" integer,
    "heightCm" integer,
    "volumeMl" integer,
    CONSTRAINT brand_products_images_array CHECK ((jsonb_typeof("imageUrls") = 'array'::text)),
    CONSTRAINT brand_products_materials_array CHECK ((jsonb_typeof("referenceMaterials") = 'array'::text)),
    CONSTRAINT brand_products_shipping_check CHECK (((("netWeightGrams" IS NULL) OR (("netWeightGrams" >= 1) AND ("netWeightGrams" <= 30000))) AND (("shippingWeightGrams" IS NULL) OR (("shippingWeightGrams" >= 1) AND ("shippingWeightGrams" <= 30000))) AND (("lengthCm" IS NULL) OR (("lengthCm" >= 1) AND ("lengthCm" <= 200))) AND (("widthCm" IS NULL) OR (("widthCm" >= 1) AND ("widthCm" <= 200))) AND (("heightCm" IS NULL) OR (("heightCm" >= 1) AND ("heightCm" <= 200))) AND (("volumeMl" IS NULL) OR (("volumeMl" >= 1) AND ("volumeMl" <= 100000))))),
    CONSTRAINT brand_products_slug_format CHECK (((slug)::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)),
    CONSTRAINT brand_products_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: brand_products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.brand_products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: brand_products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.brand_products_id_seq OWNED BY public.brand_products.id;


--
-- Name: brands; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brands (
    id integer NOT NULL,
    slug character varying(80) NOT NULL,
    name character varying(120) NOT NULL,
    "logoUrl" character varying(512),
    "coverUrl" character varying(512),
    description text,
    "communicationConcept" character varying(255),
    "accentColor" character varying(7),
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "publishedAt" timestamp with time zone,
    "archivedAt" timestamp with time zone,
    "createdBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT brands_accent_check CHECK ((("accentColor" IS NULL) OR (("accentColor")::text ~ '^#[0-9a-fA-F]{6}$'::text))),
    CONSTRAINT brands_slug_format CHECK (((slug)::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)),
    CONSTRAINT brands_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: brands_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.brands_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: brands_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.brands_id_seq OWNED BY public.brands.id;


--
-- Name: campaign_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_applications (
    id integer NOT NULL,
    "campaignId" integer NOT NULL,
    "userId" integer NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    message text,
    "sampleAddress" jsonb,
    "allowRepost" boolean DEFAULT false NOT NULL,
    "allowAdUsage" boolean DEFAULT false NOT NULL,
    "reviewNote" text,
    "reviewedAt" timestamp with time zone,
    "reviewedBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaign_applications_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[])))
);


--
-- Name: campaign_applications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.campaign_applications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: campaign_applications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.campaign_applications_id_seq OWNED BY public.campaign_applications.id;


--
-- Name: campaign_deliveries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_deliveries (
    id integer NOT NULL,
    "applicationId" integer NOT NULL,
    "contentUrl" character varying(1024) NOT NULL,
    note text,
    status character varying(16) DEFAULT 'submitted'::character varying NOT NULL,
    "revisionNote" text,
    attempt integer DEFAULT 1 NOT NULL,
    "submittedAt" timestamp with time zone DEFAULT now() NOT NULL,
    "reviewedAt" timestamp with time zone,
    "reviewedBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaign_deliveries_attempt_pos CHECK ((attempt >= 1)),
    CONSTRAINT campaign_deliveries_status_check CHECK (((status)::text = ANY ((ARRAY['submitted'::character varying, 'changes_requested'::character varying, 'approved'::character varying])::text[]))),
    CONSTRAINT campaign_deliveries_url_scheme CHECK ((("contentUrl")::text ~* '^https?://'::text))
);


--
-- Name: campaign_deliveries_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.campaign_deliveries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: campaign_deliveries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.campaign_deliveries_id_seq OWNED BY public.campaign_deliveries.id;


--
-- Name: campaign_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_products (
    "campaignId" integer NOT NULL,
    "brandProductId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id integer NOT NULL,
    "brandId" integer NOT NULL,
    slug character varying(80) NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    "coverUrl" character varying(512),
    briefing text,
    "participationCriteria" text,
    "expectedDeliverables" text,
    "contentFormats" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "applicationOpensAt" timestamp with time zone,
    "applicationClosesAt" timestamp with time zone,
    "deliveryDeadline" timestamp with time zone,
    "sampleConditions" text,
    "commissionConditions" text,
    "compensationConditions" text,
    "requiresSampleAddress" boolean DEFAULT false NOT NULL,
    "requiresRepostAuth" boolean DEFAULT false NOT NULL,
    "requiresAdUsageAuth" boolean DEFAULT false NOT NULL,
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    "publishedAt" timestamp with time zone,
    "closedAt" timestamp with time zone,
    "createdBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaigns_formats_array CHECK ((jsonb_typeof("contentFormats") = 'array'::text)),
    CONSTRAINT campaigns_slug_format CHECK (((slug)::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)),
    CONSTRAINT campaigns_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'closed'::character varying])::text[])))
);


--
-- Name: campaigns_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.campaigns_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: campaigns_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.campaigns_id_seq OWNED BY public.campaigns.id;


--
-- Name: community_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.community_events (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    "startDate" timestamp with time zone NOT NULL,
    "endDate" timestamp with time zone,
    "imageUrl" character varying(512),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: community_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.community_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: community_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.community_events_id_seq OWNED BY public.community_events.id;


--
-- Name: community_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.community_posts (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    content text NOT NULL,
    "imageUrl" character varying(512),
    likes integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    channel character varying(32) DEFAULT 'feed'::character varying NOT NULL
);


--
-- Name: community_posts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.community_posts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: community_posts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.community_posts_id_seq OWNED BY public.community_posts.id;


--
-- Name: course_lessons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_lessons (
    id integer NOT NULL,
    "courseId" integer NOT NULL,
    title character varying(255) NOT NULL,
    content text,
    "videoUrl" character varying(512),
    "order" integer NOT NULL,
    duration integer
);


--
-- Name: course_lessons_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.course_lessons_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: course_lessons_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.course_lessons_id_seq OWNED BY public.course_lessons.id;


--
-- Name: courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courses (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    category public.course_category NOT NULL,
    level public.course_level NOT NULL,
    "imageUrl" character varying(512),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: courses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.courses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: courses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.courses_id_seq OWNED BY public.courses.id;


--
-- Name: creator_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creator_preferences (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "interestsSavedAt" timestamp with time zone,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: creator_preferences_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.creator_preferences_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: creator_preferences_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.creator_preferences_id_seq OWNED BY public.creator_preferences.id;


--
-- Name: creator_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creator_profiles (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    bio text,
    "profileImageUrl" character varying(512),
    "bannerImageUrl" character varying(512),
    "instagramHandle" character varying(100),
    "tiktokHandle" character varying(100),
    "youtubeHandle" character varying(100),
    "twitterHandle" character varying(100),
    "websiteUrl" character varying(512),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    cep character varying(9),
    street character varying(255),
    number character varying(20),
    neighborhood character varying(120),
    city character varying(120),
    state character varying(2),
    age integer,
    "platformObjective" text,
    phone character varying(20),
    cpf character varying(11),
    "pixKey" character varying(120),
    "contactEmail" character varying(320),
    "referredByUserId" integer,
    "acceptedTermsAt" timestamp with time zone,
    "acceptedAffiliateAt" timestamp with time zone,
    "acceptedLgpdAt" timestamp with time zone,
    "instagramUserId" character varying(64),
    "instagramPageId" character varying(64),
    "instagramAccessToken" text,
    "instagramTokenExpiresAt" timestamp with time zone,
    "instagramLinkedAt" timestamp with time zone,
    "instagramDisplayName" character varying(120),
    "tiktokOpenId" character varying(64),
    "tiktokAccessToken" text,
    "tiktokRefreshToken" text,
    "tiktokTokenExpiresAt" timestamp with time zone,
    "tiktokLinkedAt" timestamp with time zone,
    "tiktokDisplayName" character varying(120)
);


--
-- Name: creator_profiles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.creator_profiles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: creator_profiles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.creator_profiles_id_seq OWNED BY public.creator_profiles.id;


--
-- Name: creator_social_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creator_social_stats (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    platform character varying(16) NOT NULL,
    followers integer DEFAULT 0 NOT NULL,
    likes integer DEFAULT 0 NOT NULL,
    views integer DEFAULT 0 NOT NULL,
    comments integer DEFAULT 0 NOT NULL,
    "mediaCount" integer DEFAULT 0 NOT NULL,
    "lastSyncAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT creator_social_stats_platform_check CHECK (((platform)::text = ANY ((ARRAY['tiktok'::character varying, 'instagram'::character varying])::text[])))
);


--
-- Name: creator_social_stats_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.creator_social_stats_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: creator_social_stats_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.creator_social_stats_id_seq OWNED BY public.creator_social_stats.id;


--
-- Name: follower_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.follower_history (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    followers integer NOT NULL,
    source character varying(20) DEFAULT 'manual'::character varying NOT NULL,
    "recordedAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: follower_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.follower_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: follower_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.follower_history_id_seq OWNED BY public.follower_history.id;


--
-- Name: follower_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.follower_progress (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "currentFollowers" integer DEFAULT 0 NOT NULL,
    "targetFollowers" integer DEFAULT 2000 NOT NULL,
    "progressPercentage" numeric(5,2) DEFAULT 0 NOT NULL,
    "lastUpdated" timestamp with time zone DEFAULT now() NOT NULL,
    source character varying(20) DEFAULT 'manual'::character varying,
    "tiktokLastSyncAt" timestamp with time zone
);


--
-- Name: follower_progress_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.follower_progress_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: follower_progress_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.follower_progress_id_seq OWNED BY public.follower_progress.id;


--
-- Name: learning_lessons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_lessons (
    id integer NOT NULL,
    "sectionId" integer NOT NULL,
    slug character varying(128) NOT NULL,
    "lessonLabel" character varying(32),
    title character varying(255) NOT NULL,
    "durationSeconds" integer,
    "youtubeVideoId" character varying(128),
    "sortOrder" integer NOT NULL
);


--
-- Name: learning_lessons_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.learning_lessons_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: learning_lessons_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.learning_lessons_id_seq OWNED BY public.learning_lessons.id;


--
-- Name: learning_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_sections (
    id integer NOT NULL,
    "trackSlug" character varying(64) NOT NULL,
    slug character varying(128) NOT NULL,
    title character varying(255) NOT NULL,
    "sectionNumber" integer,
    "sortOrder" integer NOT NULL
);


--
-- Name: learning_sections_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.learning_sections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: learning_sections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.learning_sections_id_seq OWNED BY public.learning_sections.id;


--
-- Name: learning_tracks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_tracks (
    slug character varying(64) NOT NULL,
    title character varying(255) NOT NULL,
    emoji character varying(16),
    "welcomeEnabled" boolean DEFAULT false NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "brandId" integer,
    description text
);


--
-- Name: lesson_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lesson_comments (
    id integer NOT NULL,
    "lessonSlug" character varying(128) NOT NULL,
    "userId" integer NOT NULL,
    "parentCommentId" integer,
    content text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lesson_comments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lesson_comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lesson_comments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lesson_comments_id_seq OWNED BY public.lesson_comments.id;


--
-- Name: lesson_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lesson_likes (
    id integer NOT NULL,
    "lessonSlug" character varying(128) NOT NULL,
    "userId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lesson_likes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lesson_likes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lesson_likes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lesson_likes_id_seq OWNED BY public.lesson_likes.id;


--
-- Name: missions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.missions (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    category public.mission_category NOT NULL,
    difficulty public.mission_difficulty NOT NULL,
    reward integer DEFAULT 0 NOT NULL,
    "imageUrl" character varying(512),
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "brandId" integer,
    "requiresProof" boolean DEFAULT false NOT NULL
);


--
-- Name: missions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.missions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: missions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.missions_id_seq OWNED BY public.missions.id;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "actorUserId" integer,
    type public.notification_type NOT NULL,
    title character varying(255) NOT NULL,
    body text,
    link character varying(512),
    read boolean DEFAULT false NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;


--
-- Name: post_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_comments (
    id integer NOT NULL,
    "postId" integer NOT NULL,
    "userId" integer NOT NULL,
    content text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "parentCommentId" integer
);


--
-- Name: post_comments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.post_comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: post_comments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.post_comments_id_seq OWNED BY public.post_comments.id;


--
-- Name: post_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_likes (
    id integer NOT NULL,
    "postId" integer NOT NULL,
    "userId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: post_likes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.post_likes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: post_likes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.post_likes_id_seq OWNED BY public.post_likes.id;


--
-- Name: product_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_orders (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "productId" integer NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    "totalPrice" numeric(10,2) NOT NULL,
    status public.order_status DEFAULT 'pending'::public.order_status NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: product_orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: product_orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_orders_id_seq OWNED BY public.product_orders.id;


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    category public.product_category NOT NULL,
    price numeric(10,2) NOT NULL,
    "imageUrl" character varying(512),
    stock integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;


--
-- Name: sales_checkouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_checkouts (
    id integer NOT NULL,
    "publicId" uuid DEFAULT gen_random_uuid() NOT NULL,
    "brandProductId" integer NOT NULL,
    "offerLabel" character varying(120),
    quantity integer DEFAULT 1 NOT NULL,
    "amountCents" integer DEFAULT 0 NOT NULL,
    "affiliateUserId" integer,
    "linkId" integer,
    "couponCode" character varying(32),
    "customerId" integer,
    "customerName" character varying(160),
    "customerEmail" character varying(320),
    "customerPhone" character varying(20),
    "shippingCep" character varying(9),
    "shippingStreet" character varying(200),
    "shippingNumber" character varying(20),
    "shippingComplement" character varying(120),
    "shippingDistrict" character varying(120),
    "shippingCity" character varying(120),
    "shippingState" character varying(2),
    "marketingConsent" boolean DEFAULT false NOT NULL,
    "orderNsu" character varying(64),
    utm jsonb DEFAULT '{}'::jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sales_checkouts_amount_check CHECK (("amountCents" >= 0)),
    CONSTRAINT sales_checkouts_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT sales_checkouts_utm_object CHECK ((jsonb_typeof(utm) = 'object'::text))
);


--
-- Name: sales_checkouts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sales_checkouts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sales_checkouts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sales_checkouts_id_seq OWNED BY public.sales_checkouts.id;


--
-- Name: sales_commission_payouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_commission_payouts (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "amountCents" integer NOT NULL,
    "paidOn" date DEFAULT CURRENT_DATE NOT NULL,
    note character varying(200),
    "createdBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sales_commission_payouts_amount_check CHECK (("amountCents" > 0))
);


--
-- Name: sales_commission_payouts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sales_commission_payouts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sales_commission_payouts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sales_commission_payouts_id_seq OWNED BY public.sales_commission_payouts.id;


--
-- Name: sales_customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_customers (
    id integer NOT NULL,
    name character varying(160),
    email character varying(320),
    phone character varying(20),
    document character varying(14),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sales_customers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sales_customers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sales_customers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sales_customers_id_seq OWNED BY public.sales_customers.id;


--
-- Name: sales_offers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_offers (
    id integer NOT NULL,
    "brandProductId" integer NOT NULL,
    slug character varying(60) NOT NULL,
    label character varying(120) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    "priceCents" integer NOT NULL,
    "compareAtCents" integer,
    "commissionCents" integer,
    "shippingCents" integer DEFAULT 0 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sales_offers_commission_check CHECK ((("commissionCents" >= 0) AND ("commissionCents" <= "priceCents"))),
    CONSTRAINT sales_offers_compare_check CHECK ((("compareAtCents" IS NULL) OR ("compareAtCents" > "priceCents"))),
    CONSTRAINT sales_offers_price_check CHECK (("priceCents" >= 100)),
    CONSTRAINT sales_offers_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT sales_offers_shipping_check CHECK (("shippingCents" >= 0))
);


--
-- Name: sales_offers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sales_offers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sales_offers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sales_offers_id_seq OWNED BY public.sales_offers.id;


--
-- Name: sales_product_costs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_product_costs (
    id integer NOT NULL,
    "brandProductId" integer NOT NULL,
    name character varying(120) NOT NULL,
    kind character varying(16) DEFAULT 'fixed'::character varying NOT NULL,
    "amountCents" integer DEFAULT 0 NOT NULL,
    "percentBps" integer DEFAULT 0 NOT NULL,
    "createdBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sales_product_costs_amount_check CHECK (("amountCents" >= 0)),
    CONSTRAINT sales_product_costs_kind_check CHECK (((kind)::text = ANY ((ARRAY['fixed'::character varying, 'percent'::character varying])::text[]))),
    CONSTRAINT sales_product_costs_percent_check CHECK ((("percentBps" >= 0) AND ("percentBps" <= 10000)))
);


--
-- Name: sales_product_costs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sales_product_costs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sales_product_costs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sales_product_costs_id_seq OWNED BY public.sales_product_costs.id;


--
-- Name: sales_product_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sales_product_pages (
    "brandProductId" integer NOT NULL,
    "landingUrl" character varying(500),
    "gtmId" character varying(20),
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sales_product_pages_gtm_check CHECK ((("gtmId" IS NULL) OR (("gtmId")::text ~ '^GTM-[A-Z0-9]{4,12}$'::text)))
);


--
-- Name: store_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.store_events (
    id bigint NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "visitorId" uuid NOT NULL,
    event character varying(32) NOT NULL,
    "brandProductId" integer,
    "affiliateUserId" integer,
    "linkId" integer,
    CONSTRAINT store_events_event_check CHECK (((event)::text = ANY ((ARRAY['store_view'::character varying, 'product_impression'::character varying, 'product_view'::character varying, 'checkout_view'::character varying, 'checkout_typing'::character varying, 'checkout_submit'::character varying])::text[])))
);


--
-- Name: store_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.store_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: store_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.store_events_id_seq OWNED BY public.store_events.id;


--
-- Name: training_event_registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_event_registrations (
    id integer NOT NULL,
    "eventId" integer NOT NULL,
    "userId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: training_event_registrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.training_event_registrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: training_event_registrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.training_event_registrations_id_seq OWNED BY public.training_event_registrations.id;


--
-- Name: training_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_events (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    "imageUrl" character varying(512),
    category character varying(64) DEFAULT 'geral'::character varying NOT NULL,
    "eventType" character varying(32) DEFAULT 'live'::character varying NOT NULL,
    "hostName" character varying(120),
    "startDate" timestamp with time zone NOT NULL,
    "endDate" timestamp with time zone,
    "liveStreamUrl" character varying(512),
    "seedParticipants" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: training_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.training_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: training_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.training_events_id_seq OWNED BY public.training_events.id;


--
-- Name: user_achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_achievements (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "achievementId" integer NOT NULL,
    "unlockedAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_achievements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_achievements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_achievements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_achievements_id_seq OWNED BY public.user_achievements.id;


--
-- Name: user_brand_interests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_brand_interests (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "brandId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_brand_interests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_brand_interests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_brand_interests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_brand_interests_id_seq OWNED BY public.user_brand_interests.id;


--
-- Name: user_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_courses (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "courseId" integer NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    "completedAt" timestamp with time zone
);


--
-- Name: user_courses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_courses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_courses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_courses_id_seq OWNED BY public.user_courses.id;


--
-- Name: user_follows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_follows (
    id integer NOT NULL,
    "followerId" integer NOT NULL,
    "followingId" integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_follows_check CHECK (("followerId" <> "followingId"))
);


--
-- Name: user_follows_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_follows_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_follows_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_follows_id_seq OWNED BY public.user_follows.id;


--
-- Name: user_interests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_interests (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    interest character varying(32) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_interests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_interests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_interests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_interests_id_seq OWNED BY public.user_interests.id;


--
-- Name: user_missions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_missions (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "missionId" integer NOT NULL,
    status public.mission_status DEFAULT 'pending'::public.mission_status NOT NULL,
    "completedAt" timestamp with time zone,
    "pointsEarned" integer DEFAULT 0,
    "submissionUrl" character varying(1024),
    "submissionNote" text,
    "submittedAt" timestamp with time zone,
    "validationStatus" character varying(24) DEFAULT 'none'::character varying NOT NULL,
    "validatedAt" timestamp with time zone,
    "validatedBy" integer,
    "reviewNote" text,
    "rewardGranted" boolean DEFAULT false NOT NULL,
    CONSTRAINT user_missions_validation_check CHECK ((("validationStatus")::text = ANY ((ARRAY['none'::character varying, 'pending_review'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[])))
);


--
-- Name: user_missions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_missions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_missions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_missions_id_seq OWNED BY public.user_missions.id;


--
-- Name: user_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_permissions (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    permission character varying(64) NOT NULL,
    "grantedBy" integer,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_permissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_permissions_id_seq OWNED BY public.user_permissions.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    "openId" character varying(64) NOT NULL,
    name text,
    email character varying(320),
    "loginMethod" character varying(64),
    role public.user_role DEFAULT 'user'::public.user_role NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    "lastSignedIn" timestamp with time zone DEFAULT now() NOT NULL,
    username character varying(50)
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: achievements id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements ALTER COLUMN id SET DEFAULT nextval('public.achievements_id_seq'::regclass);


--
-- Name: affiliate_challenges id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_challenges ALTER COLUMN id SET DEFAULT nextval('public.affiliate_challenges_id_seq'::regclass);


--
-- Name: affiliate_coproducers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coproducers ALTER COLUMN id SET DEFAULT nextval('public.affiliate_coproducers_id_seq'::regclass);


--
-- Name: affiliate_coupons id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coupons ALTER COLUMN id SET DEFAULT nextval('public.affiliate_coupons_id_seq'::regclass);


--
-- Name: affiliate_links id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_links ALTER COLUMN id SET DEFAULT nextval('public.affiliate_links_id_seq'::regclass);


--
-- Name: affiliate_materials id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_materials ALTER COLUMN id SET DEFAULT nextval('public.affiliate_materials_id_seq'::regclass);


--
-- Name: affiliate_order_shares id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_order_shares ALTER COLUMN id SET DEFAULT nextval('public.affiliate_order_shares_id_seq'::regclass);


--
-- Name: affiliate_orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_orders ALTER COLUMN id SET DEFAULT nextval('public.affiliate_orders_id_seq'::regclass);


--
-- Name: analytics_daily id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_daily ALTER COLUMN id SET DEFAULT nextval('public.analytics_daily_id_seq'::regclass);


--
-- Name: announcement_comments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_comments ALTER COLUMN id SET DEFAULT nextval('public.announcement_comments_id_seq'::regclass);


--
-- Name: announcement_likes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_likes ALTER COLUMN id SET DEFAULT nextval('public.announcement_likes_id_seq'::regclass);


--
-- Name: announcements id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements ALTER COLUMN id SET DEFAULT nextval('public.announcements_id_seq'::regclass);


--
-- Name: brand_product_offers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_product_offers ALTER COLUMN id SET DEFAULT nextval('public.brand_product_offers_id_seq'::regclass);


--
-- Name: brand_products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_products ALTER COLUMN id SET DEFAULT nextval('public.brand_products_id_seq'::regclass);


--
-- Name: brands id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brands ALTER COLUMN id SET DEFAULT nextval('public.brands_id_seq'::regclass);


--
-- Name: campaign_applications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_applications ALTER COLUMN id SET DEFAULT nextval('public.campaign_applications_id_seq'::regclass);


--
-- Name: campaign_deliveries id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_deliveries ALTER COLUMN id SET DEFAULT nextval('public.campaign_deliveries_id_seq'::regclass);


--
-- Name: campaigns id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns ALTER COLUMN id SET DEFAULT nextval('public.campaigns_id_seq'::regclass);


--
-- Name: community_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_events ALTER COLUMN id SET DEFAULT nextval('public.community_events_id_seq'::regclass);


--
-- Name: community_posts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_posts ALTER COLUMN id SET DEFAULT nextval('public.community_posts_id_seq'::regclass);


--
-- Name: course_lessons id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_lessons ALTER COLUMN id SET DEFAULT nextval('public.course_lessons_id_seq'::regclass);


--
-- Name: courses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses ALTER COLUMN id SET DEFAULT nextval('public.courses_id_seq'::regclass);


--
-- Name: creator_preferences id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_preferences ALTER COLUMN id SET DEFAULT nextval('public.creator_preferences_id_seq'::regclass);


--
-- Name: creator_profiles id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_profiles ALTER COLUMN id SET DEFAULT nextval('public.creator_profiles_id_seq'::regclass);


--
-- Name: creator_social_stats id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_social_stats ALTER COLUMN id SET DEFAULT nextval('public.creator_social_stats_id_seq'::regclass);


--
-- Name: follower_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follower_history ALTER COLUMN id SET DEFAULT nextval('public.follower_history_id_seq'::regclass);


--
-- Name: follower_progress id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follower_progress ALTER COLUMN id SET DEFAULT nextval('public.follower_progress_id_seq'::regclass);


--
-- Name: learning_lessons id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_lessons ALTER COLUMN id SET DEFAULT nextval('public.learning_lessons_id_seq'::regclass);


--
-- Name: learning_sections id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_sections ALTER COLUMN id SET DEFAULT nextval('public.learning_sections_id_seq'::regclass);


--
-- Name: lesson_comments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_comments ALTER COLUMN id SET DEFAULT nextval('public.lesson_comments_id_seq'::regclass);


--
-- Name: lesson_likes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_likes ALTER COLUMN id SET DEFAULT nextval('public.lesson_likes_id_seq'::regclass);


--
-- Name: missions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions ALTER COLUMN id SET DEFAULT nextval('public.missions_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);


--
-- Name: post_comments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments ALTER COLUMN id SET DEFAULT nextval('public.post_comments_id_seq'::regclass);


--
-- Name: post_likes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes ALTER COLUMN id SET DEFAULT nextval('public.post_likes_id_seq'::regclass);


--
-- Name: product_orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_orders ALTER COLUMN id SET DEFAULT nextval('public.product_orders_id_seq'::regclass);


--
-- Name: products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);


--
-- Name: sales_checkouts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts ALTER COLUMN id SET DEFAULT nextval('public.sales_checkouts_id_seq'::regclass);


--
-- Name: sales_commission_payouts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_commission_payouts ALTER COLUMN id SET DEFAULT nextval('public.sales_commission_payouts_id_seq'::regclass);


--
-- Name: sales_customers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_customers ALTER COLUMN id SET DEFAULT nextval('public.sales_customers_id_seq'::regclass);


--
-- Name: sales_offers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_offers ALTER COLUMN id SET DEFAULT nextval('public.sales_offers_id_seq'::regclass);


--
-- Name: sales_product_costs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_product_costs ALTER COLUMN id SET DEFAULT nextval('public.sales_product_costs_id_seq'::regclass);


--
-- Name: store_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_events ALTER COLUMN id SET DEFAULT nextval('public.store_events_id_seq'::regclass);


--
-- Name: training_event_registrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_event_registrations ALTER COLUMN id SET DEFAULT nextval('public.training_event_registrations_id_seq'::regclass);


--
-- Name: training_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_events ALTER COLUMN id SET DEFAULT nextval('public.training_events_id_seq'::regclass);


--
-- Name: user_achievements id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements ALTER COLUMN id SET DEFAULT nextval('public.user_achievements_id_seq'::regclass);


--
-- Name: user_brand_interests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_brand_interests ALTER COLUMN id SET DEFAULT nextval('public.user_brand_interests_id_seq'::regclass);


--
-- Name: user_courses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_courses ALTER COLUMN id SET DEFAULT nextval('public.user_courses_id_seq'::regclass);


--
-- Name: user_follows id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows ALTER COLUMN id SET DEFAULT nextval('public.user_follows_id_seq'::regclass);


--
-- Name: user_interests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_interests ALTER COLUMN id SET DEFAULT nextval('public.user_interests_id_seq'::regclass);


--
-- Name: user_missions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_missions ALTER COLUMN id SET DEFAULT nextval('public.user_missions_id_seq'::regclass);


--
-- Name: user_permissions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions ALTER COLUMN id SET DEFAULT nextval('public.user_permissions_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: achievements achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_pkey PRIMARY KEY (id);


--
-- Name: affiliate_challenges affiliate_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_challenges
    ADD CONSTRAINT affiliate_challenges_pkey PRIMARY KEY (id);


--
-- Name: affiliate_coproducers affiliate_coproducers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coproducers
    ADD CONSTRAINT affiliate_coproducers_pkey PRIMARY KEY (id);


--
-- Name: affiliate_coproducers affiliate_coproducers_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coproducers
    ADD CONSTRAINT affiliate_coproducers_unique UNIQUE ("brandProductId", "userId");


--
-- Name: affiliate_coupons affiliate_coupons_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coupons
    ADD CONSTRAINT affiliate_coupons_code_key UNIQUE (code);


--
-- Name: affiliate_coupons affiliate_coupons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coupons
    ADD CONSTRAINT affiliate_coupons_pkey PRIMARY KEY (id);


--
-- Name: affiliate_coupons affiliate_coupons_user_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coupons
    ADD CONSTRAINT affiliate_coupons_user_key UNIQUE ("userId");


--
-- Name: affiliate_links affiliate_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_links
    ADD CONSTRAINT affiliate_links_pkey PRIMARY KEY (id);


--
-- Name: affiliate_materials affiliate_materials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_materials
    ADD CONSTRAINT affiliate_materials_pkey PRIMARY KEY (id);


--
-- Name: affiliate_order_shares affiliate_order_shares_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_order_shares
    ADD CONSTRAINT affiliate_order_shares_pkey PRIMARY KEY (id);


--
-- Name: affiliate_order_shares affiliate_order_shares_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_order_shares
    ADD CONSTRAINT affiliate_order_shares_unique UNIQUE ("orderId", "userId", role);


--
-- Name: affiliate_orders affiliate_orders_nsu_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_orders
    ADD CONSTRAINT affiliate_orders_nsu_key UNIQUE ("orderNsu");


--
-- Name: affiliate_orders affiliate_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_orders
    ADD CONSTRAINT affiliate_orders_pkey PRIMARY KEY (id);


--
-- Name: affiliate_point_rules affiliate_point_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_point_rules
    ADD CONSTRAINT affiliate_point_rules_pkey PRIMARY KEY (id);


--
-- Name: affiliate_product_points affiliate_product_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_product_points
    ADD CONSTRAINT affiliate_product_points_pkey PRIMARY KEY ("brandProductId");


--
-- Name: affiliate_sale_products affiliate_sale_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_sale_products
    ADD CONSTRAINT affiliate_sale_products_pkey PRIMARY KEY ("brandProductId");


--
-- Name: analytics_daily analytics_daily_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_daily
    ADD CONSTRAINT analytics_daily_pkey PRIMARY KEY (id);


--
-- Name: announcement_comments announcement_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_comments
    ADD CONSTRAINT announcement_comments_pkey PRIMARY KEY (id);


--
-- Name: announcement_likes announcement_likes_announcementId_userId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_likes
    ADD CONSTRAINT "announcement_likes_announcementId_userId_key" UNIQUE ("announcementId", "userId");


--
-- Name: announcement_likes announcement_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_likes
    ADD CONSTRAINT announcement_likes_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: brand_product_offers brand_product_offers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_product_offers
    ADD CONSTRAINT brand_product_offers_pkey PRIMARY KEY (id);


--
-- Name: brand_products brand_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_products
    ADD CONSTRAINT brand_products_pkey PRIMARY KEY (id);


--
-- Name: brands brands_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT brands_pkey PRIMARY KEY (id);


--
-- Name: campaign_applications campaign_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_applications
    ADD CONSTRAINT campaign_applications_pkey PRIMARY KEY (id);


--
-- Name: campaign_applications campaign_applications_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_applications
    ADD CONSTRAINT campaign_applications_unique UNIQUE ("campaignId", "userId");


--
-- Name: campaign_deliveries campaign_deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_deliveries
    ADD CONSTRAINT campaign_deliveries_pkey PRIMARY KEY (id);


--
-- Name: campaign_products campaign_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_products
    ADD CONSTRAINT campaign_products_pkey PRIMARY KEY ("campaignId", "brandProductId");


--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);


--
-- Name: community_events community_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_events
    ADD CONSTRAINT community_events_pkey PRIMARY KEY (id);


--
-- Name: community_posts community_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_posts
    ADD CONSTRAINT community_posts_pkey PRIMARY KEY (id);


--
-- Name: course_lessons course_lessons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_lessons
    ADD CONSTRAINT course_lessons_pkey PRIMARY KEY (id);


--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);


--
-- Name: creator_preferences creator_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_preferences
    ADD CONSTRAINT creator_preferences_pkey PRIMARY KEY (id);


--
-- Name: creator_preferences creator_preferences_userId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_preferences
    ADD CONSTRAINT "creator_preferences_userId_key" UNIQUE ("userId");


--
-- Name: creator_profiles creator_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_profiles
    ADD CONSTRAINT creator_profiles_pkey PRIMARY KEY (id);


--
-- Name: creator_social_stats creator_social_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_social_stats
    ADD CONSTRAINT creator_social_stats_pkey PRIMARY KEY (id);


--
-- Name: creator_social_stats creator_social_stats_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_social_stats
    ADD CONSTRAINT creator_social_stats_unique UNIQUE ("userId", platform);


--
-- Name: follower_history follower_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follower_history
    ADD CONSTRAINT follower_history_pkey PRIMARY KEY (id);


--
-- Name: follower_progress follower_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follower_progress
    ADD CONSTRAINT follower_progress_pkey PRIMARY KEY (id);


--
-- Name: learning_lessons learning_lessons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_lessons
    ADD CONSTRAINT learning_lessons_pkey PRIMARY KEY (id);


--
-- Name: learning_lessons learning_lessons_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_lessons
    ADD CONSTRAINT learning_lessons_slug_key UNIQUE (slug);


--
-- Name: learning_sections learning_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_sections
    ADD CONSTRAINT learning_sections_pkey PRIMARY KEY (id);


--
-- Name: learning_sections learning_sections_trackSlug_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_sections
    ADD CONSTRAINT "learning_sections_trackSlug_slug_key" UNIQUE ("trackSlug", slug);


--
-- Name: learning_tracks learning_tracks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_tracks
    ADD CONSTRAINT learning_tracks_pkey PRIMARY KEY (slug);


--
-- Name: lesson_comments lesson_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_comments
    ADD CONSTRAINT lesson_comments_pkey PRIMARY KEY (id);


--
-- Name: lesson_likes lesson_likes_lessonSlug_userId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_likes
    ADD CONSTRAINT "lesson_likes_lessonSlug_userId_key" UNIQUE ("lessonSlug", "userId");


--
-- Name: lesson_likes lesson_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_likes
    ADD CONSTRAINT lesson_likes_pkey PRIMARY KEY (id);


--
-- Name: missions missions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: post_comments post_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_pkey PRIMARY KEY (id);


--
-- Name: post_likes post_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT post_likes_pkey PRIMARY KEY (id);


--
-- Name: post_likes post_likes_postId_userId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT "post_likes_postId_userId_key" UNIQUE ("postId", "userId");


--
-- Name: product_orders product_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_orders
    ADD CONSTRAINT product_orders_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: sales_checkouts sales_checkouts_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT sales_checkouts_order_key UNIQUE ("orderNsu");


--
-- Name: sales_checkouts sales_checkouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT sales_checkouts_pkey PRIMARY KEY (id);


--
-- Name: sales_checkouts sales_checkouts_public_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT sales_checkouts_public_id_key UNIQUE ("publicId");


--
-- Name: sales_commission_payouts sales_commission_payouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_commission_payouts
    ADD CONSTRAINT sales_commission_payouts_pkey PRIMARY KEY (id);


--
-- Name: sales_customers sales_customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_customers
    ADD CONSTRAINT sales_customers_pkey PRIMARY KEY (id);


--
-- Name: sales_offers sales_offers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_offers
    ADD CONSTRAINT sales_offers_pkey PRIMARY KEY (id);


--
-- Name: sales_offers sales_offers_product_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_offers
    ADD CONSTRAINT sales_offers_product_slug_key UNIQUE ("brandProductId", slug);


--
-- Name: sales_product_costs sales_product_costs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_product_costs
    ADD CONSTRAINT sales_product_costs_pkey PRIMARY KEY (id);


--
-- Name: sales_product_pages sales_product_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_product_pages
    ADD CONSTRAINT sales_product_pages_pkey PRIMARY KEY ("brandProductId");


--
-- Name: store_events store_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_events
    ADD CONSTRAINT store_events_pkey PRIMARY KEY (id);


--
-- Name: training_event_registrations training_event_registrations_eventId_userId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_event_registrations
    ADD CONSTRAINT "training_event_registrations_eventId_userId_key" UNIQUE ("eventId", "userId");


--
-- Name: training_event_registrations training_event_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_event_registrations
    ADD CONSTRAINT training_event_registrations_pkey PRIMARY KEY (id);


--
-- Name: training_events training_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_events
    ADD CONSTRAINT training_events_pkey PRIMARY KEY (id);


--
-- Name: user_achievements user_achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT user_achievements_pkey PRIMARY KEY (id);


--
-- Name: user_brand_interests user_brand_interests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_brand_interests
    ADD CONSTRAINT user_brand_interests_pkey PRIMARY KEY (id);


--
-- Name: user_brand_interests user_brand_interests_userId_brandId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_brand_interests
    ADD CONSTRAINT "user_brand_interests_userId_brandId_key" UNIQUE ("userId", "brandId");


--
-- Name: user_courses user_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_courses
    ADD CONSTRAINT user_courses_pkey PRIMARY KEY (id);


--
-- Name: user_follows user_follows_followerId_followingId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT "user_follows_followerId_followingId_key" UNIQUE ("followerId", "followingId");


--
-- Name: user_follows user_follows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_pkey PRIMARY KEY (id);


--
-- Name: user_interests user_interests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_interests
    ADD CONSTRAINT user_interests_pkey PRIMARY KEY (id);


--
-- Name: user_interests user_interests_userId_interest_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_interests
    ADD CONSTRAINT "user_interests_userId_interest_key" UNIQUE ("userId", interest);


--
-- Name: user_missions user_missions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_missions
    ADD CONSTRAINT user_missions_pkey PRIMARY KEY (id);


--
-- Name: user_permissions user_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (id);


--
-- Name: user_permissions user_permissions_userId_permission_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT "user_permissions_userId_permission_key" UNIQUE ("userId", permission);


--
-- Name: users users_openId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_openId_key" UNIQUE ("openId");


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: brand_products_brand_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX brand_products_brand_slug_key ON public.brand_products USING btree ("brandId", slug);


--
-- Name: brands_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX brands_slug_key ON public.brands USING btree (slug);


--
-- Name: campaigns_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX campaigns_slug_key ON public.campaigns USING btree (slug);


--
-- Name: idx_affiliate_challenges_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_affiliate_challenges_status ON public.affiliate_challenges USING btree (status, "endsAt");


--
-- Name: idx_affiliate_links_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_affiliate_links_user ON public.affiliate_links USING btree ("userId", "createdAt");


--
-- Name: idx_affiliate_materials_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_affiliate_materials_created ON public.affiliate_materials USING btree ("createdAt" DESC);


--
-- Name: idx_affiliate_orders_affiliate; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_affiliate_orders_affiliate ON public.affiliate_orders USING btree ("affiliateUserId", status);


--
-- Name: idx_announcement_comments_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcement_comments_parent ON public.announcement_comments USING btree ("parentCommentId");


--
-- Name: idx_announcement_comments_post; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcement_comments_post ON public.announcement_comments USING btree ("announcementId");


--
-- Name: idx_announcements_channel; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_channel ON public.announcements USING btree (channel, "createdAt" DESC);


--
-- Name: idx_announcements_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_created ON public.announcements USING btree ("createdAt" DESC);


--
-- Name: idx_brand_product_offers_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brand_product_offers_product ON public.brand_product_offers USING btree ("brandProductId", "isActive");


--
-- Name: idx_brand_products_brand; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brand_products_brand ON public.brand_products USING btree ("brandId", status, "sortOrder");


--
-- Name: idx_brands_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_brands_status ON public.brands USING btree (status, "sortOrder");


--
-- Name: idx_campaign_applications_campaign; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaign_applications_campaign ON public.campaign_applications USING btree ("campaignId", status);


--
-- Name: idx_campaign_applications_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaign_applications_user ON public.campaign_applications USING btree ("userId", status);


--
-- Name: idx_campaign_deliveries_application; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaign_deliveries_application ON public.campaign_deliveries USING btree ("applicationId", "submittedAt" DESC);


--
-- Name: idx_campaign_products_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaign_products_product ON public.campaign_products USING btree ("brandProductId");


--
-- Name: idx_campaigns_brand_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_brand_status ON public.campaigns USING btree ("brandId", status);


--
-- Name: idx_campaigns_status_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_status_dates ON public.campaigns USING btree (status, "applicationOpensAt", "applicationClosesAt");


--
-- Name: idx_community_posts_channel; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_community_posts_channel ON public.community_posts USING btree (channel, "createdAt");


--
-- Name: idx_creator_social_stats_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_creator_social_stats_user ON public.creator_social_stats USING btree ("userId");


--
-- Name: idx_follower_history_user_recorded; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_follower_history_user_recorded ON public.follower_history USING btree ("userId", "recordedAt" DESC);


--
-- Name: idx_learning_lessons_section; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_learning_lessons_section ON public.learning_lessons USING btree ("sectionId");


--
-- Name: idx_learning_sections_track; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_learning_sections_track ON public.learning_sections USING btree ("trackSlug");


--
-- Name: idx_learning_tracks_brand; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_learning_tracks_brand ON public.learning_tracks USING btree ("brandId");


--
-- Name: idx_lesson_comments_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lesson_comments_parent ON public.lesson_comments USING btree ("parentCommentId");


--
-- Name: idx_lesson_comments_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lesson_comments_slug ON public.lesson_comments USING btree ("lessonSlug");


--
-- Name: idx_lesson_likes_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lesson_likes_slug ON public.lesson_likes USING btree ("lessonSlug");


--
-- Name: idx_missions_brand; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_brand ON public.missions USING btree ("brandId", "isActive");


--
-- Name: idx_notifications_user_read; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_read ON public.notifications USING btree ("userId", read, "createdAt" DESC);


--
-- Name: idx_post_comments_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_post_comments_parent ON public.post_comments USING btree ("parentCommentId");


--
-- Name: idx_post_comments_post; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_post_comments_post ON public.post_comments USING btree ("postId");


--
-- Name: idx_post_likes_post; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_post_likes_post ON public.post_likes USING btree ("postId");


--
-- Name: idx_sales_checkouts_affiliate; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_checkouts_affiliate ON public.sales_checkouts USING btree ("affiliateUserId");


--
-- Name: idx_sales_checkouts_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_checkouts_customer ON public.sales_checkouts USING btree ("customerId");


--
-- Name: idx_sales_checkouts_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_checkouts_updated ON public.sales_checkouts USING btree ("updatedAt");


--
-- Name: idx_sales_commission_payouts_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_commission_payouts_user ON public.sales_commission_payouts USING btree ("userId", "paidOn");


--
-- Name: idx_sales_offers_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_offers_product ON public.sales_offers USING btree ("brandProductId", "sortOrder");


--
-- Name: idx_sales_product_costs_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sales_product_costs_product ON public.sales_product_costs USING btree ("brandProductId");


--
-- Name: idx_store_events_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_store_events_created ON public.store_events USING btree ("createdAt");


--
-- Name: idx_store_events_event_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_store_events_event_created ON public.store_events USING btree (event, "createdAt");


--
-- Name: idx_store_events_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_store_events_product ON public.store_events USING btree ("brandProductId", "createdAt");


--
-- Name: idx_training_events_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_training_events_start ON public.training_events USING btree ("startDate");


--
-- Name: idx_training_registrations_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_training_registrations_event ON public.training_event_registrations USING btree ("eventId");


--
-- Name: idx_user_brand_interests_brand; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_brand_interests_brand ON public.user_brand_interests USING btree ("brandId");


--
-- Name: idx_user_brand_interests_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_brand_interests_user ON public.user_brand_interests USING btree ("userId");


--
-- Name: idx_user_follows_follower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_follows_follower ON public.user_follows USING btree ("followerId");


--
-- Name: idx_user_follows_following; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_follows_following ON public.user_follows USING btree ("followingId");


--
-- Name: idx_user_interests_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_interests_user ON public.user_interests USING btree ("userId");


--
-- Name: idx_user_permissions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_permissions_user ON public.user_permissions USING btree ("userId");


--
-- Name: sales_customers_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX sales_customers_email_key ON public.sales_customers USING btree (lower((email)::text)) WHERE (email IS NOT NULL);


--
-- Name: user_missions_user_mission_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_missions_user_mission_unique ON public.user_missions USING btree ("userId", "missionId");


--
-- Name: affiliate_challenges affiliate_challenges_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_challenges
    ADD CONSTRAINT "affiliate_challenges_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE SET NULL;


--
-- Name: affiliate_challenges affiliate_challenges_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_challenges
    ADD CONSTRAINT "affiliate_challenges_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: affiliate_coproducers affiliate_coproducers_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coproducers
    ADD CONSTRAINT "affiliate_coproducers_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: affiliate_coproducers affiliate_coproducers_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coproducers
    ADD CONSTRAINT "affiliate_coproducers_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: affiliate_coupons affiliate_coupons_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_coupons
    ADD CONSTRAINT "affiliate_coupons_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: affiliate_links affiliate_links_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_links
    ADD CONSTRAINT "affiliate_links_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: affiliate_links affiliate_links_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_links
    ADD CONSTRAINT "affiliate_links_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: affiliate_materials affiliate_materials_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_materials
    ADD CONSTRAINT "affiliate_materials_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE SET NULL;


--
-- Name: affiliate_materials affiliate_materials_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_materials
    ADD CONSTRAINT "affiliate_materials_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: affiliate_order_shares affiliate_order_shares_orderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_order_shares
    ADD CONSTRAINT "affiliate_order_shares_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES public.affiliate_orders(id) ON DELETE CASCADE;


--
-- Name: affiliate_order_shares affiliate_order_shares_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_order_shares
    ADD CONSTRAINT "affiliate_order_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: affiliate_orders affiliate_orders_affiliateUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_orders
    ADD CONSTRAINT "affiliate_orders_affiliateUserId_fkey" FOREIGN KEY ("affiliateUserId") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: affiliate_orders affiliate_orders_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_orders
    ADD CONSTRAINT "affiliate_orders_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE RESTRICT;


--
-- Name: affiliate_product_points affiliate_product_points_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_product_points
    ADD CONSTRAINT "affiliate_product_points_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: affiliate_sale_products affiliate_sale_products_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_sale_products
    ADD CONSTRAINT "affiliate_sale_products_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: analytics_daily analytics_daily_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_daily
    ADD CONSTRAINT "analytics_daily_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: announcement_comments announcement_comments_announcementId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_comments
    ADD CONSTRAINT "announcement_comments_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES public.announcements(id) ON DELETE CASCADE;


--
-- Name: announcement_comments announcement_comments_parentCommentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_comments
    ADD CONSTRAINT "announcement_comments_parentCommentId_fkey" FOREIGN KEY ("parentCommentId") REFERENCES public.announcement_comments(id) ON DELETE CASCADE;


--
-- Name: announcement_comments announcement_comments_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_comments
    ADD CONSTRAINT "announcement_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: announcement_likes announcement_likes_announcementId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_likes
    ADD CONSTRAINT "announcement_likes_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES public.announcements(id) ON DELETE CASCADE;


--
-- Name: announcement_likes announcement_likes_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_likes
    ADD CONSTRAINT "announcement_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: announcements announcements_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT "announcements_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: brand_product_offers brand_product_offers_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_product_offers
    ADD CONSTRAINT "brand_product_offers_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: brand_products brand_products_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_products
    ADD CONSTRAINT "brand_products_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE RESTRICT;


--
-- Name: brands brands_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT "brands_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: campaign_applications campaign_applications_campaignId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_applications
    ADD CONSTRAINT "campaign_applications_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES public.campaigns(id) ON DELETE CASCADE;


--
-- Name: campaign_applications campaign_applications_reviewedBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_applications
    ADD CONSTRAINT "campaign_applications_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: campaign_applications campaign_applications_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_applications
    ADD CONSTRAINT "campaign_applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: campaign_deliveries campaign_deliveries_applicationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_deliveries
    ADD CONSTRAINT "campaign_deliveries_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES public.campaign_applications(id) ON DELETE CASCADE;


--
-- Name: campaign_deliveries campaign_deliveries_reviewedBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_deliveries
    ADD CONSTRAINT "campaign_deliveries_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: campaign_products campaign_products_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_products
    ADD CONSTRAINT "campaign_products_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE RESTRICT;


--
-- Name: campaign_products campaign_products_campaignId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_products
    ADD CONSTRAINT "campaign_products_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES public.campaigns(id) ON DELETE CASCADE;


--
-- Name: campaigns campaigns_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT "campaigns_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE RESTRICT;


--
-- Name: campaigns campaigns_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT "campaigns_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: community_posts community_posts_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_posts
    ADD CONSTRAINT "community_posts_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: course_lessons course_lessons_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_lessons
    ADD CONSTRAINT "course_lessons_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: creator_preferences creator_preferences_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_preferences
    ADD CONSTRAINT "creator_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: creator_profiles creator_profiles_referredByUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_profiles
    ADD CONSTRAINT "creator_profiles_referredByUserId_fkey" FOREIGN KEY ("referredByUserId") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: creator_profiles creator_profiles_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_profiles
    ADD CONSTRAINT "creator_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: creator_social_stats creator_social_stats_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_social_stats
    ADD CONSTRAINT "creator_social_stats_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: follower_history follower_history_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follower_history
    ADD CONSTRAINT "follower_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: follower_progress follower_progress_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.follower_progress
    ADD CONSTRAINT "follower_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: learning_lessons learning_lessons_sectionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_lessons
    ADD CONSTRAINT "learning_lessons_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES public.learning_sections(id) ON DELETE CASCADE;


--
-- Name: learning_sections learning_sections_trackSlug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_sections
    ADD CONSTRAINT "learning_sections_trackSlug_fkey" FOREIGN KEY ("trackSlug") REFERENCES public.learning_tracks(slug) ON DELETE CASCADE;


--
-- Name: learning_tracks learning_tracks_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_tracks
    ADD CONSTRAINT "learning_tracks_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE SET NULL;


--
-- Name: lesson_comments lesson_comments_parentCommentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_comments
    ADD CONSTRAINT "lesson_comments_parentCommentId_fkey" FOREIGN KEY ("parentCommentId") REFERENCES public.lesson_comments(id) ON DELETE CASCADE;


--
-- Name: lesson_comments lesson_comments_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_comments
    ADD CONSTRAINT "lesson_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: lesson_likes lesson_likes_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_likes
    ADD CONSTRAINT "lesson_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: missions missions_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT "missions_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_actorUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT "notifications_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_parentCommentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT "post_comments_parentCommentId_fkey" FOREIGN KEY ("parentCommentId") REFERENCES public.post_comments(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_postId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT "post_comments_postId_fkey" FOREIGN KEY ("postId") REFERENCES public.community_posts(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT "post_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: post_likes post_likes_postId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT "post_likes_postId_fkey" FOREIGN KEY ("postId") REFERENCES public.community_posts(id) ON DELETE CASCADE;


--
-- Name: post_likes post_likes_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_likes
    ADD CONSTRAINT "post_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: product_orders product_orders_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_orders
    ADD CONSTRAINT "product_orders_productId_fkey" FOREIGN KEY ("productId") REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: product_orders product_orders_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_orders
    ADD CONSTRAINT "product_orders_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: products products_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT "products_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: sales_checkouts sales_checkouts_affiliateUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT "sales_checkouts_affiliateUserId_fkey" FOREIGN KEY ("affiliateUserId") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sales_checkouts sales_checkouts_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT "sales_checkouts_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE RESTRICT;


--
-- Name: sales_checkouts sales_checkouts_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT "sales_checkouts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public.sales_customers(id) ON DELETE SET NULL;


--
-- Name: sales_checkouts sales_checkouts_linkId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT "sales_checkouts_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES public.affiliate_links(id) ON DELETE SET NULL;


--
-- Name: sales_checkouts sales_checkouts_orderNsu_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_checkouts
    ADD CONSTRAINT "sales_checkouts_orderNsu_fkey" FOREIGN KEY ("orderNsu") REFERENCES public.affiliate_orders("orderNsu") ON DELETE SET NULL;


--
-- Name: sales_commission_payouts sales_commission_payouts_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_commission_payouts
    ADD CONSTRAINT "sales_commission_payouts_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sales_commission_payouts sales_commission_payouts_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_commission_payouts
    ADD CONSTRAINT "sales_commission_payouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: sales_offers sales_offers_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_offers
    ADD CONSTRAINT "sales_offers_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: sales_product_costs sales_product_costs_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_product_costs
    ADD CONSTRAINT "sales_product_costs_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: sales_product_costs sales_product_costs_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_product_costs
    ADD CONSTRAINT "sales_product_costs_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sales_product_pages sales_product_pages_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sales_product_pages
    ADD CONSTRAINT "sales_product_pages_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE CASCADE;


--
-- Name: store_events store_events_affiliateUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_events
    ADD CONSTRAINT "store_events_affiliateUserId_fkey" FOREIGN KEY ("affiliateUserId") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: store_events store_events_brandProductId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_events
    ADD CONSTRAINT "store_events_brandProductId_fkey" FOREIGN KEY ("brandProductId") REFERENCES public.brand_products(id) ON DELETE SET NULL;


--
-- Name: store_events store_events_linkId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_events
    ADD CONSTRAINT "store_events_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES public.affiliate_links(id) ON DELETE SET NULL;


--
-- Name: training_event_registrations training_event_registrations_eventId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_event_registrations
    ADD CONSTRAINT "training_event_registrations_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES public.training_events(id) ON DELETE CASCADE;


--
-- Name: training_event_registrations training_event_registrations_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_event_registrations
    ADD CONSTRAINT "training_event_registrations_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_achievements user_achievements_achievementId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT "user_achievements_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES public.achievements(id) ON DELETE CASCADE;


--
-- Name: user_achievements user_achievements_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT "user_achievements_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_brand_interests user_brand_interests_brandId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_brand_interests
    ADD CONSTRAINT "user_brand_interests_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES public.brands(id) ON DELETE CASCADE;


--
-- Name: user_brand_interests user_brand_interests_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_brand_interests
    ADD CONSTRAINT "user_brand_interests_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_courses user_courses_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_courses
    ADD CONSTRAINT "user_courses_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: user_courses user_courses_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_courses
    ADD CONSTRAINT "user_courses_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_follows user_follows_followerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT "user_follows_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_follows user_follows_followingId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT "user_follows_followingId_fkey" FOREIGN KEY ("followingId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_interests user_interests_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_interests
    ADD CONSTRAINT "user_interests_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_missions user_missions_missionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_missions
    ADD CONSTRAINT "user_missions_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES public.missions(id) ON DELETE CASCADE;


--
-- Name: user_missions user_missions_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_missions
    ADD CONSTRAINT "user_missions_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_missions user_missions_validatedBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_missions
    ADD CONSTRAINT "user_missions_validatedBy_fkey" FOREIGN KEY ("validatedBy") REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: user_permissions user_permissions_grantedBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT "user_permissions_grantedBy_fkey" FOREIGN KEY ("grantedBy") REFERENCES public.users(id);


--
-- Name: user_permissions user_permissions_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT "user_permissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: brand_product_offers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.brand_product_offers ENABLE ROW LEVEL SECURITY;

--
-- Name: brand_product_offers brand_product_offers_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY brand_product_offers_public_read ON public.brand_product_offers FOR SELECT TO anon, authenticated USING ((("isActive" = true) AND (EXISTS ( SELECT 1
   FROM (public.brand_products p
     JOIN public.brands b ON ((b.id = p."brandId")))
  WHERE ((p.id = brand_product_offers."brandProductId") AND ((p.status)::text = 'published'::text) AND ((b.status)::text = 'published'::text))))));


--
-- Name: brand_products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.brand_products ENABLE ROW LEVEL SECURITY;

--
-- Name: brand_products brand_products_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY brand_products_public_read ON public.brand_products FOR SELECT TO anon, authenticated USING ((((status)::text = 'published'::text) AND (EXISTS ( SELECT 1
   FROM public.brands b
  WHERE ((b.id = brand_products."brandId") AND ((b.status)::text = 'published'::text))))));


--
-- Name: brands; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;

--
-- Name: brands brands_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY brands_public_read ON public.brands FOR SELECT TO anon, authenticated USING (((status)::text = 'published'::text));


--
-- Name: campaign_applications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaign_applications ENABLE ROW LEVEL SECURITY;

--
-- Name: campaign_deliveries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaign_deliveries ENABLE ROW LEVEL SECURITY;

--
-- Name: campaign_products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaign_products ENABLE ROW LEVEL SECURITY;

--
-- Name: campaign_products campaign_products_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY campaign_products_public_read ON public.campaign_products FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM public.campaigns c
  WHERE ((c.id = campaign_products."campaignId") AND ((c.status)::text = ANY ((ARRAY['published'::character varying, 'closed'::character varying])::text[]))))));


--
-- Name: campaigns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

--
-- Name: campaigns campaigns_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY campaigns_public_read ON public.campaigns FOR SELECT TO anon, authenticated USING ((((status)::text = 'published'::text) OR ((status)::text = 'closed'::text)));


--
-- Name: creator_preferences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.creator_preferences ENABLE ROW LEVEL SECURITY;

--
-- Name: sales_checkouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales_checkouts ENABLE ROW LEVEL SECURITY;

--
-- Name: sales_commission_payouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales_commission_payouts ENABLE ROW LEVEL SECURITY;

--
-- Name: sales_customers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales_customers ENABLE ROW LEVEL SECURITY;

--
-- Name: sales_offers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales_offers ENABLE ROW LEVEL SECURITY;

--
-- Name: sales_product_costs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales_product_costs ENABLE ROW LEVEL SECURITY;

--
-- Name: sales_product_pages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sales_product_pages ENABLE ROW LEVEL SECURITY;

--
-- Name: store_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.store_events ENABLE ROW LEVEL SECURITY;

--
-- Name: user_brand_interests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_brand_interests ENABLE ROW LEVEL SECURITY;

--
-- Name: user_interests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_interests ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict O6BjahkcgJl1rb14dnpbJ7LViRAtOKfJFBXWqUfUajCYycdkui6rHnEaeJtcCJI

