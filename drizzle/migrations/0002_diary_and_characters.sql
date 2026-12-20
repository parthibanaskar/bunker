ALTER TABLE public.profiles ADD COLUMN avatar text NOT NULL DEFAULT '' CHECK (char_length(avatar) <= 20);

CREATE TABLE public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  mood text NOT NULL DEFAULT '' CHECK (char_length(mood) <= 20),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX journal_entries_bunker_idx ON public.journal_entries (bunker_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.journal_entries TO authenticated;
GRANT ALL ON public.journal_entries TO service_role;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read journal" ON public.journal_entries FOR SELECT TO authenticated
  USING (bunker_id IN (SELECT public.user_bunker_ids()));
CREATE POLICY "Members write journal" ON public.journal_entries FOR INSERT TO authenticated
  WITH CHECK (bunker_id IN (SELECT public.user_bunker_ids()) AND author_id = (SELECT auth.uid()));
CREATE POLICY "Authors delete own entries" ON public.journal_entries FOR DELETE TO authenticated
  USING (author_id = (SELECT auth.uid()));

CREATE TABLE public.time_capsules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  opens_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX time_capsules_bunker_idx ON public.time_capsules (bunker_id, opens_at);
GRANT SELECT, INSERT ON public.time_capsules TO authenticated;
GRANT ALL ON public.time_capsules TO service_role;
ALTER TABLE public.time_capsules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read opened capsules" ON public.time_capsules FOR SELECT TO authenticated
  USING (bunker_id IN (SELECT public.user_bunker_ids()) AND opens_at <= now());
CREATE POLICY "Members seal capsules" ON public.time_capsules FOR INSERT TO authenticated
  WITH CHECK (bunker_id IN (SELECT public.user_bunker_ids()) AND author_id = (SELECT auth.uid()));

-- Every capsule in the caller's bunker; the note itself only once its date has come.
CREATE FUNCTION public.capsule_list() RETURNS TABLE (id uuid, author_id uuid, opens_at timestamptz, created_at timestamptz, body text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT c.id, c.author_id, c.opens_at, c.created_at, CASE WHEN c.opens_at <= now() THEN c.body END
  FROM public.time_capsules c
  WHERE c.bunker_id IN (SELECT bm.bunker_id FROM public.bunker_members bm WHERE bm.user_id = auth.uid())
  ORDER BY c.opens_at, c.id
  LIMIT 200;
$$;
REVOKE EXECUTE ON FUNCTION public.capsule_list() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.capsule_list() TO authenticated, service_role;

CREATE TABLE public.wishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wishes_bunker_idx ON public.wishes (bunker_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wishes TO authenticated;
GRANT ALL ON public.wishes TO service_role;
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read wishes" ON public.wishes FOR SELECT TO authenticated
  USING (bunker_id IN (SELECT public.user_bunker_ids()));
CREATE POLICY "Members add wishes" ON public.wishes FOR INSERT TO authenticated
  WITH CHECK (bunker_id IN (SELECT public.user_bunker_ids()) AND author_id = (SELECT auth.uid()));
CREATE POLICY "Members update wishes" ON public.wishes FOR UPDATE TO authenticated
  USING (bunker_id IN (SELECT public.user_bunker_ids())) WITH CHECK (bunker_id IN (SELECT public.user_bunker_ids()));
CREATE POLICY "Members remove wishes" ON public.wishes FOR DELETE TO authenticated
  USING (bunker_id IN (SELECT public.user_bunker_ids()));

CREATE TABLE public.daily_answers (
  bunker_id uuid NOT NULL REFERENCES public.bunkers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  day date NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bunker_id, user_id, day)
);
CREATE INDEX daily_answers_user_idx ON public.daily_answers (user_id, day);
GRANT SELECT, INSERT ON public.daily_answers TO authenticated;
GRANT ALL ON public.daily_answers TO service_role;
ALTER TABLE public.daily_answers ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.my_answer_days() RETURNS SETOF date
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT a.day FROM public.daily_answers a WHERE a.user_id = auth.uid();
$$;
REVOKE EXECUTE ON FUNCTION public.my_answer_days() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_answer_days() TO authenticated, service_role;

CREATE POLICY "Read own answers and answered days" ON public.daily_answers FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (bunker_id IN (SELECT public.user_bunker_ids()) AND day IN (SELECT public.my_answer_days())));
CREATE POLICY "Answer for yourself" ON public.daily_answers FOR INSERT TO authenticated
  WITH CHECK (bunker_id IN (SELECT public.user_bunker_ids()) AND user_id = (SELECT auth.uid()));

CREATE TRIGGER ring_journal AFTER INSERT OR UPDATE OR DELETE ON public.journal_entries FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_capsules AFTER INSERT OR UPDATE OR DELETE ON public.time_capsules FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_wishes AFTER INSERT OR UPDATE OR DELETE ON public.wishes FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();
CREATE TRIGGER ring_answers AFTER INSERT OR UPDATE OR DELETE ON public.daily_answers FOR EACH ROW EXECUTE FUNCTION public.ring_bunker();

-- The numbers behind "Wrapped", counted over everything in the caller's bunker. p_tz_minutes is the phone's offset from UTC.
CREATE FUNCTION public.bunker_wrapped(p_tz_minutes integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_uid uuid := auth.uid(); v_b uuid; v_tz interval; v jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  SELECT bm.bunker_id INTO v_b FROM public.bunker_members bm WHERE bm.user_id = v_uid LIMIT 1;
  IF v_b IS NULL THEN RETURN NULL; END IF;
  v_tz := make_interval(mins => GREATEST(-840, LEAST(840, p_tz_minutes)));
  SELECT jsonb_build_object(
    'messagesMine', count(*) FILTER (WHERE m.kind <> 'knock' AND m.sender_id = v_uid),
    'messagesTheirs', count(*) FILTER (WHERE m.kind <> 'knock' AND m.sender_id <> v_uid),
    'photos', count(*) FILTER (WHERE m.kind = 'photo'),
    'knocksMine', count(*) FILTER (WHERE m.kind = 'knock' AND m.sender_id = v_uid),
    'knocksTheirs', count(*) FILTER (WHERE m.kind = 'knock' AND m.sender_id <> v_uid),
    'heartsMine', count(*) FILTER (WHERE v_uid = ANY(m.hearted_by)),
    'heartsTheirs', count(*) FILTER (WHERE EXISTS (SELECT 1 FROM unnest(m.hearted_by) AS hb(u) WHERE hb.u <> v_uid))
  ) INTO v FROM public.messages m WHERE m.bunker_id = v_b;
  v := v || jsonb_build_object(
    'since', (SELECT b.created_at FROM public.bunkers b WHERE b.id = v_b),
    'busiestHour', (SELECT extract(hour FROM (m.created_at AT TIME ZONE 'UTC') + v_tz)::int AS hr FROM public.messages m
       WHERE m.bunker_id = v_b GROUP BY hr ORDER BY count(*) DESC, hr LIMIT 1),
    'daysChatted', (SELECT count(DISTINCT ((m.created_at AT TIME ZONE 'UTC') + v_tz)::date) FROM public.messages m WHERE m.bunker_id = v_b),
    'longestStreak', COALESCE((SELECT max(streaks.n) FROM (
        SELECT count(*) AS n FROM (
          SELECT days.d, days.d - (row_number() OVER (ORDER BY days.d))::int AS grp FROM (
            SELECT DISTINCT ((m.created_at AT TIME ZONE 'UTC') + v_tz)::date AS d FROM public.messages m WHERE m.bunker_id = v_b
          ) days
        ) runs GROUP BY runs.grp
      ) streaks), 0),
    'gamesPlayed', (SELECT count(*) FROM public.games g WHERE g.bunker_id = v_b AND g.status = 'finished'),
    'winsMine', (SELECT count(*) FROM public.games g WHERE g.bunker_id = v_b AND g.status = 'finished' AND g.state->>'winner' = v_uid::text),
    'winsTheirs', (SELECT count(*) FROM public.games g WHERE g.bunker_id = v_b AND g.status = 'finished' AND g.state->>'winner' IS NOT NULL AND g.state->>'winner' <> v_uid::text),
    'journalEntries', (SELECT count(*) FROM public.journal_entries j WHERE j.bunker_id = v_b),
    'capsules', (SELECT count(*) FROM public.time_capsules c WHERE c.bunker_id = v_b),
    'wishesDone', (SELECT count(*) FROM public.wishes w WHERE w.bunker_id = v_b AND w.done_at IS NOT NULL),
    'questionsAnswered', (SELECT count(*) FROM (SELECT a.day FROM public.daily_answers a WHERE a.bunker_id = v_b GROUP BY a.day HAVING count(*) >= 2) answered_days)
  );
  RETURN v;
END $$;
REVOKE EXECUTE ON FUNCTION public.bunker_wrapped(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bunker_wrapped(integer) TO authenticated, service_role;