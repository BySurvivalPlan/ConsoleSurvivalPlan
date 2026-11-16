--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9 (415ebe8)
-- Dumped by pg_dump version 16.9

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
-- Name: SCHEMA "public"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA "public" IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = "heap";

--
-- Name: customer_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."customer_orders" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "customer_id" character varying NOT NULL,
    "service_id" character varying NOT NULL,
    "order_type" "text" NOT NULL,
    "full_address" "text" NOT NULL,
    "city" "text" NOT NULL,
    "building_number" "text" NOT NULL,
    "latitude" numeric(10,8),
    "longitude" numeric(11,8),
    "payment_method" "text" DEFAULT 'cash_on_delivery'::"text" NOT NULL,
    "total_price" numeric(10,2) NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "technician_id" character varying,
    "rating" integer
);


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."customers" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "phone" "text" NOT NULL,
    "name" "text",
    "email" "text",
    "address" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"()
);


--
-- Name: form_responses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."form_responses" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "customer_order_id" character varying NOT NULL,
    "form_id" character varying NOT NULL,
    "technician_id" character varying NOT NULL,
    "answers" "text" NOT NULL,
    "completed_at" timestamp without time zone DEFAULT "now"()
);


--
-- Name: forms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."forms" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "name_ar" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "description_ar" "text",
    "description_en" "text",
    "linked_order_id" character varying,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"()
);


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."orders" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "title_ar" "text" NOT NULL,
    "title_en" "text" NOT NULL,
    "description_ar" "text",
    "description_en" "text",
    "image_url" "text",
    "icon_name" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL
);


--
-- Name: otps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."otps" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "phone" "text" NOT NULL,
    "code" "text" NOT NULL,
    "expires_at" timestamp without time zone NOT NULL,
    "used" boolean DEFAULT false NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"()
);


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."questions" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "form_id" character varying NOT NULL,
    "label_ar" "text" NOT NULL,
    "label_en" "text" NOT NULL,
    "type" "text" NOT NULL,
    "required" boolean DEFAULT false NOT NULL,
    "order_index" integer NOT NULL,
    "options" "text",
    "table_columns" "text"
);


--
-- Name: reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."reports" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "client_name" "text" NOT NULL,
    "client_address" "text",
    "department_id" character varying,
    "technician_id" character varying,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "rating" integer,
    "visit_date" timestamp without time zone,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "form_id" character varying
);


--
-- Name: sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."sections" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "name_ar" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "description_ar" "text",
    "description_en" "text",
    "image_url" "text",
    "icon_url" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL
);


--
-- Name: services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."services" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "name_ar" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "description_ar" "text",
    "description_en" "text",
    "image_url" "text",
    "icon_url" "text",
    "section_id" character varying NOT NULL,
    "form_id" character varying NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "buy_price" numeric(10,2),
    "maintenance_price" numeric(10,2),
    "buy_description_ar" "text",
    "buy_description_en" "text",
    "maintenance_description_ar" "text",
    "maintenance_description_en" "text"
);


--
-- Name: social_media_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."social_media_links" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "name_ar" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "icon_url" "text" NOT NULL,
    "url" "text" NOT NULL,
    "order_index" integer DEFAULT 0 NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL
);


--
-- Name: sub_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."sub_orders" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "order_id" character varying NOT NULL,
    "name_ar" "text" NOT NULL,
    "name_en" "text" NOT NULL,
    "description_ar" "text",
    "description_en" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE "public"."users" (
    "id" character varying DEFAULT "gen_random_uuid"() NOT NULL,
    "username" "text" NOT NULL,
    "password" "text" NOT NULL,
    "name" "text" NOT NULL,
    "email" "text",
    "phone" "text",
    "role" "text" DEFAULT 'technician'::"text" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "image_url" "text",
    "created_at" timestamp without time zone DEFAULT "now"()
);


