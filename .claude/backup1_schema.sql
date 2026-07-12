--
-- PostgreSQL database dump
--

\restrict 6VFEmdJ1hjg6aWrtW1fcPo2Ybbqp8uth08G7GdK2Ap7WCGm63a3uat5bxtruUbD

-- Dumped from database version 17.4 (Debian 17.4-1.pgdg120+2)
-- Dumped by pg_dump version 17.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: cart_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.cart_status AS ENUM (
    'pending',
    'completed'
);


--
-- Name: course_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.course_status AS ENUM (
    'soon',
    'finished',
    'archived',
    'active',
    'inactive'
);


--
-- Name: enrollment_progress; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enrollment_progress AS ENUM (
    'learning',
    'signed in',
    'completed'
);


--
-- Name: add_to_cart(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.add_to_cart(p_user_id uuid, p_course_id uuid) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    cart_json json;
    final_courses uuid[];
BEGIN
    IF EXISTS (
        SELECT 1 FROM cart
        WHERE user_id = p_user_id AND status = 'pending'
    ) THEN

        SELECT ARRAY(
            SELECT DISTINCT unnest(array_cat(c.courses_id, ARRAY[p_course_id]))
        )
        INTO final_courses
        FROM cart c
        WHERE c.user_id = p_user_id AND c.status = 'pending';

        UPDATE cart
        SET 
            courses_id = final_courses,
            total = (
                SELECT COALESCE(SUM(price), 0)
                FROM courses
                WHERE id = ANY(final_courses)
            ),
            updated_at = now()
        WHERE user_id = p_user_id AND status = 'pending';

    ELSE

        final_courses := ARRAY[p_course_id];

        INSERT INTO cart (user_id, courses_id, total, status, created_at, updated_at)
        VALUES (
            p_user_id,
            final_courses,
            (SELECT COALESCE(SUM(price), 0) FROM courses WHERE id = p_course_id),
            'pending',
            now(),
            now()
        );
    END IF;

    SELECT json_agg(json_build_object(
        'uuid', c.uuid,
        'user_id', c.user_id,
        'courses_id', c.courses_id,
        'total', c.total,
        'status', c.status,
        'created_at', c.created_at,
        'updated_at', c.updated_at
    ))
    INTO cart_json
    FROM cart c
    WHERE c.user_id = p_user_id AND c.status = 'pending';

    RETURN cart_json;
END;
$$;


--
-- Name: create_otp(text, text, interval); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_otp(phone_e164 text, otp_code text, expires_in interval) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    otp_hash bytea;
BEGIN
    otp_hash := digest(otp_code, 'sha256');

    INSERT INTO otp_by_phone (phone_e164, otp_code_hash, expires_at)
    VALUES (
        phone_e164,
        otp_hash,
        now() + expires_in
    );

    RETURN jsonb_build_object('success', true);
END;
$$;


--
-- Name: get_all_courses(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_all_courses(p_limit integer DEFAULT NULL::integer) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    courses_json json;
BEGIN
    IF p_limit IS NULL THEN

        SELECT json_agg(json_build_object(
            'id', id,
            'title', title,
            'description', description,
            'teacher', teacher,
            'price', price,
            'image', thumbnail_url,
            'status', status,
            'created_at', created_at,
            'students', students,
            'duration', duration,
            'href', href
        ))
        INTO courses_json
        FROM (
            SELECT *
            FROM courses
            ORDER BY created_at DESC
        ) sub;

    ELSE

        SELECT json_agg(json_build_object(
            'id', id,
            'title', title,
            'description', description,
            'teacher', teacher,
            'price', price,
            'image', thumbnail_url,
            'status', status,
            'created_at', created_at,
            'students', students,
            'duration', duration,
            'href', href
        ))
        INTO courses_json
        FROM (
            SELECT *
            FROM courses
            ORDER BY created_at DESC
            LIMIT p_limit
        ) sub;

    END IF;

    RETURN COALESCE(courses_json, '[]'::json);
END;
$$;


--
-- Name: get_course(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_course(p_href text) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    course_json json;
BEGIN
    SELECT json_build_object(
        'id', id,
        'title', title,
        'description', description,
        'teacher', teacher,
        'image', thumbnail_url,
        'price', price,
        'status', status,
        'created_at', created_at,
        'students', students,
        'duration', duration,
        'href', href,
        'title_en', title_en,
        'sign_href', sign_href
    )
    INTO course_json
    FROM courses
    WHERE href = p_href
    LIMIT 1;

    RETURN COALESCE(course_json, '{}'::json);
END;
$$;


--
-- Name: get_pending_cart(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_pending_cart(p_user_id uuid) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    cart_json json;
BEGIN
    SELECT json_agg(json_build_object(
        'uuid', c.uuid,
        'user_id', c.user_id,
        'total', c.total,
        'status', c.status,
        'created_at', c.created_at,
        'updated_at', c.updated_at,
        'courses', (
            SELECT json_agg(json_build_object(
                'id', co.id,
                'title', co.title,
                'price', co.price,
                'image', co.thumbnail_url,
                'status', co.status
            ))
            FROM courses co
            WHERE co.id = ANY(c.courses_id)
        )
    ))
    INTO cart_json
    FROM cart c
    WHERE c.user_id = p_user_id
      AND c.status = 'pending';

    RETURN COALESCE(cart_json, '[]'::json);
END;
$$;


--
-- Name: get_user_info(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_info(p_user_id uuid) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    user_record json;
BEGIN
    SELECT json_build_object(
        'user_id', ui.user_id,
        'first_name', ui.first_name,
        'last_name', ui.last_name,
        'age', ui.age,
        'courses_count', ui.courses_count,
        'certificates_count', ui.certificates_count,
        'phone', ui.phone,
        'company_name', ui.company_name,
        'registered_at', ui.registered_at
    )
    INTO user_record
    FROM users_info ui
    WHERE ui.user_id = p_user_id;

    RETURN COALESCE(user_record, '{}'::json);
END;
$$;


--
-- Name: insert_user_info(uuid, text, text, text, text, smallint, text, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.insert_user_info(p_user_id uuid, p_first_name text, p_last_name text, p_first_name_en text, p_last_name_en text, p_age smallint, p_phone text, p_company_name text, p_company_name_en text, p_national_code text, p_signup_model text, p_gender text) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
  result JSONB;
BEGIN
  INSERT INTO users_info (
    user_id, first_name, last_name, first_name_en, last_name_en,
    age, phone, company_name, company_name_en, national_code,
    signup_model, gender, registered_at
  )
  VALUES (
    p_user_id, p_first_name, p_last_name, p_first_name_en, p_last_name_en,
    p_age, p_phone, p_company_name, p_company_name_en, p_national_code,
    p_signup_model, p_gender, NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    first_name      = EXCLUDED.first_name,
    last_name       = EXCLUDED.last_name,
    first_name_en   = EXCLUDED.first_name_en,
    last_name_en    = EXCLUDED.last_name_en,
    age             = EXCLUDED.age,
    phone           = EXCLUDED.phone,
    company_name    = EXCLUDED.company_name,
    company_name_en = EXCLUDED.company_name_en,
    national_code   = EXCLUDED.national_code,
    signup_model    = EXCLUDED.signup_model,
    gender          = EXCLUDED.gender;

  SELECT to_jsonb(ui) INTO result
  FROM users_info ui
  WHERE ui.user_id = p_user_id;

  RETURN result;
END;
$$;


--
-- Name: insert_user_info(uuid, text, text, text, text, integer, integer, integer, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.insert_user_info(p_user_id uuid, p_first_name text, p_last_name text, p_first_name_en text, p_last_name_en text, p_age integer, p_courses_count integer, p_certificates_count integer, p_phone text, p_company_name text, p_company_name_en text, p_national_code text, p_signup_model text) RETURNS json
    LANGUAGE plpgsql
    AS $$
BEGIN
    INSERT INTO users_info (
        user_id,
        first_name,
        last_name,
        first_name_en,
        last_name_en,
        age,
        courses_count,
        certificates_count,
        phone,
        company_name,
        company_name_en,
        national_code,
        signup_model,
        registered_at
    )
    VALUES (
        p_user_id,
        p_first_name,
        p_last_name,
        p_first_name_en,
        p_last_name_en,
        p_age,
        p_courses_count,
        p_certificates_count,
        p_phone,
        p_company_name,
        p_company_name_en,
        p_national_code,
        p_signup_model,
        now() AT TIME ZONE 'Asia/Tehran'
    );

    RETURN json_build_object(
        'success', true,
        'message', 'User inserted successfully'
    );
END;
$$;


--
-- Name: remove_from_cart(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.remove_from_cart(p_cart_id uuid, p_course_id uuid) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    cart_json json;
    final_courses uuid[];
BEGIN
    IF EXISTS (
        SELECT 1 FROM cart
        WHERE uuid = p_cart_id AND status = 'pending'
    ) THEN

        SELECT array(
            SELECT DISTINCT unnest(c.courses_id)
            EXCEPT
            SELECT p_course_id
        )
        INTO final_courses
        FROM cart c
        WHERE c.uuid = p_cart_id AND c.status = 'pending';

        UPDATE cart
        SET 
            courses_id = final_courses,
            total = (
                SELECT COALESCE(SUM(price), 0)
                FROM courses
                WHERE id = ANY(final_courses)
            ),
            updated_at = now()
        WHERE uuid = p_cart_id AND status = 'pending';

    END IF;

    SELECT json_agg(json_build_object(
        'uuid', c.uuid,
        'user_id', c.user_id,
        'total', c.total,
        'status', c.status,
        'created_at', c.created_at,
        'updated_at', c.updated_at,
        'courses', (
            SELECT json_agg(json_build_object(
                'id', co.id,
                'title', co.title,
                'price', co.price,
                'image', co.thumbnail_url,
                'status', co.status
            ))
            FROM courses co
            WHERE co.id = ANY(c.courses_id)
        )
    ))
    INTO cart_json
    FROM cart c
    WHERE c.uuid = p_cart_id
      AND c.status = 'pending';

    RETURN COALESCE(cart_json, '[]'::json);
END;
$$;


--
-- Name: verify_otp(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_otp(p_phone text, p_otp text) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    otp_hash bytea;
    is_valid boolean := false;
BEGIN
    otp_hash := digest(p_otp, 'sha256');

    SELECT true
    INTO is_valid
    FROM otp_by_phone
    WHERE phone_e164 = p_phone
      AND otp_code_hash = otp_hash
      AND expires_at > now()
      AND is_used = false
    LIMIT 1;

    IF is_valid THEN

        UPDATE otp_by_phone
        SET is_used = true,
            attempts = 0
        WHERE phone_e164 = p_phone
          AND otp_code_hash = otp_hash;

        RETURN json_build_object(
            'success', true,
            'message', 'OTP verified successfully'
        );

    ELSE

        UPDATE otp_by_phone
        SET attempts = COALESCE(attempts, 0) + 1
        WHERE phone_e164 = p_phone
          AND is_used = false;

        RETURN json_build_object(
            'success', false,
            'message', 'Invalid or expired OTP'
        );

    END IF;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: blog_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.blog_posts (
    id integer NOT NULL,
    title character varying(255),
    slug character varying(255),
    content text,
    created_at timestamp without time zone DEFAULT now(),
    excerpt text,
    category character varying(100) DEFAULT ''::character varying NOT NULL,
    image character varying(500),
    status character varying(20) DEFAULT 'published'::character varying NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: blog_posts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.blog_posts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: blog_posts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.blog_posts_id_seq OWNED BY public.blog_posts.id;


--
-- Name: blog_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.blog_reviews (
    id integer NOT NULL,
    post_id integer NOT NULL,
    user_id character varying(64),
    name character varying(120) NOT NULL,
    rating smallint DEFAULT 5 NOT NULL,
    comment text NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT blog_reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: blog_reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.blog_reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: blog_reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.blog_reviews_id_seq OWNED BY public.blog_reviews.id;


--
-- Name: cart; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cart (
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    courses_id uuid[] NOT NULL,
    total bigint NOT NULL,
    status public.cart_status DEFAULT 'pending'::public.cart_status NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    pay bigint,
    locked_courses_id uuid[],
    discount_code text
);


--
-- Name: certificates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.certificates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    course_id uuid,
    created_at timestamp with time zone DEFAULT (now() AT TIME ZONE 'Asia/Tehran'::text),
    certificate_id bigint NOT NULL
);


--
-- Name: certificates_certificate_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.certificates ALTER COLUMN certificate_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.certificates_certificate_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    teacher character varying(150),
    thumbnail_url text,
    price bigint DEFAULT 0,
    status public.course_status DEFAULT 'soon'::public.course_status,
    created_at timestamp with time zone DEFAULT (now() AT TIME ZONE 'Asia/Tehran'::text),
    students bigint,
    duration bigint,
    href character varying,
    title_en text,
    sign_href text,
    spot_license text
);


--
-- Name: discount; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discount (
    id bigint NOT NULL,
    name text,
    value bigint,
    type character varying(10) DEFAULT 'percent'::character varying NOT NULL,
    max_uses integer,
    uses_count integer DEFAULT 0 NOT NULL,
    expires_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: discount_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.discount ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.discount_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    course_id uuid,
    progress public.enrollment_progress DEFAULT 'signed in'::public.enrollment_progress,
    enrolled_at timestamp with time zone DEFAULT (now() AT TIME ZONE 'Asia/Tehran'::text)
);


--
-- Name: lms_chapter_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_chapter_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    url character varying(500) NOT NULL,
    mime_type character varying(100),
    size_bytes bigint,
    uploaded_by character varying(64) NOT NULL,
    uploaded_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_chapters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    order_index integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_chat_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_chat_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    sender_id character varying(64) NOT NULL,
    content text,
    file_url character varying(500),
    file_name character varying(255),
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT lms_chat_messages_content_chk CHECK (((content IS NOT NULL) OR (file_url IS NOT NULL)))
);


--
-- Name: lms_chat_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_chat_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mentor_id character varying(64) NOT NULL,
    student_id character varying(64) NOT NULL,
    course_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(255) NOT NULL,
    title character varying(255) NOT NULL,
    title_en character varying(255),
    description text,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    instructor_name character varying(255),
    instructor_bio text,
    image character varying(500),
    price numeric(12,0) DEFAULT 0 NOT NULL,
    CONSTRAINT lms_courses_status_chk CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: lms_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying(64) NOT NULL,
    course_id uuid NOT NULL,
    enrolled_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_lessons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_lessons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    content text,
    order_index integer DEFAULT 0 NOT NULL,
    duration_min integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_mentor_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_mentor_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mentor_id character varying(64) NOT NULL,
    student_id character varying(64) NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_mentor_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_mentor_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mentor_id character varying(64) NOT NULL,
    student_id character varying(64) NOT NULL,
    course_id uuid,
    session_date date DEFAULT CURRENT_DATE NOT NULL,
    duration_min integer,
    topic character varying(500),
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_mentor_student_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_mentor_student_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mentor_id character varying(64) NOT NULL,
    student_id character varying(64) NOT NULL,
    course_id uuid NOT NULL,
    assigned_by character varying(64) NOT NULL,
    assigned_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying(64) NOT NULL,
    lesson_id uuid NOT NULL,
    completed_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_task_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_task_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    student_id character varying(64) NOT NULL,
    content text,
    file_url character varying(500),
    file_name character varying(255),
    status character varying(20) DEFAULT 'submitted'::character varying NOT NULL,
    score integer,
    feedback text,
    graded_by character varying(64),
    submitted_at timestamp without time zone DEFAULT now() NOT NULL,
    graded_at timestamp without time zone,
    CONSTRAINT lms_task_submissions_content_chk CHECK (((content IS NOT NULL) OR (file_url IS NOT NULL))),
    CONSTRAINT lms_task_submissions_score_chk CHECK (((score IS NULL) OR (score >= 0))),
    CONSTRAINT lms_task_submissions_status_chk CHECK (((status)::text = ANY ((ARRAY['submitted'::character varying, 'reviewing'::character varying, 'graded'::character varying, 'returned'::character varying])::text[])))
);


--
-- Name: lms_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    due_date timestamp without time zone,
    max_score integer DEFAULT 100 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: lms_teacher_chapter_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lms_teacher_chapter_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    teacher_id character varying(64) NOT NULL,
    chapter_id uuid NOT NULL,
    assigned_by character varying(64) NOT NULL,
    assigned_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: otp_by_phone; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.otp_by_phone (
    id bigint NOT NULL,
    phone_e164 character varying(20) NOT NULL,
    otp_code_hash bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    is_used boolean DEFAULT false NOT NULL,
    attempts smallint DEFAULT 0 NOT NULL
);


--
-- Name: otp_by_phone_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.otp_by_phone_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: otp_by_phone_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.otp_by_phone_id_seq OWNED BY public.otp_by_phone.id;


--
-- Name: processed_refnums; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.processed_refnums (
    ref_num text NOT NULL,
    cart_uuid uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    role character varying(20) DEFAULT 'user'::character varying NOT NULL,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['user'::character varying, 'admin'::character varying, 'teacher'::character varying, 'mentor'::character varying])::text[])))
);


--
-- Name: users_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users_info (
    user_id uuid,
    first_name character varying(100),
    last_name character varying(100),
    age smallint,
    courses_count integer DEFAULT 0,
    certificates_count integer DEFAULT 0,
    phone character varying,
    company_name character varying(150),
    registered_at timestamp with time zone DEFAULT (now() AT TIME ZONE 'Asia/Tehran'::text),
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    national_code character varying NOT NULL,
    signup_model character varying,
    first_name_en character varying,
    last_name_en character varying,
    company_name_en character varying,
    gender text,
    email character varying(255)
);


--
-- Name: blog_posts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blog_posts ALTER COLUMN id SET DEFAULT nextval('public.blog_posts_id_seq'::regclass);


--
-- Name: blog_reviews id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blog_reviews ALTER COLUMN id SET DEFAULT nextval('public.blog_reviews_id_seq'::regclass);


--
-- Name: otp_by_phone id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_by_phone ALTER COLUMN id SET DEFAULT nextval('public.otp_by_phone_id_seq'::regclass);


--
-- Name: blog_posts blog_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blog_posts
    ADD CONSTRAINT blog_posts_pkey PRIMARY KEY (id);


--
-- Name: blog_reviews blog_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blog_reviews
    ADD CONSTRAINT blog_reviews_pkey PRIMARY KEY (id);


--
-- Name: cart cart_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart
    ADD CONSTRAINT cart_pkey PRIMARY KEY (uuid);


--
-- Name: certificates certificates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_pkey PRIMARY KEY (id);


--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);


--
-- Name: courses courses_spot_license_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_spot_license_key UNIQUE (spot_license);


--
-- Name: discount discount_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount
    ADD CONSTRAINT discount_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollments_user_id_course_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_user_id_course_id_key UNIQUE (user_id, course_id);


--
-- Name: lms_chapter_files lms_chapter_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chapter_files
    ADD CONSTRAINT lms_chapter_files_pkey PRIMARY KEY (id);


--
-- Name: lms_chapters lms_chapters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chapters
    ADD CONSTRAINT lms_chapters_pkey PRIMARY KEY (id);


--
-- Name: lms_chat_messages lms_chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chat_messages
    ADD CONSTRAINT lms_chat_messages_pkey PRIMARY KEY (id);


--
-- Name: lms_chat_sessions lms_chat_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chat_sessions
    ADD CONSTRAINT lms_chat_sessions_pkey PRIMARY KEY (id);


--
-- Name: lms_chat_sessions lms_chat_sessions_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chat_sessions
    ADD CONSTRAINT lms_chat_sessions_unique UNIQUE (mentor_id, student_id, course_id);


--
-- Name: lms_courses lms_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_courses
    ADD CONSTRAINT lms_courses_pkey PRIMARY KEY (id);


--
-- Name: lms_courses lms_courses_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_courses
    ADD CONSTRAINT lms_courses_slug_unique UNIQUE (slug);


--
-- Name: lms_enrollments lms_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_enrollments
    ADD CONSTRAINT lms_enrollments_pkey PRIMARY KEY (id);


--
-- Name: lms_enrollments lms_enrollments_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_enrollments
    ADD CONSTRAINT lms_enrollments_unique UNIQUE (user_id, course_id);


--
-- Name: lms_lessons lms_lessons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_lessons
    ADD CONSTRAINT lms_lessons_pkey PRIMARY KEY (id);


--
-- Name: lms_mentor_notes lms_mentor_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_notes
    ADD CONSTRAINT lms_mentor_notes_pkey PRIMARY KEY (id);


--
-- Name: lms_mentor_notes lms_mentor_notes_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_notes
    ADD CONSTRAINT lms_mentor_notes_unique UNIQUE (mentor_id, student_id);


--
-- Name: lms_mentor_sessions lms_mentor_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_sessions
    ADD CONSTRAINT lms_mentor_sessions_pkey PRIMARY KEY (id);


--
-- Name: lms_mentor_student_assignments lms_mentor_student_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_student_assignments
    ADD CONSTRAINT lms_mentor_student_assignments_pkey PRIMARY KEY (id);


--
-- Name: lms_mentor_student_assignments lms_msa_student_course_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_student_assignments
    ADD CONSTRAINT lms_msa_student_course_unique UNIQUE (student_id, course_id);


--
-- Name: lms_progress lms_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_progress
    ADD CONSTRAINT lms_progress_pkey PRIMARY KEY (id);


--
-- Name: lms_progress lms_progress_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_progress
    ADD CONSTRAINT lms_progress_unique UNIQUE (user_id, lesson_id);


--
-- Name: lms_task_submissions lms_task_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_task_submissions
    ADD CONSTRAINT lms_task_submissions_pkey PRIMARY KEY (id);


--
-- Name: lms_task_submissions lms_task_submissions_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_task_submissions
    ADD CONSTRAINT lms_task_submissions_unique UNIQUE (task_id, student_id);


--
-- Name: lms_tasks lms_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_tasks
    ADD CONSTRAINT lms_tasks_pkey PRIMARY KEY (id);


--
-- Name: lms_teacher_chapter_assignments lms_tca_chapter_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_teacher_chapter_assignments
    ADD CONSTRAINT lms_tca_chapter_unique UNIQUE (chapter_id);


--
-- Name: lms_teacher_chapter_assignments lms_teacher_chapter_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_teacher_chapter_assignments
    ADD CONSTRAINT lms_teacher_chapter_assignments_pkey PRIMARY KEY (id);


--
-- Name: otp_by_phone otp_by_phone_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_by_phone
    ADD CONSTRAINT otp_by_phone_pkey PRIMARY KEY (id);


--
-- Name: processed_refnums processed_refnums_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processed_refnums
    ADD CONSTRAINT processed_refnums_pkey PRIMARY KEY (ref_num);


--
-- Name: users_info users_info_national_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_info
    ADD CONSTRAINT users_info_national_code_key UNIQUE (national_code);


--
-- Name: users_info users_info_phone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_info
    ADD CONSTRAINT users_info_phone_key UNIQUE (phone);


--
-- Name: users_info users_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_info
    ADD CONSTRAINT users_info_pkey PRIMARY KEY (id);


--
-- Name: users_info users_info_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_info
    ADD CONSTRAINT users_info_user_id_key UNIQUE (user_id);


--
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_phone_key UNIQUE (phone);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_blog_posts_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blog_posts_created_at ON public.blog_posts USING btree (created_at);


--
-- Name: idx_blog_posts_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blog_posts_status ON public.blog_posts USING btree (status);


--
-- Name: idx_blog_reviews_post_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blog_reviews_post_id ON public.blog_reviews USING btree (post_id);


--
-- Name: idx_blog_reviews_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_blog_reviews_status ON public.blog_reviews USING btree (status);


--
-- Name: idx_lms_chapter_files_chapter_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_chapter_files_chapter_id ON public.lms_chapter_files USING btree (chapter_id);


--
-- Name: idx_lms_chapters_course_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_chapters_course_id ON public.lms_chapters USING btree (course_id);


--
-- Name: idx_lms_chat_messages_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_chat_messages_session ON public.lms_chat_messages USING btree (session_id, created_at);


--
-- Name: idx_lms_chat_messages_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_chat_messages_unread ON public.lms_chat_messages USING btree (session_id, is_read) WHERE (is_read = false);


--
-- Name: idx_lms_chat_sessions_mentor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_chat_sessions_mentor ON public.lms_chat_sessions USING btree (mentor_id);


--
-- Name: idx_lms_chat_sessions_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_chat_sessions_student ON public.lms_chat_sessions USING btree (student_id);


--
-- Name: idx_lms_courses_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_courses_status ON public.lms_courses USING btree (status);


--
-- Name: idx_lms_enrollments_course_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_enrollments_course_id ON public.lms_enrollments USING btree (course_id);


--
-- Name: idx_lms_enrollments_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_enrollments_user_id ON public.lms_enrollments USING btree (user_id);


--
-- Name: idx_lms_lessons_chapter_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_lessons_chapter_id ON public.lms_lessons USING btree (chapter_id);


--
-- Name: idx_lms_mentor_notes_mentor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_mentor_notes_mentor ON public.lms_mentor_notes USING btree (mentor_id);


--
-- Name: idx_lms_mentor_sessions_mentor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_mentor_sessions_mentor ON public.lms_mentor_sessions USING btree (mentor_id);


--
-- Name: idx_lms_mentor_sessions_mentor_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_mentor_sessions_mentor_student ON public.lms_mentor_sessions USING btree (mentor_id, student_id);


--
-- Name: idx_lms_msa_course_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_msa_course_id ON public.lms_mentor_student_assignments USING btree (course_id);


--
-- Name: idx_lms_msa_mentor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_msa_mentor_id ON public.lms_mentor_student_assignments USING btree (mentor_id);


--
-- Name: idx_lms_msa_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_msa_student_id ON public.lms_mentor_student_assignments USING btree (student_id);


--
-- Name: idx_lms_progress_lesson_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_progress_lesson_id ON public.lms_progress USING btree (lesson_id);


--
-- Name: idx_lms_progress_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_progress_user_id ON public.lms_progress USING btree (user_id);


--
-- Name: idx_lms_task_submissions_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_task_submissions_student ON public.lms_task_submissions USING btree (student_id);


--
-- Name: idx_lms_task_submissions_task; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_task_submissions_task ON public.lms_task_submissions USING btree (task_id);


--
-- Name: idx_lms_tasks_chapter_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_tasks_chapter_id ON public.lms_tasks USING btree (chapter_id);


--
-- Name: idx_lms_tca_chapter_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_tca_chapter_id ON public.lms_teacher_chapter_assignments USING btree (chapter_id);


--
-- Name: idx_lms_tca_teacher_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lms_tca_teacher_id ON public.lms_teacher_chapter_assignments USING btree (teacher_id);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: blog_reviews blog_reviews_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blog_reviews
    ADD CONSTRAINT blog_reviews_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.blog_posts(id) ON DELETE CASCADE;


--
-- Name: cart cart_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cart
    ADD CONSTRAINT cart_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users_info(user_id);


--
-- Name: certificates certificates_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: certificates certificates_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users_info(id);


--
-- Name: enrollments enrollments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);


--
-- Name: enrollments enrollments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users_info(user_id) ON UPDATE CASCADE;


--
-- Name: lms_chapter_files lms_chapter_files_chapter_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chapter_files
    ADD CONSTRAINT lms_chapter_files_chapter_fk FOREIGN KEY (chapter_id) REFERENCES public.lms_chapters(id) ON DELETE CASCADE;


--
-- Name: lms_chapters lms_chapters_course_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chapters
    ADD CONSTRAINT lms_chapters_course_fk FOREIGN KEY (course_id) REFERENCES public.lms_courses(id) ON DELETE CASCADE;


--
-- Name: lms_chat_messages lms_chat_messages_session_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chat_messages
    ADD CONSTRAINT lms_chat_messages_session_fk FOREIGN KEY (session_id) REFERENCES public.lms_chat_sessions(id) ON DELETE CASCADE;


--
-- Name: lms_chat_sessions lms_chat_sessions_course_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_chat_sessions
    ADD CONSTRAINT lms_chat_sessions_course_fk FOREIGN KEY (course_id) REFERENCES public.lms_courses(id) ON DELETE CASCADE;


--
-- Name: lms_enrollments lms_enrollments_course_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_enrollments
    ADD CONSTRAINT lms_enrollments_course_fk FOREIGN KEY (course_id) REFERENCES public.lms_courses(id) ON DELETE CASCADE;


--
-- Name: lms_lessons lms_lessons_chapter_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_lessons
    ADD CONSTRAINT lms_lessons_chapter_fk FOREIGN KEY (chapter_id) REFERENCES public.lms_chapters(id) ON DELETE CASCADE;


--
-- Name: lms_mentor_sessions lms_mentor_sessions_course_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_sessions
    ADD CONSTRAINT lms_mentor_sessions_course_fk FOREIGN KEY (course_id) REFERENCES public.lms_courses(id) ON DELETE SET NULL;


--
-- Name: lms_mentor_student_assignments lms_msa_course_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_mentor_student_assignments
    ADD CONSTRAINT lms_msa_course_fk FOREIGN KEY (course_id) REFERENCES public.lms_courses(id) ON DELETE CASCADE;


--
-- Name: lms_progress lms_progress_lesson_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_progress
    ADD CONSTRAINT lms_progress_lesson_fk FOREIGN KEY (lesson_id) REFERENCES public.lms_lessons(id) ON DELETE CASCADE;


--
-- Name: lms_task_submissions lms_task_submissions_task_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_task_submissions
    ADD CONSTRAINT lms_task_submissions_task_fk FOREIGN KEY (task_id) REFERENCES public.lms_tasks(id) ON DELETE CASCADE;


--
-- Name: lms_tasks lms_tasks_chapter_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_tasks
    ADD CONSTRAINT lms_tasks_chapter_fk FOREIGN KEY (chapter_id) REFERENCES public.lms_chapters(id) ON DELETE CASCADE;


--
-- Name: lms_teacher_chapter_assignments lms_tca_chapter_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lms_teacher_chapter_assignments
    ADD CONSTRAINT lms_tca_chapter_fk FOREIGN KEY (chapter_id) REFERENCES public.lms_chapters(id) ON DELETE CASCADE;


--
-- Name: users_info users_info_phone_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_info
    ADD CONSTRAINT users_info_phone_fkey FOREIGN KEY (phone) REFERENCES public.users(phone) ON UPDATE CASCADE;


--
-- Name: users_info users_info_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users_info
    ADD CONSTRAINT users_info_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict 6VFEmdJ1hjg6aWrtW1fcPo2Ybbqp8uth08G7GdK2Ap7WCGm63a3uat5bxtruUbD

