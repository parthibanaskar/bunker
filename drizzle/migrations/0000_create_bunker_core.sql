
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT 'violet',
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.bunkers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Our Bunker',
  invite_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  decor jsonb NOT NULL DEFAULT '[]'::jsonb,
  wall text NOT NULL DEFAULT 'midnight',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.bunker_members (
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bunker_id, user_id)
);
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_bunker_created_idx ON public.messages (bunker_id, created_at DESC, id);
CREATE TABLE public.music_states (
  bunker_id uuid PRIMARY KEY REFERENCES public.bunkers(id) ON DELETE CASCADE,
  track_id text NOT NULL DEFAULT 'afterglow',
  is_playing boolean NOT NULL DEFAULT false,
  position_ms integer NOT NULL DEFAULT 0,
  ambient jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'setup',
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX games_bunker_created_idx ON public.games (bunker_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, UPDATE ON public.bunkers TO authenticated;
GRANT SELECT ON public.bunker_members TO authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.music_states TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.games TO authenticated;
GRANT ALL ON public.profiles, public.bunkers, public.bunker_members, public.messages, public.music_states, public.games TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bunkers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bunker_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.user_bunker_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT bunker_id FROM public.bunker_members WHERE user_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.user_bunker_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_bunker_ids() TO authenticated, service_role;

CREATE FUNCTION public.bunker_mate_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.user_id FROM public.bunker_members m
  WHERE m.bunker_id IN (SELECT bunker_id FROM public.bunker_members WHERE user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.bunker_mate_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bunker_mate_ids() TO authenticated, service_role;

CREATE POLICY "Read own and partner profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()) OR id IN (select public.bunker_mate_ids()));
CREATE POLICY "Insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE POLICY "Members read bunker" ON public.bunkers FOR SELECT TO authenticated USING (id IN (select public.user_bunker_ids()));
CREATE POLICY "Members update bunker" ON public.bunkers FOR UPDATE TO authenticated
  USING (id IN (select public.user_bunker_ids())) WITH CHECK (id IN (select public.user_bunker_ids()));

CREATE POLICY "Members read members" ON public.bunker_members FOR SELECT TO authenticated USING (bunker_id IN (select public.user_bunker_ids()));

CREATE POLICY "Members read messages" ON public.messages FOR SELECT TO authenticated USING (bunker_id IN (select public.user_bunker_ids()));
CREATE POLICY "Members send messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (bunker_id IN (select public.user_bunker_ids()) AND sender_id = (select auth.uid()));

CREATE POLICY "Members read music" ON public.music_states FOR SELECT TO authenticated USING (bunker_id IN (select public.user_bunker_ids()));
CREATE POLICY "Members insert music" ON public.music_states FOR INSERT TO authenticated WITH CHECK (bunker_id IN (select public.user_bunker_ids()));
CREATE POLICY "Members update music" ON public.music_states FOR UPDATE TO authenticated
  USING (bunker_id IN (select public.user_bunker_ids())) WITH CHECK (bunker_id IN (select public.user_bunker_ids()));

CREATE POLICY "Members read games" ON public.games FOR SELECT TO authenticated USING (bunker_id IN (select public.user_bunker_ids()));
CREATE POLICY "Members insert games" ON public.games FOR INSERT TO authenticated WITH CHECK (bunker_id IN (select public.user_bunker_ids()));
CREATE POLICY "Members update games" ON public.games FOR UPDATE TO authenticated
  USING (bunker_id IN (select public.user_bunker_ids())) WITH CHECK (bunker_id IN (select public.user_bunker_ids()));

-- Profile on signup
CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (NEW.id) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create / join
CREATE FUNCTION public.create_bunker(p_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_code text; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM public.bunker_members WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'already in a bunker';
  END IF;
  INSERT INTO public.profiles (id) VALUES (v_uid) ON CONFLICT (id) DO NOTHING;
  LOOP
    v_code := upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1Il', ''), 1, 6));
    EXIT WHEN length(v_code) = 6 AND NOT EXISTS (SELECT 1 FROM public.bunkers WHERE invite_code = v_code);
  END LOOP;
  INSERT INTO public.bunkers (name, invite_code, created_by)
    VALUES (coalesce(nullif(trim(p_name), ''), 'Our Bunker'), v_code, v_uid) RETURNING id INTO v_id;
  INSERT INTO public.bunker_members (bunker_id, user_id) VALUES (v_id, v_uid);
  INSERT INTO public.music_states (bunker_id) VALUES (v_id);
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_bunker(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_bunker(text) TO authenticated, service_role;

CREATE FUNCTION public.join_bunker(p_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM public.bunker_members WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'already in a bunker';
  END IF;
  SELECT id INTO v_id FROM public.bunkers WHERE invite_code = upper(trim(p_code)) FOR UPDATE;
  IF v_id IS NULL THEN RAISE EXCEPTION 'code not found'; END IF;
  IF (SELECT count(*) FROM public.bunker_members WHERE bunker_id = v_id) >= 2 THEN
    RAISE EXCEPTION 'bunker full';
  END IF;
  INSERT INTO public.profiles (id) VALUES (v_uid) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.bunker_members (bunker_id, user_id) VALUES (v_id, v_uid);
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.join_bunker(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_bunker(text) TO authenticated, service_role;

-- Doorbell
CREATE FUNCTION public.ring_bunker() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_bunker uuid; v_user uuid;
BEGIN
  IF TG_TABLE_NAME = 'bunkers' THEN
    v_bunker := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  ELSE
    v_bunker := CASE WHEN TG_OP = 'DELETE' THEN OLD.bunker_id ELSE NEW.bunker_id END;
  END IF;
  FOR v_user IN SELECT user_id FROM public.bunker_members WHERE bunker_id = v_bunker LOOP
    PERFORM realtime.send('{}'::jsonb, TG_TABLE_NAME || '_changed', 'user:' || v_user::text, true);
  END LOOP;
  RETURN NULL;
END $$;
CREATE TRIGGER ring_messages AFTER INSERT OR UPDATE OR DELETE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_music AFTER INSERT OR UPDATE OR DELETE ON public.music_states FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_games AFTER INSERT OR UPDATE OR DELETE ON public.games FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_bunkers AFTER UPDATE ON public.bunkers FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_members AFTER INSERT OR DELETE ON public.bunker_members FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();

CREATE POLICY "Users read own doorbell" ON realtime.messages FOR SELECT TO authenticated
  USING (realtime.topic() = 'user:' || (select auth.uid())::text);
