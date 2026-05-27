--
-- PostgreSQL database dump
--

\restrict urxchriazFelVMqGqnOzZcblTuOCrgQBmR7qbiypMb12j6Cq0JxbM3Do2T5I3mE

-- Dumped from database version 14.19 (Homebrew)
-- Dumped by pg_dump version 14.19 (Homebrew)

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

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: households; Type: TABLE; Schema: public; Owner: minjaekim
--

CREATE TABLE public.households (
    id integer NOT NULL,
    unit_number text NOT NULL,
    owner_name text NOT NULL,
    email text NOT NULL,
    unpaid_balance numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    overdue_since timestamp with time zone,
    user_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.households OWNER TO minjaekim;

--
-- Name: households_id_seq; Type: SEQUENCE; Schema: public; Owner: minjaekim
--

CREATE SEQUENCE public.households_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.households_id_seq OWNER TO minjaekim;

--
-- Name: households_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: minjaekim
--

ALTER SEQUENCE public.households_id_seq OWNED BY public.households.id;


--
-- Name: imported_household_data; Type: TABLE; Schema: public; Owner: minjaekim
--

CREATE TABLE public.imported_household_data (
    id integer NOT NULL,
    unit_number text NOT NULL,
    owner_name text NOT NULL,
    email text NOT NULL,
    unpaid_balance numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    overdue_since timestamp with time zone,
    is_matched boolean DEFAULT false NOT NULL,
    matched_user_id integer,
    imported_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.imported_household_data OWNER TO minjaekim;

--
-- Name: imported_household_data_id_seq; Type: SEQUENCE; Schema: public; Owner: minjaekim
--

CREATE SEQUENCE public.imported_household_data_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.imported_household_data_id_seq OWNER TO minjaekim;

--
-- Name: imported_household_data_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: minjaekim
--

ALTER SEQUENCE public.imported_household_data_id_seq OWNED BY public.imported_household_data.id;


--
-- Name: payments; Type: TABLE; Schema: public; Owner: minjaekim
--

CREATE TABLE public.payments (
    id integer NOT NULL,
    user_id integer NOT NULL,
    amount numeric(10,2) NOT NULL,
    stripe_session_id text,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.payments OWNER TO minjaekim;

--
-- Name: payments_id_seq; Type: SEQUENCE; Schema: public; Owner: minjaekim
--

CREATE SEQUENCE public.payments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.payments_id_seq OWNER TO minjaekim;

--
-- Name: payments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: minjaekim
--

ALTER SEQUENCE public.payments_id_seq OWNED BY public.payments.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: minjaekim
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    role text DEFAULT 'user'::text NOT NULL,
    unit_number text,
    unpaid_balance numeric(10,2) DEFAULT '0'::numeric NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    password_hash text
);


ALTER TABLE public.users OWNER TO minjaekim;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: minjaekim
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.users_id_seq OWNER TO minjaekim;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: minjaekim
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: households id; Type: DEFAULT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.households ALTER COLUMN id SET DEFAULT nextval('public.households_id_seq'::regclass);


--
-- Name: imported_household_data id; Type: DEFAULT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.imported_household_data ALTER COLUMN id SET DEFAULT nextval('public.imported_household_data_id_seq'::regclass);


--
-- Name: payments id; Type: DEFAULT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.payments ALTER COLUMN id SET DEFAULT nextval('public.payments_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: households; Type: TABLE DATA; Schema: public; Owner: minjaekim
--

COPY public.households (id, unit_number, owner_name, email, unpaid_balance, overdue_since, user_id, created_at, updated_at) FROM stdin;
1	ADMIN-001	System Admin	admin@homepaypro.local	0.00	\N	2	2026-05-24 13:00:21.16605-07	2026-05-24 13:06:38.685-07
\.


--
-- Data for Name: imported_household_data; Type: TABLE DATA; Schema: public; Owner: minjaekim
--

COPY public.imported_household_data (id, unit_number, owner_name, email, unpaid_balance, overdue_since, is_matched, matched_user_id, imported_at, updated_at) FROM stdin;
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: minjaekim
--

COPY public.payments (id, user_id, amount, stripe_session_id, status, created_at, updated_at) FROM stdin;
3	1	1.00	cs_test_a13nNiL2knbJ7rg7NECCzK0EmeVvrASGRgdv62bHxvO2o7iDsXMBj940RX	completed	2026-05-23 21:44:01.098078-07	2026-05-23 21:58:32.042-07
2	1	30.00	cs_test_a1yI6BxFE2cLIVvr0w1HK5eT38YzpMfsWOUFXqKRHzNqP6ilN2ZeQKkzVl	completed	2026-05-23 21:35:17.291588-07	2026-05-23 21:58:32.443-07
1	1	36.00	cs_test_a1dg0yUBvUtw8A7DGUACoiUI6pifjZbm2ib2yqfMUrFg13sDKSZ4jGh9ZK	completed	2026-05-23 21:32:27.029722-07	2026-05-23 21:58:32.59-07
4	1	1.00	cs_test_a19pNALQN78LlonsxzUhQYqjgpBLuQmIOTWzO1gCkHqxdW9LprJI9t4jEo	completed	2026-05-23 22:05:45.136357-07	2026-05-23 22:11:34.068-07
5	1	2.00	cs_test_a1GSTVCqXnSTBSdS68cNivCt5jY0r68YH5swuNsgFOf7vBbGhssXGGpbnT	completed	2026-05-23 22:51:28.672406-07	2026-05-23 22:52:00.508-07
7	1	1.00	cs_test_a1HWlMAeAGLNcXCCDMZo5ncJLA9QVznprRBBZXbwFZCG1egn8i5SK9UfJ5	completed	2026-05-24 07:48:48.438996-07	2026-05-24 08:16:17.901-07
6	1	13.00	cs_test_a1WRMgHkhkXwms9T5bwiemDv2AQjq7mbsWeoQQJJWjKF3vYaU1auJTs9YY	completed	2026-05-24 07:39:31.107462-07	2026-05-24 08:16:18.053-07
8	1	33.00	cs_test_a1wF5SjYvAVxhRLvwXUsHLqEZ4pwghwjvJDXJIvYkyft3m8mIXBNVXyDQr	pending	2026-05-24 09:16:35.097525-07	2026-05-24 09:16:35.565-07
9	2	3.00	cs_test_a1sFmEYVUgKnrAKxmVZtJFIJme0v7GdRU3yYnJ1eD0iv38JgJZ0mjDt7ET	completed	2026-05-24 13:06:13.105616-07	2026-05-24 13:06:38.676-07
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: minjaekim
--

COPY public.users (id, name, email, role, unit_number, unpaid_balance, created_at, updated_at, password_hash) FROM stdin;
1	Minjae Kim	minjae2246@gmail.com	admin	\N	0.00	2026-05-23 21:31:51.296933-07	2026-05-24 11:33:58.629-07	\N
2	System Admin	admin@homepaypro.local	admin	ADMIN-001	0.00	2026-05-24 13:00:21.16605-07	2026-05-24 13:06:38.694-07	$2b$12$EJzklcOsnMzvuQTl5YJNqOaQn72t7a.uoo/uglIZDVHu6lPywkwVy
\.


--
-- Name: households_id_seq; Type: SEQUENCE SET; Schema: public; Owner: minjaekim
--

SELECT pg_catalog.setval('public.households_id_seq', 1, true);


--
-- Name: imported_household_data_id_seq; Type: SEQUENCE SET; Schema: public; Owner: minjaekim
--

SELECT pg_catalog.setval('public.imported_household_data_id_seq', 1, false);


--
-- Name: payments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: minjaekim
--

SELECT pg_catalog.setval('public.payments_id_seq', 9, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: minjaekim
--

SELECT pg_catalog.setval('public.users_id_seq', 2, true);


--
-- Name: households households_pkey; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.households
    ADD CONSTRAINT households_pkey PRIMARY KEY (id);


--
-- Name: households households_unit_number_unique; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.households
    ADD CONSTRAINT households_unit_number_unique UNIQUE (unit_number);


--
-- Name: imported_household_data imported_household_data_pkey; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.imported_household_data
    ADD CONSTRAINT imported_household_data_pkey PRIMARY KEY (id);


--
-- Name: imported_household_data imported_household_data_unit_number_unique; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.imported_household_data
    ADD CONSTRAINT imported_household_data_unit_number_unique UNIQUE (unit_number);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: minjaekim
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- PostgreSQL database dump complete
--

\unrestrict urxchriazFelVMqGqnOzZcblTuOCrgQBmR7qbiypMb12j6Cq0JxbM3Do2T5I3mE

