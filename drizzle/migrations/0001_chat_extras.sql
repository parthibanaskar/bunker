ALTER TABLE public.messages
  ADD COLUMN kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text','photo','knock')),
  ADD COLUMN photo_path text,
  ADD COLUMN hearted_by uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE public.bunker_members ADD COLUMN last_read_at timestamptz;
ALTER TABLE public.bunkers ADD COLUMN pinned_note text CHECK (char_length(pinned_note) <= 280);

CREATE FUNCTION public.toggle_heart(p_message uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_uid uuid := auth.uid(); v_has boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  SELECT v_uid = ANY(m.hearted_by) INTO v_has FROM public.messages m
    WHERE m.id = p_message AND m.bunker_id IN (SELECT bm.bunker_id FROM public.bunker_members bm WHERE bm.user_id = v_uid)
    FOR UPDATE;
  IF v_has IS NULL THEN RAISE EXCEPTION 'Message not found'; END IF;
  UPDATE public.messages SET hearted_by = CASE WHEN v_has THEN array_remove(hearted_by, v_uid) ELSE array_append(hearted_by, v_uid) END
    WHERE id = p_message;
  RETURN NOT v_has;
END $$;
REVOKE EXECUTE ON FUNCTION public.toggle_heart(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.toggle_heart(uuid) TO authenticated, service_role;

CREATE FUNCTION public.mark_read() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_uid uuid := auth.uid(); v_bunker uuid; v_user uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  UPDATE public.bunker_members SET last_read_at = now() WHERE user_id = v_uid RETURNING bunker_id INTO v_bunker;
  IF v_bunker IS NULL THEN RETURN; END IF;
  FOR v_user IN SELECT user_id FROM public.bunker_members WHERE bunker_id = v_bunker AND user_id <> v_uid LOOP
    PERFORM realtime.send('{}'::jsonb, 'messages_changed', 'user:' || v_user::text, true);
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.mark_read() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_read() TO authenticated, service_role;

CREATE FUNCTION public.ring_typing() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_uid uuid := auth.uid(); v_user uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  FOR v_user IN SELECT b.user_id FROM public.bunker_members a JOIN public.bunker_members b ON b.bunker_id = a.bunker_id
    WHERE a.user_id = v_uid AND b.user_id <> v_uid LOOP
    PERFORM realtime.send('{}'::jsonb, 'typing', 'user:' || v_user::text, true);
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.ring_typing() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ring_typing() TO authenticated, service_role;

CREATE POLICY "Members read chat photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-photos' AND (storage.foldername(name))[1] IN (SELECT public.user_bunker_ids()::text));
CREATE POLICY "Members add chat photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-photos' AND (storage.foldername(name))[1] IN (SELECT public.user_bunker_ids()::text));