--
-- Data for Name: customer_orders; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('eeb3fc11-8774-4d2c-acb0-113ed2352f0b', 'f399cb00-5762-4586-9459-8d5eb6e7d232', 'af88837f-9106-4e2a-8772-8e78ed779d61', 'maintenance', 'cgh', 'hfff', 'fffb', NULL, NULL, 'cash_on_delivery', 88.00, 'pending', '2025-10-27 10:25:44.062493', NULL, NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('f0dfd143-5be9-48f3-b23c-136a7de6f169', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '1af27add-6dfb-43a1-95ea-fd2ab297f6c0', 'maintenance', 'ghhh', 'hgg', 'bgg', NULL, NULL, 'cash_on_delivery', 100.00, 'pending', '2025-10-27 10:29:48.837594', NULL, NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('72fa416c-165a-4fc8-9e96-89b0919068ae', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '2bb269e9-5085-4e78-9ac1-d330612baf0d', 'maintenance', 'vvg', 'fff', 'ghgg', 32.02974500, 35.87329500, 'cash_on_delivery', 30.00, 'pending', '2025-10-27 10:43:26.67452', NULL, NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('a8e609d4-5597-43c8-8c78-3e4d6d47076e', 'f399cb00-5762-4586-9459-8d5eb6e7d232', 'a1b92890-6f95-4660-b0da-142bf9098388', 'buy', 'fff', 'yyyy', 'ccfg', NULL, NULL, 'cash_on_delivery', 100.00, 'pending', '2025-10-27 10:52:02.046289', NULL, NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('9fdd6a6d-1d3b-499f-afec-b7d87dbf8158', 'f399cb00-5762-4586-9459-8d5eb6e7d232', 'a1b92890-6f95-4660-b0da-142bf9098388', 'buy', 'hgh', 'ree', 'ff', NULL, NULL, 'cash_on_delivery', 100.00, 'pending', '2025-10-27 10:58:28.212175', NULL, NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('96591703-4f7e-4373-b579-742039914e36', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '4aaa37e1-7251-48d2-b9a0-c6212b70bbe6', 'buy', 'hjghj', 'khjkjh', 'khjkhjk', 37.42199830, -122.08400000, 'cash_on_delivery', 150.00, 'completed', '2025-10-28 20:59:46.140621', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('f0dd607d-1b53-44c2-b56e-7a68e6d52eb4', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '4aaa37e1-7251-48d2-b9a0-c6212b70bbe6', 'maintenance', 'tryr', 'yrtyt', 'ytryrtyrty', 37.42199830, -122.08400000, 'cash_on_delivery', 75.00, 'cancelled', '2025-10-28 21:00:23.9193', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('077ee31a-215a-4a94-a32e-f04c27a9b02f', 'f399cb00-5762-4586-9459-8d5eb6e7d232', 'a1b92890-6f95-4660-b0da-142bf9098388', 'buy', 'تبتب', 'بتبوي', 'بنبزي', 32.02992030, 35.87350870, 'cash_on_delivery', 100.00, 'cancelled', '2025-10-27 12:46:13.090711', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('9d4be6db-5e45-4cd9-b962-7d4b3899f32e', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '91a7b0a3-b06c-40dc-bf86-1b57ed9f90b6', 'buy', 'hdvg', 'bffv', '46', 32.02978660, 35.87348950, 'cash_on_delivery', 22.00, 'completed', '2025-10-28 11:10:08.043088', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('33719939-48d4-4deb-9ed6-9524147c3a62', 'f399cb00-5762-4586-9459-8d5eb6e7d232', 'af88837f-9106-4e2a-8772-8e78ed779d61', 'buy', '665', 'fgg', 'trf', 32.02974500, 35.87329500, 'cash_on_delivery', 73.96, 'completed', '2025-10-27 10:21:24.327976', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('cbb67273-ff55-4365-a28a-edf7392c4a41', 'f399cb00-5762-4586-9459-8d5eb6e7d232', 'a1b92890-6f95-4660-b0da-142bf9098388', 'maintenance', 'eyyy', 'tre', 'fffg', NULL, NULL, 'cash_on_delivery', 50.00, 'pending', '2025-10-27 11:09:48.203328', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('6d725e9c-ac96-43de-a158-028ae0df0537', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '4aaa37e1-7251-48d2-b9a0-c6212b70bbe6', 'maintenance', 'ثىيى', 'ىثىيى', 'بةبةق', 32.02990570, 35.87351370, 'cash_on_delivery', 75.00, 'pending', '2025-10-29 10:44:27.875617', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', NULL);
INSERT INTO "public"."customer_orders" ("id", "customer_id", "service_id", "order_type", "full_address", "city", "building_number", "latitude", "longitude", "payment_method", "total_price", "status", "created_at", "technician_id", "rating") VALUES ('d2fcba9b-d058-4496-8d51-55f4c62cb9b0', 'f399cb00-5762-4586-9459-8d5eb6e7d232', '1af27add-6dfb-43a1-95ea-fd2ab297f6c0', 'maintenance', 'ggh', 'amman', '76', 32.02978800, 35.87352510, 'cash_on_delivery', 100.00, 'completed', '2025-10-28 07:27:20.044564', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', 2);


--
-- Data for Name: customers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."customers" ("id", "phone", "name", "email", "address", "status", "created_at") VALUES ('0ef78699-2669-4584-b3c0-2e3d20f6f592', '+1234567890', NULL, NULL, NULL, 'active', '2025-10-26 19:39:28.81496');
INSERT INTO "public"."customers" ("id", "phone", "name", "email", "address", "status", "created_at") VALUES ('0465793f-3fdd-49dd-81f8-d5735892a2ce', '962', NULL, NULL, NULL, 'active', '2025-10-26 19:59:10.710501');
INSERT INTO "public"."customers" ("id", "phone", "name", "email", "address", "status", "created_at") VALUES ('9a439f48-ca31-48e7-8e10-5b560222a88a', '962786729637', NULL, NULL, NULL, 'active', '2025-10-26 20:03:20.332376');
INSERT INTO "public"."customers" ("id", "phone", "name", "email", "address", "status", "created_at") VALUES ('a80138a2-a19b-4298-9bee-76978920df10', 'FyAJr4DVX8', NULL, NULL, NULL, 'active', '2025-10-26 20:43:57.233803');
INSERT INTO "public"."customers" ("id", "phone", "name", "email", "address", "status", "created_at") VALUES ('f399cb00-5762-4586-9459-8d5eb6e7d232', '962147852369', NULL, NULL, NULL, 'active', '2025-10-26 20:58:38.249849');


--
-- Data for Name: form_responses; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."form_responses" ("id", "customer_order_id", "form_id", "technician_id", "answers", "completed_at") VALUES ('9c178c42-a1a8-413f-94d2-4fe30f6b80ef', '96591703-4f7e-4373-b579-742039914e36', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', '{"bd856714-1e4d-44ba-96fe-700b8e84d555":"hfg","5bfd2bbf-163c-4d6f-9703-218f6acc431a":14,"4bc119f0-4851-48a9-8ecd-5befdaa578d5":"لا","fe4644c0-53c0-4f43-b5a0-765a25fc4322":[],"debb4973-c4e2-46e6-9572-819cd478f455":[]}', '2025-10-28 21:32:50.2459');
INSERT INTO "public"."form_responses" ("id", "customer_order_id", "form_id", "technician_id", "answers", "completed_at") VALUES ('5123b9c9-dc9e-410d-99fb-027ffa088ccd', '9d4be6db-5e45-4cd9-b962-7d4b3899f32e', 'aedcee9f-02c9-4ed8-a0ba-fb9a70b78f6a', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', '{}', '2025-10-29 10:24:45.733401');
INSERT INTO "public"."form_responses" ("id", "customer_order_id", "form_id", "technician_id", "answers", "completed_at") VALUES ('f8c12815-787b-4e4f-80dc-0f9b3e0bcfcf', '33719939-48d4-4deb-9ed6-9524147c3a62', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', '{"2709e1ce-36ce-48d7-8e26-9e8597732fba":"yes","f745b4fd-da69-4c77-a287-8240c2c7938a":"نعم "}', '2025-10-29 10:25:01.650434');
INSERT INTO "public"."form_responses" ("id", "customer_order_id", "form_id", "technician_id", "answers", "completed_at") VALUES ('ba54388c-0f3c-4ce8-8c6d-c99a3bd77330', 'd2fcba9b-d058-4496-8d51-55f4c62cb9b0', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'd8a05cea-e13c-4fdd-b841-3ed871f9770b', '{"2709e1ce-36ce-48d7-8e26-9e8597732fba":"yes","f745b4fd-da69-4c77-a287-8240c2c7938a":"نعم "}', '2025-10-29 10:26:33.312035');


--
-- Data for Name: forms; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."forms" ("id", "name_ar", "name_en", "description_ar", "description_en", "linked_order_id", "status", "created_at") VALUES ('aedcee9f-02c9-4ed8-a0ba-fb9a70b78f6a', 'تركيب الشبكة', 'Network Installation', NULL, NULL, NULL, 'active', '2025-10-26 07:23:24.669914');
INSERT INTO "public"."forms" ("id", "name_ar", "name_en", "description_ar", "description_en", "linked_order_id", "status", "created_at") VALUES ('dc52175e-5cce-467d-ae0e-9633ff2d6401', 'صيانة الكاميرات', 'Camera Maintenance', '', '', '8a93b6d1-2772-41bb-982f-6738ef6ff0bd', 'active', '2025-10-26 07:23:24.669914');
INSERT INTO "public"."forms" ("id", "name_ar", "name_en", "description_ar", "description_en", "linked_order_id", "status", "created_at") VALUES ('508b9d23-3a8e-4711-9ae6-4090cc1ca385', 'صصصص', 'wwwwwww', 'صصصص', 'wwwwwww', '862734f6-dd51-4b8a-a58a-7c30c2f92b80', 'active', '2025-10-26 12:07:05.444051');
INSERT INTO "public"."forms" ("id", "name_ar", "name_en", "description_ar", "description_en", "linked_order_id", "status", "created_at") VALUES ('8a51f1d5-168b-4f81-8279-060de42eabcc', 'كاميرة 2', 'camera2', 'ثصضثصض', 'ثصثضصث', '8a93b6d1-2772-41bb-982f-6738ef6ff0bd', 'active', '2025-10-28 11:01:03.635066');
INSERT INTO "public"."forms" ("id", "name_ar", "name_en", "description_ar", "description_en", "linked_order_id", "status", "created_at") VALUES ('c61aa1da-1499-461e-ae25-336f24362b1f', 'Test Form', 'Test Form', 'Test Form', 'Test Form', NULL, 'active', '2025-10-28 20:40:13.736259');


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."orders" ("id", "title_ar", "title_en", "description_ar", "description_en", "image_url", "icon_name", "status") VALUES ('8a93b6d1-2772-41bb-982f-6738ef6ff0bd', 'الكاميرات', 'Cameras Department', 'حلول المراقبة والرصد', 'Surveillance & Monitoring Solutions', NULL, NULL, 'active');
INSERT INTO "public"."orders" ("id", "title_ar", "title_en", "description_ar", "description_en", "image_url", "icon_name", "status") VALUES ('862734f6-dd51-4b8a-a58a-7c30c2f92b80', 'الشبكات', 'Networking Solutions', 'البنية التحتية وخدمات الاتصال', 'Infrastructure & Connectivity Services', NULL, NULL, 'active');
INSERT INTO "public"."orders" ("id", "title_ar", "title_en", "description_ar", "description_en", "image_url", "icon_name", "status") VALUES ('1bbe3b5a-c973-403b-b274-30f5e632bb2a', 'الأمن', 'Security Systems', 'أنظمة الأمن والمراقبة', 'Security and surveillance systems', NULL, NULL, 'active');


--
-- Data for Name: otps; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."otps" ("id", "phone", "code", "expires_at", "used", "created_at") VALUES ('1f688e63-7880-44b0-a1b7-ffd90e3ea00f', '962147852369', '371549', '2025-10-28 20:57:34.54', true, '2025-10-28 20:52:34.623571');


--
-- Data for Name: questions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('2709e1ce-36ce-48d7-8e26-9e8597732fba', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'صيانة دورية ', 'صيانة دورية ', 'singleChoice', true, 0, '["yes","no"]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('f0f53254-2792-4a35-b91f-9f2c2c310ef7', '508b9d23-3a8e-4711-9ae6-4090cc1ca385', 'صصصص', 'صصصص', 'singleChoice', true, 0, '["نعم","لا"]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('2b248fc5-ee52-4857-bc18-415978b84ed0', '508b9d23-3a8e-4711-9ae6-4090cc1ca385', 'ببببب', 'بببببب', 'singleChoice', false, 1, '["نعم","لا"]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('f745b4fd-da69-4c77-a287-8240c2c7938a', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'يثؤبصثبرثصر', 'dwdewfcwef', 'singleChoice', true, 1, '["نعم ","لا "]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('258f1519-4b81-4a36-8098-68aa5abf2370', '8a51f1d5-168b-4f81-8279-060de42eabcc', 'تركيب كاميرات', 'WWWEW', 'singleChoice', true, 0, '["نعم ","لا "]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('5bfd2bbf-163c-4d6f-9703-218f6acc431a', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'سؤال رقمي', 'Number Question', 'number', true, 2, '', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('649d28d0-e3f2-4387-b431-6a4f1d227cd0', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'سؤال التاريخ', 'Date Question', 'date', false, 3, '', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('4bc119f0-4851-48a9-8ecd-5befdaa578d5', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'سؤال اختيار واحد', 'Single Choice Question', 'singleChoice', true, 4, '["نعم","لا"]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('fe4644c0-53c0-4f43-b5a0-765a25fc4322', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'سؤال اختيار من متعدد', 'Multiple Choice Question', 'multiChoice', false, 5, '["سقف","جدار","عزل"]', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('debb4973-c4e2-46e6-9572-819cd478f455', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'سؤال الجدول', 'Table Question', 'table', true, 6, '', '[{"labelEn":"Column 1","labelAr":"العمود الأول"},{"labelEn":"Column 2","labelAr":"العمود الثاني"}]');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('bd856714-1e4d-44ba-96fe-700b8e84d555', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'السؤال الأول', 'First Question', 'text', true, 1, '', '');
INSERT INTO "public"."questions" ("id", "form_id", "label_ar", "label_en", "type", "required", "order_index", "options", "table_columns") VALUES ('108de16d-d34b-4b80-9581-b5445a5a5790', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'سؤال متعدد الأسطر', 'Multi Line Question', 'multiline', false, 0, '', '');


--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: sections; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."sections" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "status") VALUES ('f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'كميرات', 'camera', 'كميرات', 'camera', 'https://images.pexels.com/photos/12129379/pexels-photo-12129379.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2', '', 'active');
INSERT INTO "public"."sections" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "status") VALUES ('3bc92d41-2d11-41b3-b2bf-2387a1f6e401', 'تالبا', 'fdsf', 'ابلالبا', 'gfdg', 'https://thumbs.dreamstime.com/b/autumn-nature-landscape-colorful-forest-autumn-nature-landscape-colorful-forest-morning-sunlight-131400332.jpg', 'https://cdn-icons-png.flaticon.com/128/18304/18304447.png', 'active');
INSERT INTO "public"."sections" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "status") VALUES ('19d7ae06-ca71-45de-b37b-7544be34266f', 'تركيب 2', 'camera2', 'صييثي', 'WWWW', 'https://images.pexels.com/photos/12129379/pexels-photo-12129379.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2', '', 'active');


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('a1b92890-6f95-4660-b0da-142bf9098388', 'تركيب كاميرة ', 'camera', '', '', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR9YYh5Fk1u9VsWWr1MhkyQeOzeNbtnnMO96g&s', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'active', 100.00, 50.00, NULL, NULL, NULL, NULL);
INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('8b8fb591-9f41-4dcf-9856-4ac06976b3b0', 'gfdgsfd', 'dsadasdgfs', 'ggdfg', 'fdsgsfdgsfd', 'https://images.pexels.com/photos/1054655/pexels-photo-1054655.jpeg?cs=srgb&dl=pexels-hsapir-1054655.jpg&fm=jpg', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'active', 100.00, NULL, NULL, NULL, NULL, NULL);
INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('2bb269e9-5085-4e78-9ac1-d330612baf0d', 'fdgfd', 'gfdg', 'fdgfdh', 'gfdhgfdh', 'https://media.istockphoto.com/id/814423752/photo/eye-of-model-with-colorful-art-make-up-close-up.jpg?s=612x612&w=0&k=20&c=l15OdMWjgCKycMMShP8UK94ELVlEGvt7GmB_esHWPYE=', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'active', NULL, 30.00, NULL, NULL, NULL, NULL);
INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('1af27add-6dfb-43a1-95ea-fd2ab297f6c0', 'asdfasdf', 'safsd', 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry''s standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.', 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry''s standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.', 'https://image-processor-storage.s3.us-west-2.amazonaws.com/images/3cf61c1011912a2173ea4dfa260f1108/halo-of-neon-ring-illuminated-in-the-stunning-landscape-of-yosemite.jpg', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'active', 150.00, 100.00, NULL, NULL, NULL, NULL);
INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('af88837f-9106-4e2a-8772-8e78ed779d61', 'sdf', 'fsdf', 'sdafasdf', 'https://images.unsplash.com/photo-1526779259212-939e64788e3c?ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8M3x8ZnJlZSUyMGltYWdlc3xlbnwwfHwwfHx8MA%3D%3D&fm=jpg&q=60&w=3000', 'https://images.unsplash.com/photo-1526779259212-939e64788e3c?ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8M3x8ZnJlZSUyMGltYWdlc3xlbnwwfHwwfHx8MA%3D%3D&fm=jpg&q=60&w=3000', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'dc52175e-5cce-467d-ae0e-9633ff2d6401', 'active', 73.96, 88.00, 'fsdafsdaf', '1471741472574575757', 'trhtrehtrehtrheh', '5tretergtrehetrhtrhtrhtrhtrhtreh');
INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('91a7b0a3-b06c-40dc-bf86-1b57ed9f90b6', 'كاميرة 2', 'camera', 'ثصضثضص', 'WWW', 'https://images.pexels.com/photos/12129379/pexels-photo-12129379.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'aedcee9f-02c9-4ed8-a0ba-fb9a70b78f6a', 'active', 22.00, 23.00, 'EQWEQW', 'WEQW', 'يثصيثص', 'EWQEQW');
INSERT INTO "public"."services" ("id", "name_ar", "name_en", "description_ar", "description_en", "image_url", "icon_url", "section_id", "form_id", "status", "buy_price", "maintenance_price", "buy_description_ar", "buy_description_en", "maintenance_description_ar", "maintenance_description_en") VALUES ('4aaa37e1-7251-48d2-b9a0-c6212b70bbe6', 'تجربة نهائية', 'Final Test', 'وريم إيبسوم(Lorem Ipsum) هو ببساطة نص شكلي (بمعنى أن الغاية هي الشكل وليس المحتوى) ويُستخدم في صناعات المطابع ودور النشر. كان لوريم إيبسوم ولايزال المعيار للنص الشكلي منذ القرن الخامس عشر عندما قامت مطبعة مجهولة برص مجموعة من الأحرف بشكل عشوائي أخذتها من نص', 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry''s standard dummy text ever since the 1500s', 'https://cdn.prod.website-files.com/64022de562115a8189fe542a/68962edbe304a006c7052f0a_6478a9bd7ee8050819896f33_Mandatory-Questions-In-Surveys-Yes-Or-No.jpeg', '', 'f7db4664-4779-4a9a-8ba0-5ce9102ed3ff', 'c61aa1da-1499-461e-ae25-336f24362b1f', 'active', 150.00, 75.00, 'لافاَ للإعتقاد السائد فإن لوريم إيبسوم ليس نصاَ عشوائياً، بل إن له جذور في الأدب اللاتيني الكلاسيكي منذ العام 45 قبل الميلاد، مما يجعله أكثر من 2000 عام في القدم. قام البروفيسور "ريتشارد ماك لينتوك', 't is a long established fact that a reader will be distracted by the readable content of a page when looking at its layout. The point of using Lorem Ipsum is that it has a more-or-less normal distribution of letters', 'هنالك العديد من الأنواع المتوفرة لنصوص لوريم إيبسوم، ولكن الغالبية تم تعديلها بشكل ما عبر إدخال بعض النوادر أو الكلمات العشوائية إلى النص. إن كنت تريد أن تستخدم نص لوريم إيبسوم ما، عليك أن تتحقق', 'There are many variations of passages of Lorem Ipsum available, but the majority have suffered alteration in some form, by injected humour, or randomised words which don''t look even slightly believable.');


--
-- Data for Name: social_media_links; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."social_media_links" ("id", "name_ar", "name_en", "icon_url", "url", "order_index", "status") VALUES ('0c19a386-e15b-445e-968d-8d94cc1fe774', 'فيسبوك', 'Facebook', 'https://upload.wikimedia.org/wikipedia/commons/5/51/Facebook_f_logo_%282019%29.svg', 'https://www.facebook.com/yourcompany', 1, 'active');
INSERT INTO "public"."social_media_links" ("id", "name_ar", "name_en", "icon_url", "url", "order_index", "status") VALUES ('559d93a1-4c1f-47b8-8f8a-3408a9a3e449', 'تويتر', 'Twitter', 'https://upload.wikimedia.org/wikipedia/commons/6/6f/Logo_of_Twitter.svg', 'https://twitter.com/yourcompany', 2, 'active');
INSERT INTO "public"."social_media_links" ("id", "name_ar", "name_en", "icon_url", "url", "order_index", "status") VALUES ('a0698ea3-4f99-4f1d-bd8d-098dfa70c9eb', 'إنستجرام', 'Instagram', 'https://upload.wikimedia.org/wikipedia/commons/a/a5/Instagram_icon.png', 'https://www.instagram.com/yourcompany', 3, 'active');
INSERT INTO "public"."social_media_links" ("id", "name_ar", "name_en", "icon_url", "url", "order_index", "status") VALUES ('1ffe4348-4d28-44d5-85d3-b070a8cdf2e1', 'لينكد إن', 'LinkedIn', 'https://upload.wikimedia.org/wikipedia/commons/c/ca/LinkedIn_logo_initials.png', 'https://www.linkedin.com/company/yourcompany', 4, 'active');
INSERT INTO "public"."social_media_links" ("id", "name_ar", "name_en", "icon_url", "url", "order_index", "status") VALUES ('41bbc15b-3533-4651-946f-2efdcb76252d', 'واتساب', 'WhatsApp', 'https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg', 'https://wa.me/966500000000', 5, 'active');
INSERT INTO "public"."social_media_links" ("id", "name_ar", "name_en", "icon_url", "url", "order_index", "status") VALUES ('e3408c9d-dc6b-4314-acbb-2174fc765d04', 'يوتيوب', 'YouTube', 'https://upload.wikimedia.org/wikipedia/commons/0/09/YouTube_full-color_icon_%282017%29.svg', 'https://www.youtube.com/@yourcompany', 6, 'inactive');


--
-- Data for Name: sub_orders; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO "public"."users" ("id", "username", "password", "name", "email", "phone", "role", "status", "image_url", "created_at") VALUES ('7fa8cfd6-ed90-4924-bb8a-bf18a9fff418', 'admin', '$2b$10$/FNKnfXv0PhBfk.pE4V/IO1tBtEtxV5w8bZPEMJty8B8H3r6WXJHi', 'Admin User', 'admin@company.com', '+1234567890', 'admin', 'active', NULL, '2025-10-25 14:25:14.101622');
INSERT INTO "public"."users" ("id", "username", "password", "name", "email", "phone", "role", "status", "image_url", "created_at") VALUES ('d8a05cea-e13c-4fdd-b841-3ed871f9770b', 'osama', '$2b$10$OxmPJL.8N4L5t31Afj.G8eEtYrX3.HaHfzYSEplemTg276Gmpdh2q', 'Osama Assaf', 'osama.assaf.o@gmail.com', '0786729637', 'technician', 'active', NULL, '2025-10-28 19:46:06.323519');


--
-- Name: customer_orders customer_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."customer_orders"
    ADD CONSTRAINT "customer_orders_pkey" PRIMARY KEY ("id");


--
-- Name: customers customers_phone_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_phone_unique" UNIQUE ("phone");


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("id");


--
-- Name: form_responses form_responses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."form_responses"
    ADD CONSTRAINT "form_responses_pkey" PRIMARY KEY ("id");


--
-- Name: forms forms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."forms"
    ADD CONSTRAINT "forms_pkey" PRIMARY KEY ("id");


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("id");


--
-- Name: otps otps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."otps"
    ADD CONSTRAINT "otps_pkey" PRIMARY KEY ("id");


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."questions"
    ADD CONSTRAINT "questions_pkey" PRIMARY KEY ("id");


--
-- Name: reports reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_pkey" PRIMARY KEY ("id");


--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."sections"
    ADD CONSTRAINT "sections_pkey" PRIMARY KEY ("id");


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."services"
    ADD CONSTRAINT "services_pkey" PRIMARY KEY ("id");


--
-- Name: social_media_links social_media_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."social_media_links"
    ADD CONSTRAINT "social_media_links_pkey" PRIMARY KEY ("id");


--
-- Name: sub_orders sub_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."sub_orders"
    ADD CONSTRAINT "sub_orders_pkey" PRIMARY KEY ("id");


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");


--
-- Name: users users_username_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_username_unique" UNIQUE ("username");


--
-- Name: customer_orders customer_orders_customer_id_customers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."customer_orders"
    ADD CONSTRAINT "customer_orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id");


--
-- Name: customer_orders customer_orders_service_id_services_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."customer_orders"
    ADD CONSTRAINT "customer_orders_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id");


--
-- Name: customer_orders customer_orders_technician_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."customer_orders"
    ADD CONSTRAINT "customer_orders_technician_id_users_id_fk" FOREIGN KEY ("technician_id") REFERENCES "public"."users"("id");


--
-- Name: form_responses form_responses_customer_order_id_customer_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."form_responses"
    ADD CONSTRAINT "form_responses_customer_order_id_customer_orders_id_fk" FOREIGN KEY ("customer_order_id") REFERENCES "public"."customer_orders"("id");


--
-- Name: form_responses form_responses_form_id_forms_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."form_responses"
    ADD CONSTRAINT "form_responses_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id");


--
-- Name: form_responses form_responses_technician_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."form_responses"
    ADD CONSTRAINT "form_responses_technician_id_users_id_fk" FOREIGN KEY ("technician_id") REFERENCES "public"."users"("id");


--
-- Name: forms forms_linked_order_id_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."forms"
    ADD CONSTRAINT "forms_linked_order_id_orders_id_fk" FOREIGN KEY ("linked_order_id") REFERENCES "public"."orders"("id");


--
-- Name: questions questions_form_id_forms_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."questions"
    ADD CONSTRAINT "questions_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE CASCADE;


--
-- Name: reports reports_department_id_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_department_id_orders_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."orders"("id");


--
-- Name: reports reports_form_id_forms_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id");


--
-- Name: reports reports_technician_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_technician_id_users_id_fk" FOREIGN KEY ("technician_id") REFERENCES "public"."users"("id");


--
-- Name: services services_form_id_forms_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."services"
    ADD CONSTRAINT "services_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id");


--
-- Name: services services_section_id_sections_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."services"
    ADD CONSTRAINT "services_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id");


--
-- Name: sub_orders sub_orders_order_id_orders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY "public"."sub_orders"
    ADD CONSTRAINT "sub_orders_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id");


--
-- PostgreSQL database dump complete
--

